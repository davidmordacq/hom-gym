import { describe, expect, it } from 'vitest'
import {
  CORE_CIRCUIT, CORE_TIMING, beginCore, buildCoreSchedule, completedCoreWork, coreCue, coreElapsed, coreMinutes, corePhoto, coreSteps, coreWorks, lastCoreRounds, setCoreRounds, coreSummary,
  coreTotalTurns, finishCoreSession, recoverCoreSession, repeatCoreSegment, resumeCoreSession, scheduleSeconds, segmentIndexAt, skipCoreSegment, startCoreSession,
} from './coreCircuit.js'
import { summarize } from './analysis.js'
import { weekGroupsWorked } from './calendar.js'
import { DEFAULT_EXERCISES } from './exerciseLibrary.js'
import { historyGroup, sessionLine } from './history.js'
import { pauseSession, resumeSession } from './workout.js'

const t0 = new Date('2026-12-30T18:00:00Z')
const at = (seconds) => new Date(t0.getTime() + seconds * 1000)
const open = () => startCoreSession({ exercises: DEFAULT_EXERCISES, now: at(-60) })
const running = () => beginCore(open(), t0)
const schedule = buildCoreSchedule(coreSteps(DEFAULT_EXERCISES))

describe('circuito de core', () => {
  it('todos los ejercicios del circuito están en la biblioteca', () => {
    expect(coreSteps(DEFAULT_EXERCISES)).toHaveLength(CORE_CIRCUIT.length)
  })

  it('cada ejercicio tiene foto del vídeo que se ve en la app', () => {
    expect(corePhoto('Np9dowU1C4o').src).toBe('https://i.ytimg.com/vi/Np9dowU1C4o/hq2.jpg')
    expect(corePhoto('abcdefghijk')).toMatchObject({ src: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg', zoom: 1 })
    expect(corePhoto(null)).toBeNull()
  })

  it('tres vueltas de 45 s con 15 s de descanso caben en 25-30 minutos', () => {
    expect(CORE_TIMING).toMatchObject({ work: 45, rest: 15, rounds: 3 })
    expect(schedule.filter((s) => s.kind === 'work')).toHaveLength(27)
    expect(scheduleSeconds(schedule) / 60).toBeGreaterThanOrEqual(25)
    expect(scheduleSeconds(schedule) / 60).toBeLessThanOrEqual(30)
    expect(schedule[0]).toMatchObject({ kind: 'prep', start: 0 })
    expect(schedule.every((s, i) => i === 0 || s.start === schedule[i - 1].end)).toBe(true)
  })

  it('deja fuera los ejercicios archivados', () => {
    const list = DEFAULT_EXERCISES.map((e) => (e.id === 'side-plank' ? { ...e, archived: true } : e))
    expect(coreSteps(list)).toHaveLength(CORE_CIRCUIT.length - 2)
  })
})

describe('vueltas y descripciones', () => {
  it('una, dos o tres vueltas duran 9, 18 o 27 minutos', () => {
    const steps = coreSteps(DEFAULT_EXERCISES)
    expect([1, 2, 3].map((rounds) => coreMinutes(steps, rounds))).toEqual([9, 18, 27])
  })

  it('las vueltas se eligen antes de empezar y la línea de tiempo las respeta', () => {
    const one = setCoreRounds(open(), 1)
    expect(coreTotalTurns(one)).toBe(9)
    expect(scheduleSeconds(buildCoreSchedule(one.steps, one.timing))).toBe(9 * 60)
    expect(setCoreRounds(running(), 1).timing.rounds).toBe(3)
    expect(setCoreRounds(open(), 7).timing.rounds).toBe(3)
  })

  it('propone las vueltas de la última vez', () => {
    const finished = (rounds, start) => ({ type: 'core', status: 'done', startedAt: start, timing: { rounds } })
    expect(lastCoreRounds([])).toBe(3)
    expect(lastCoreRounds([finished(2, '2026-12-30'), finished(1, '2026-12-29')])).toBe(2)
  })

  it('cada ejercicio dice qué trabaja', () => {
    for (const step of CORE_CIRCUIT) expect(coreWorks(step.exerciseId).length).toBeGreaterThan(30)
  })
})

describe('pitidos', () => {
  const start = schedule[1].start
  const end = schedule[1].end
  it('avisa 3, 2 y 1 segundos antes, al empezar y al acabar', () => {
    expect(coreCue(schedule, start - 3.2, start - 3)).toBe('tick')
    expect(coreCue(schedule, start - 2.9, start - 2.7)).toBeNull()
    expect(coreCue(schedule, start - 0.1, start + 0.1)).toBe('start')
    expect(coreCue(schedule, end - 1.1, end - 0.9)).toBe('tick')
    expect(coreCue(schedule, end - 0.1, end + 0.1)).toBe('end')
    expect(coreCue(schedule, scheduleSeconds(schedule) - 0.1, scheduleSeconds(schedule))).toBe('finish')
    expect(coreCue(schedule, 20, 20)).toBeNull()
  })
})

describe('sesión de core', () => {
  it('el reloj no corre hasta pulsar Empezar', () => {
    expect(coreElapsed(open(), at(100))).toBe(0)
    expect(coreElapsed(running(), at(100))).toBe(100)
  })

  it('la pausa no cuenta', () => {
    const resumed = resumeSession(pauseSession(running(), at(30)), at(90))
    expect(coreElapsed(resumed, at(100))).toBe(40)
  })

  it('al continuar tras una pausa vuelve a dar tiempo para colocarse', () => {
    const inWork = resumeCoreSession(pauseSession(running(), at(100)), schedule, at(200)) // a mitad del 2.º ejercicio
    expect(coreElapsed(inWork, at(200))).toBe(schedule[2].start)
    const inRest = resumeCoreSession(pauseSession(running(), at(73)), schedule, at(200)) // a punto de acabar un descanso
    expect(coreElapsed(inRest, at(200))).toBe(schedule[2].start)
    expect(inRest.pausedAt).toBeNull()
  })

  it('saltar un ejercicio lo da por no hecho; saltar un descanso no', () => {
    const rest = skipCoreSegment(running(), schedule, at(5)) // en la preparación
    expect(coreElapsed(rest, at(5))).toBe(15)
    const work = skipCoreSegment(rest, schedule, at(10)) // en el primer ejercicio
    expect(coreElapsed(work, at(10))).toBe(schedule[1].end)
    expect(completedCoreWork(work, schedule, at(10))).toEqual([])
  })

  it('repetir vuelve al descanso previo y el ejercicio deja de contar como saltado', () => {
    const skipped = skipCoreSegment(running(), schedule, at(20))
    const back = repeatCoreSegment(skipped, schedule, at(20)) // ya en el descanso siguiente: repite el anterior
    expect(segmentIndexAt(schedule, coreElapsed(back, at(20)))).toBe(0)
    expect(back.skipped).toEqual([])
    const again = repeatCoreSegment(running(), schedule, at(80)) // haciendo el 2.º: vuelve a su descanso
    expect(coreElapsed(again, at(80))).toBe(schedule[2].start)
  })

  it('al terminar guarda lo hecho y el tiempo real', () => {
    const done = finishCoreSession(running(), schedule, { now: at(150) })
    expect(done).toMatchObject({ status: 'done', activeSeconds: 150, durationMin: 3 })
    expect(done.coreLog.map((e) => e.exerciseId)).toEqual(['hollow-body-hold', 'plank'])
    expect(coreSummary(done)).toEqual([
      { name: 'Hollow body hold', times: 1, seconds: 45 },
      { name: 'Plancha frontal', times: 1, seconds: 45 },
    ])
    expect(coreTotalTurns(done)).toBe(27)
  })

  it('si la app se cerró en marcha, vuelve en pausa donde se quedó', () => {
    const recovered = recoverCoreSession({ ...running(), lastSeenAt: at(70).toISOString() })
    expect(coreElapsed(recovered, at(5000))).toBe(70)
    expect(recoverCoreSession(open()).lastSeenAt).toBeNull()
  })
})

describe('el core en historial y análisis', () => {
  const done = finishCoreSession(running(), schedule, { now: at(150) })

  it('tiene su propio filtro y su línea de resumen', () => {
    expect(historyGroup(done.type)).toBe('core')
    expect(sessionLine(done, [], DEFAULT_EXERCISES)).toBe('3 min · 2 de 27 intervalos')
  })

  it('su tiempo real cuenta como músculo core', () => {
    const { totals } = summarize({ sessions: [done], sets: [], exercises: DEFAULT_EXERCISES, from: '2026-12-01', to: '2026-12-31', now: t0 })
    expect(totals).toEqual({ core: { seconds: 150, sets: 2, reps: 0 } })
    expect(weekGroupsWorked({ sessions: [done], sets: [], exercises: DEFAULT_EXERCISES, today: '2026-12-30' })).toEqual({ core: 1 })
  })
})
