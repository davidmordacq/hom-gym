// Bloque "Core" (David, 2026-12-30): un circuito por tiempo, independiente de las sesiones de fuerza y de su rotación.
// Aquí va la lista, los tiempos y los cálculos del reloj (qué toca en cada segundo, qué pitido suena y qué se ha hecho).
// Solo lógica, sin pantallas.

import { toIsoDate } from './dates.js'
import { SESSION_STATUS, SESSION_TYPES } from './model.js'
import { activeMillis, pauseSession, resumeSession } from './workout.js'

/** Segundos de trabajo y de descanso (para colocarse), preparación antes del primero y número de vueltas. */
export const CORE_TIMING = Object.freeze({ work: 45, rest: 15, prep: 15, rounds: 3 })

/** Vueltas que se pueden elegir al empezar (con los 9 turnos: unos 9, 18 o 27 minutos). */
export const CORE_ROUND_OPTIONS = Object.freeze([1, 2, 3])

/** Qué parte del core trabaja cada ejercicio y para qué sirve. Descripciones generales, pensadas para leerlas de un vistazo. */
const CORE_WORKS = Object.freeze({
  'hollow-body-hold': 'Recto abdominal y abdomen profundo. Enseña a mantener firme la zona lumbar, útil para los ejercicios de barra.',
  plank: 'Todo el abdomen, también el profundo; ayudan glúteos y hombros. Mejora la capacidad de mantener el tronco firme.',
  'side-plank': 'Oblicuos y lumbar del lado de abajo, y lateral de la cadera. Estabiliza tronco y cadera de lado.',
  'hanging-knee-raise': 'Recto abdominal (sobre todo al enrollar la pelvis) y flexores de cadera. De paso, mejora el agarre.',
  'shoulder-tap-plank': 'Abdomen y oblicuos, que evitan que la cadera gire, y hombros. Control del tronco apoyado en un solo brazo.',
  'hanging-knee-twist': 'Oblicuos y recto abdominal, con los flexores de cadera. Control del giro del tronco y agarre.',
  superman: 'Lumbares, glúteos y parte alta de la espalda. Compensa el trabajo de abdominales.',
  'plank-in-out': 'Abdomen para que el tronco no se mueva, flexores de cadera y piernas. Además sube las pulsaciones.',
})

export const coreWorks = (exerciseId) => CORE_WORKS[exerciseId] ?? ''

/** Cómo se hace cada ejercicio: aguantando, lento y controlado, o a saltos. */
export const CORE_PACE_TEXT = Object.freeze({ hold: 'Aguanta la postura', slow: 'Lento y controlado', jump: 'A saltos' })

/** Una vuelta, en orden. La plancha lateral son dos turnos, uno por lado. */
export const CORE_CIRCUIT = Object.freeze([
  { exerciseId: 'hollow-body-hold', name: 'Hollow body hold', pace: 'hold' },
  { exerciseId: 'plank', name: 'Plancha frontal', pace: 'hold' },
  { exerciseId: 'side-plank', name: 'Plancha lateral (lado izquierdo)', pace: 'hold' },
  { exerciseId: 'side-plank', name: 'Plancha lateral (lado derecho)', pace: 'hold' },
  { exerciseId: 'hanging-knee-raise', name: 'Rodillas al pecho colgado en barra', pace: 'slow' },
  { exerciseId: 'shoulder-tap-plank', name: 'Plancha con toque de hombro', pace: 'slow' },
  { exerciseId: 'hanging-knee-twist', name: 'Rodillas a los lados colgado, alternando', pace: 'slow' },
  { exerciseId: 'superman', name: 'Superman', pace: 'slow' },
  { exerciseId: 'plank-in-out', name: 'In & out, open & close', pace: 'jump' },
])

/**
 * Qué fotograma del vídeo enseña mejor cada ejercicio (son imágenes que genera YouTube del propio vídeo; se revisaron a
 * ojo). `zoom` acerca a la persona cuando sale pequeña, centrándose en `origin`.
 */
const CORE_FRAMES = Object.freeze({
  Np9dowU1C4o: { frame: 'hq2' }, // hollow body hold
  '45t3tTcRcKE': { frame: 'hq2' }, // plancha lateral
  'b6ISbdie4u4': { frame: 'hq2', zoom: 1.8, origin: '80% 25%' }, // rodillas al pecho colgado
  vxaPBQdVaQg: { frame: 'hq2' }, // superman
})

/** Foto de un vídeo: { src, zoom, origin }. Si David cambia el vídeo, se usa la portada del nuevo. */
export function corePhoto(videoId) {
  if (!videoId) return null
  const { frame = 'hqdefault', zoom = 1, origin = '50% 50%' } = CORE_FRAMES[videoId] ?? {}
  return { src: `https://i.ytimg.com/vi/${videoId}/${frame}.jpg`, zoom, origin }
}

/** Los turnos del circuito cuyos ejercicios existen y no están archivados. */
export function coreSteps(exercises, circuit = CORE_CIRCUIT) {
  const available = new Set(exercises.filter((e) => !e.archived).map((e) => e.id))
  return circuit.filter((step) => available.has(step.exerciseId)).map((step) => ({ ...step }))
}

/**
 * La línea de tiempo del circuito: preparación, y después trabajo y descanso alternos. `start` y `end` en segundos.
 * Los tramos de preparación y descanso apuntan al ejercicio que viene (`stepIndex`, `round`).
 */
export function buildCoreSchedule(steps, timing = CORE_TIMING) {
  const segments = []
  let at = 0
  const push = (kind, seconds, stepIndex, round) => {
    if (seconds <= 0) return
    segments.push({ kind, stepIndex, round, start: at, end: at + seconds })
    at += seconds
  }
  for (let round = 1; round <= timing.rounds; round += 1) {
    steps.forEach((_, stepIndex) => {
      const first = round === 1 && stepIndex === 0
      push(first ? 'prep' : 'rest', first ? timing.prep : timing.rest, stepIndex, round)
      push('work', timing.work, stepIndex, round)
    })
  }
  return segments
}

export const scheduleSeconds = (schedule) => schedule.at(-1)?.end ?? 0

/** Índice del tramo en el que se está; `schedule.length` si ya se acabó. */
export function segmentIndexAt(schedule, elapsed) {
  const index = schedule.findIndex((s) => elapsed < s.end)
  return index === -1 ? schedule.length : index
}

/**
 * Qué pitido toca al pasar del segundo `before` al `now`: 'start' (empieza un ejercicio), 'end' (acaba un ejercicio),
 * 'finish' (acaba el circuito), 'tick' (quedan 3, 2 o 1 s de cualquier tramo) o null.
 */
export function coreCue(schedule, before, now) {
  if (now <= before || schedule.length === 0) return null
  if (before < scheduleSeconds(schedule) && now >= scheduleSeconds(schedule)) return 'finish'
  const index = segmentIndexAt(schedule, now)
  const segment = schedule[index]
  if (!segment) return null
  if (segmentIndexAt(schedule, before) !== index) return segment.kind === 'work' ? 'start' : 'end'
  const left = Math.ceil(segment.end - now)
  return left <= 3 && left < Math.ceil(segment.end - before) ? 'tick' : null
}

/** Minutos que dura el circuito con las vueltas indicadas. */
export const coreMinutes = (steps, rounds = CORE_TIMING.rounds) =>
  Math.round(scheduleSeconds(buildCoreSchedule(steps, { ...CORE_TIMING, rounds })) / 60)

/** Vueltas elegidas la última vez que se hizo el bloque; las de siempre si no hay ninguna. */
export function lastCoreRounds(sessions) {
  const done = sessions
    .filter((s) => s.type === SESSION_TYPES.CORE && s.status === SESSION_STATUS.DONE)
    .sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)))
  const rounds = done.at(-1)?.timing?.rounds
  return CORE_ROUND_OPTIONS.includes(rounds) ? rounds : CORE_TIMING.rounds
}

/** Cambia las vueltas antes de empezar; con el reloj ya en marcha no se toca. */
export function setCoreRounds(session, rounds) {
  if (session.started || !CORE_ROUND_OPTIONS.includes(rounds)) return session
  return { ...session, timing: { ...session.timing, rounds } }
}

/** Sesión de core recién abierta: el reloj no corre hasta pulsar "Empezar". */
export function startCoreSession({ exercises, rounds = CORE_TIMING.rounds, now = new Date(), id = `s-${now.getTime().toString(36)}-core` }) {
  return {
    id,
    type: SESSION_TYPES.CORE,
    status: SESSION_STATUS.IN_PROGRESS,
    date: toIsoDate(now),
    name: 'Core',
    slotId: null,
    templateId: null,
    startedAt: now.toISOString(),
    endedAt: null,
    durationMin: null,
    notes: '',
    steps: coreSteps(exercises),
    timing: { ...CORE_TIMING, rounds },
    started: false, // false hasta que se pulsa "Empezar"
    offsetMs: 0, // lo que se ha adelantado o atrasado el circuito al saltar o repetir
    skipped: [], // tramos de ejercicio saltados (no cuentan como hechos)
    pausedAt: now.toISOString(),
    pausedMs: 0,
    lastSeenAt: null,
  }
}

/** Arranca el reloj: el tiempo real de la sesión cuenta desde aquí. */
export function beginCore(session, now = new Date()) {
  const iso = now.toISOString()
  return { ...session, started: true, date: toIsoDate(now), startedAt: iso, pausedAt: null, pausedMs: 0, offsetMs: 0, lastSeenAt: iso }
}

/** Segundo del circuito en el que se está. */
export function coreElapsed(session, now = new Date()) {
  if (!session.started) return 0
  return Math.max(0, (activeMillis(session, now) + (session.offsetMs ?? 0)) / 1000)
}

const jumpTo = (session, target, now) => ({
  ...session,
  offsetMs: (session.offsetMs ?? 0) + Math.round((target - coreElapsed(session, now)) * 1000),
})

/** Salta lo que queda del tramo actual. Un ejercicio saltado no cuenta como hecho. */
export function skipCoreSegment(session, schedule, now = new Date()) {
  const index = segmentIndexAt(schedule, coreElapsed(session, now))
  const segment = schedule[index]
  if (!segment) return session
  const next = jumpTo(session, segment.end, now)
  return segment.kind === 'work' ? { ...next, skipped: [...new Set([...session.skipped, index])] } : next
}

/**
 * Vuelve atrás hasta el descanso (para colocarse) del ejercicio actual si ya se está haciendo, o del anterior si se
 * está descansando.
 */
export function repeatCoreSegment(session, schedule, now = new Date()) {
  const index = segmentIndexAt(schedule, coreElapsed(session, now))
  const inWork = schedule[index]?.kind === 'work'
  const target = Math.max(0, inWork ? index - 1 : index - 2)
  if (!schedule[target]) return session
  return { ...jumpTo(session, schedule[target].start, now), skipped: session.skipped.filter((i) => i < target) }
}

/**
 * Quita la pausa dando otra vez tiempo para colocarse: vuelve al principio del descanso en el que se estaba o, si se
 * estaba haciendo un ejercicio, al descanso anterior (y ese ejercicio empieza de nuevo).
 */
export function resumeCoreSession(session, schedule, now = new Date()) {
  const resumed = resumeSession(session, now)
  const index = segmentIndexAt(schedule, coreElapsed(resumed, now))
  const target = schedule[index]?.kind === 'work' ? index - 1 : index
  return schedule[target] ? jumpTo(resumed, schedule[target].start, now) : resumed
}

/** Turnos de ejercicio completados hasta ahora, en orden. */
export function completedCoreWork(session, schedule, now = new Date()) {
  const elapsed = coreElapsed(session, now)
  return schedule
    .map((segment, index) => ({ ...segment, index }))
    .filter((s) => s.kind === 'work' && s.end <= elapsed && !(session.skipped ?? []).includes(s.index))
    .map((s) => ({ exerciseId: session.steps[s.stepIndex].exerciseId, stepIndex: s.stepIndex, round: s.round, seconds: s.end - s.start }))
}

/** Si la app se cerró con el reloj en marcha, se retoma en pausa donde se dejó de ver (no cuenta el rato cerrada). */
export function recoverCoreSession(session) {
  if (!session.started || session.pausedAt || !session.lastSeenAt) return session
  return pauseSession(session, new Date(session.lastSeenAt))
}

/** Termina la sesión: queda hecha, con el tiempo real sin pausas y lo que se completó (`coreLog`). */
export function finishCoreSession(session, schedule, { now = new Date() } = {}) {
  const coreLog = completedCoreWork(session, schedule, now)
  const resumed = resumeSession(session, now)
  const finished = { ...resumed, status: SESSION_STATUS.DONE, endedAt: now.toISOString(), notes: String(session.notes ?? '').trim() }
  const activeSeconds = session.started ? Math.round(activeMillis(finished, now) / 1000) : 0
  return { ...finished, coreLog, activeSeconds, durationMin: Math.max(1, Math.round(activeSeconds / 60)) }
}

/** Resumen de lo completado por turno, en el orden del circuito: [{ name, times, seconds }]. */
export function coreSummary(session) {
  return (session.steps ?? [])
    .map((step, stepIndex) => {
      const done = (session.coreLog ?? []).filter((entry) => entry.stepIndex === stepIndex)
      return { name: step.name, times: done.length, seconds: done.reduce((total, e) => total + e.seconds, 0) }
    })
    .filter((row) => row.times > 0)
}

/** Turnos previstos en una sesión de core (ejercicios por vueltas). */
export const coreTotalTurns = (session) => (session.steps?.length ?? 0) * (session.timing?.rounds ?? CORE_TIMING.rounds)
