import { describe, expect, it } from 'vitest'
import { DEFAULT_EXERCISES } from './exerciseLibrary.js'
import {
  categoryOf, exerciseUsage, groupByCategory, isMobility, mobilityRoutine, routineMinutes, searchExercises, validateExercise,
} from './exercises.js'
import { MOBILITY_EXERCISES } from './mobilityLibrary.js'
import { finishMobilitySession, startMobilitySession, toggleMobilityDone } from './workout.js'
import { parseYoutubeId } from './youtube.js'

const all = [...DEFAULT_EXERCISES, ...MOBILITY_EXERCISES]
const byId = (id) => all.find((e) => e.id === id)

describe('rutina de movilidad de partida', () => {
  it('cabe en media hora', () => {
    expect(routineMinutes(MOBILITY_EXERCISES)).toBeGreaterThanOrEqual(20)
    expect(routineMinutes(MOBILITY_EXERCISES)).toBeLessThanOrEqual(30)
  })

  it.each(MOBILITY_EXERCISES.map((e) => [e.id, e]))('%s explica cómo se hace, qué trabaja y cuánto', (_id, e) => {
    expect(e.name.trim()).not.toBe('')
    expect(e.works.length).toBeGreaterThan(5)
    expect(e.dose.length).toBeGreaterThan(3)
    expect(e.minutes).toBeGreaterThan(0)
    expect(e.notes.length).toBeGreaterThan(80)
    expect(parseYoutubeId(e.videoUrl)).not.toBeNull()
    expect(e.videoChannel).not.toBe('')
    expect(e.muscleGroups).toEqual([])
  })

  it('no repite identificadores, nombres, vídeos ni puestos (tampoco con los de fuerza)', () => {
    for (const values of [all.map((e) => e.id), all.map((e) => e.name), all.map((e) => parseYoutubeId(e.videoUrl)), MOBILITY_EXERCISES.map((e) => e.order)]) {
      expect(new Set(values).size).toBe(values.length)
    }
  })

  it('pasa la misma revisión que al guardarlo desde el formulario', () => {
    for (const e of MOBILITY_EXERCISES) expect(validateExercise(e).exercise, e.id).toMatchObject(e)
  })

  it('la rutina va en orden y sin los archivados ni los de fuerza', () => {
    const shuffled = [...all].reverse().map((e) => (e.id === 'mob-wrists' ? { ...e, archived: true } : e))
    expect(mobilityRoutine(shuffled).map((e) => e.id)).toEqual(MOBILITY_EXERCISES.map((e) => e.id).filter((id) => id !== 'mob-wrists'))
  })
})

describe('categorías de la biblioteca', () => {
  it('reparte en tren superior, tren inferior, core y movilidad', () => {
    expect(categoryOf(byId('assisted-pull-up'))).toBe('upper')
    expect(categoryOf(byId('goblet-squat'))).toBe('lower')
    expect(categoryOf(byId('plank'))).toBe('core')
    expect(categoryOf(byId('superman'))).toBe('core') // lumbares: va con el core, no con la espalda
    expect(categoryOf(byId('mob-cat-camel'))).toBe('mobility')
  })

  it('muestra las categorías en orden, sin dejar ningún ejercicio fuera', () => {
    const groups = groupByCategory(all)
    expect(groups.map((g) => g.label)).toEqual(['Tren superior', 'Tren inferior', 'Core y lumbares', 'Movilidad'])
    expect(groups.reduce((n, g) => n + g.exercises.length, 0)).toBe(all.length)
    expect(groups[3].exercises.map((e) => e.id)).toEqual(MOBILITY_EXERCISES.map((e) => e.id))
  })

  it('se puede buscar por "movilidad" o por lo que trabaja', () => {
    expect(searchExercises(all, 'movilidad').filter(isMobility)).toHaveLength(MOBILITY_EXERCISES.length)
    expect(searchExercises(all, 'tobillo').map((e) => e.id)).toContain('mob-ankle-wall')
  })
})

describe('ejercicios de movilidad propios', () => {
  const draft = { category: 'mobility', name: ' Mi estiramiento ', muscleGroups: [], videoUrl: '', rangeMin: '', rangeMax: '', minutes: '1,5' }

  it('no piden músculos ni series', () => {
    const { errors, exercise } = validateExercise(draft)
    expect(errors).toEqual([])
    expect(exercise).toMatchObject({ category: 'mobility', name: 'Mi estiramiento', muscleGroups: [], minutes: 1.5, scaleId: null })
    expect(exercise).not.toHaveProperty('rangeMin')
  })

  it('avisan si los minutos no tienen sentido', () => {
    expect(validateExercise({ ...draft, minutes: 'mucho' }).errors).toHaveLength(1)
    expect(validateExercise({ ...draft, minutes: '' }).exercise.minutes).toBeNull()
  })
})

describe('marcar la rutina en la sesión', () => {
  const session = startMobilitySession({ now: new Date('2026-12-08T07:00:00Z'), id: 'm1' })

  it('marca y desmarca', () => {
    const one = toggleMobilityDone(session, 'mob-neck')
    expect(one.mobilityDone).toEqual(['mob-neck'])
    expect(toggleMobilityDone(one, 'mob-neck').mobilityDone).toEqual([])
  })

  it('lo marcado se conserva al terminar, y ese ejercicio ya no se puede borrar', () => {
    const done = finishMobilitySession(toggleMobilityDone(session, 'mob-neck'), { now: new Date('2026-12-08T07:20:00Z') })
    expect(done.mobilityDone).toEqual(['mob-neck'])
    expect(exerciseUsage({ exerciseId: 'mob-neck', sessions: [done] }).blocked).toBe(true)
    expect(exerciseUsage({ exerciseId: 'mob-wrists', sessions: [done] }).blocked).toBe(false)
  })
})
