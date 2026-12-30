// Datos de la primera vez que se abre la app (o tras borrar todo).

import { toIsoDate } from '../core/dates.js'
import {
  DEFAULT_GOALS, DEFAULT_SCALES, DEFAULT_TEMPLATES, DEFAULT_WEEK_PLAN, SCALE_LEVEL_ADDITIONS,
} from '../core/defaultData.js'
import { DEFAULT_EXERCISES, GOBLET_NOTES, OLD_GOBLET_NOTES, ORIGINAL_LIBRARY_IDS } from '../core/exerciseLibrary.js'
import { MOBILITY_EXERCISES, OLD_COSSACK, REMOVED_MOBILITY_IDS } from '../core/mobilityLibrary.js'
import { RANDOM_CORE } from '../core/model.js'
import { DEFAULT_PROGRESSION_RULES } from '../core/progressionConfig.js'
import { get, getAll, getSetting, remove, writeAll } from './db.js'

/** Carga los datos de partida si es la primera vez. Devuelve true si los cargó. */
export async function seedIfNeeded(db) {
  if (await getSetting(db, 'seeded', false)) return false
  await writeAll(db, {
    scales: DEFAULT_SCALES,
    plan: DEFAULT_WEEK_PLAN,
    settings: [
      { key: 'goals', value: DEFAULT_GOALS },
      { key: 'progressionRules', value: DEFAULT_PROGRESSION_RULES },
      { key: 'theme', value: 'dark' },
      { key: 'seeded', value: true },
      { key: 'installedAt', value: toIsoDate() }, // desde cuándo se usa la app (el calendario no marca "no hechas" antes)
    ],
  })
  return true
}

/**
 * Ofrece los ejercicios de la biblioteca que este dispositivo aún no ha recibido (y las escalas que necesiten).
 * Se ejecuta cada vez que se abre la app, de modo que los ejercicios que se añadan a la biblioteca en una
 * versión nueva llegan solos.
 *
 * Reglas:
 *  - Un ejercicio se ofrece UNA sola vez (se apunta en el ajuste "offeredExerciseIds"). Si luego lo borras,
 *    no vuelve a aparecer.
 *  - Nunca pisa nada: si ya existe un ejercicio o una escala con el mismo id, se respeta tal cual está.
 *  - Un móvil que se instaló con la entrega 1b (tiene la marca antigua "exerciseLibrarySeeded" pero no la
 *    lista de ofrecidos) recibe solo los ejercicios posteriores a los 30 originales.
 * Devuelve true si escribió algo.
 */
export async function seedLibraryIfNeeded(db) {
  const stored = await getSetting(db, 'offeredExerciseIds', null)
  const offered = new Set(
    stored ?? ((await getSetting(db, 'exerciseLibrarySeeded', false)) ? ORIGINAL_LIBRARY_IDS : []),
  )
  const toOffer = [...DEFAULT_EXERCISES, ...MOBILITY_EXERCISES].filter((exercise) => !offered.has(exercise.id))
  if (toOffer.length === 0 && stored !== null) return false

  const [scales, exercises] = await Promise.all([getAll(db, 'scales'), getAll(db, 'exercises')])
  const haveScales = new Set(scales.map((scale) => scale.id))
  const haveExercises = new Set(exercises.map((exercise) => exercise.id))
  const neededScales = new Set(toOffer.map((exercise) => exercise.scaleId).filter(Boolean))

  await writeAll(db, {
    scales: DEFAULT_SCALES.filter((scale) => neededScales.has(scale.id) && !haveScales.has(scale.id)),
    exercises: toOffer.filter((exercise) => !haveExercises.has(exercise.id)),
    settings: [
      { key: 'offeredExerciseIds', value: [...new Set([...offered, ...toOffer.map((exercise) => exercise.id)])] },
      { key: 'exerciseLibrarySeeded', value: true },
    ],
  })
  return true
}

/**
 * Añade a las escalas que ya existen los niveles nuevos de `SCALE_LEVEL_ADDITIONS` (por ejemplo, la banda amarilla).
 * Cada nivel se ofrece UNA sola vez por dispositivo (ajuste "offeredScaleLevelIds") y nunca se duplica.
 * Devuelve true si escribió algo.
 */
export async function seedScaleLevelsIfNeeded(db) {
  const offered = new Set(await getSetting(db, 'offeredScaleLevelIds', []))
  const pending = SCALE_LEVEL_ADDITIONS.filter((addition) => !offered.has(addition.id))
  if (pending.length === 0) return false

  const scales = new Map((await getAll(db, 'scales')).map((scale) => [scale.id, scale]))
  const changed = new Map()
  for (const addition of pending) {
    const scale = changed.get(addition.scaleId) ?? scales.get(addition.scaleId)
    if (!scale || scale.levels.some((level) => level.id === addition.level.id)) continue
    const levels = [...scale.levels]
    const after = levels.findIndex((level) => level.id === addition.afterLevelId)
    levels.splice(after === -1 ? levels.length : after + 1, 0, addition.level)
    changed.set(scale.id, { ...scale, levels })
  }

  await writeAll(db, {
    scales: [...changed.values()],
    settings: [{ key: 'offeredScaleLevelIds', value: [...new Set([...offered, ...pending.map((addition) => addition.id)])] }],
  })
  return changed.size > 0
}

/**
 * Pasa las sesiones de partida (Tren superior e inferior) del core fijo de cada ejercicio al core aleatorio, una sola
 * vez por dispositivo (ajuste "coreRandomMigrated"): David pidió que el core de los descansos cambie al azar también entre
 * series del mismo ejercicio. Los ejercicios con descanso puro se quedan como están. Las sesiones propias no se tocan, y
 * lo que cambie David después no se vuelve a cambiar. Ejecutar DESPUÉS de seedTemplatesIfNeeded.
 * Devuelve true si cambió alguna sesión.
 */
export async function migrateCoreToRandomIfNeeded(db) {
  if (await getSetting(db, 'coreRandomMigrated', false)) return false
  const templates = (await getAll(db, 'templates')).filter((t) => DEFAULT_TEMPLATES.some((d) => d.id === t.id))
  const changed = []
  for (const template of templates) {
    const items = template.items.map((item) =>
      item.coreExerciseId && item.coreExerciseId !== RANDOM_CORE ? { ...item, coreExerciseId: RANDOM_CORE } : item,
    )
    if (items.some((item, i) => item !== template.items[i])) changed.push({ ...template, items })
  }
  await writeAll(db, { templates: changed, settings: [{ key: 'coreRandomMigrated', value: true }] })
  return changed.length > 0
}

/**
 * Añade las dos planchas al conjunto de core de los descansos que David ya tuviera guardado (una sola vez; ajuste
 * "corePoolPlanksOffered"). Si nunca tocó el conjunto, ya incluye las planchas por defecto y solo se apunta la marca.
 * Después puede quitarlas en Ajustes sin que vuelvan. Devuelve true si cambió el conjunto guardado.
 */
export async function seedPlanksInCorePoolIfNeeded(db) {
  if (await getSetting(db, 'corePoolPlanksOffered', false)) return false
  const stored = await getSetting(db, 'corePool', null)
  const settings = [{ key: 'corePoolPlanksOffered', value: true }]
  let changed = false
  if (Array.isArray(stored)) {
    const next = [...stored]
    for (const id of ['plank', 'side-plank']) if (!next.includes(id)) next.push(id)
    changed = next.length !== stored.length
    if (changed) settings.push({ key: 'corePool', value: next })
  }
  await writeAll(db, { settings })
  return changed
}

/**
 * Pone «50 sentadillas normales» como primer ejercicio de la sesión Tren inferior que David ya tuviera (una sola vez;
 * ajuste "lowerSquatsAdded"). Si ya la había cambiado o borrado, o el ejercicio no existe, no toca nada. En una
 * instalación nueva la sesión de partida ya lo lleva. Ejecutar DESPUÉS de seedLibraryIfNeeded y seedTemplatesIfNeeded.
 * Devuelve true si cambió la sesión.
 */
export async function seedLowerSquatsIfNeeded(db) {
  if (await getSetting(db, 'lowerSquatsAdded', false)) return false
  const [exercises, templates] = await Promise.all([getAll(db, 'exercises'), getAll(db, 'templates')])
  if (exercises.length === 0 || templates.length === 0) return false // se intentará otra vez más adelante
  const lower = templates.find((t) => t.id === 'tpl-lower')
  const squat = DEFAULT_TEMPLATES.find((t) => t.id === 'tpl-lower').items[0]
  const settings = [{ key: 'lowerSquatsAdded', value: true }]
  if (!lower || !exercises.some((e) => e.id === squat.exerciseId) || lower.items.some((i) => i.exerciseId === squat.exerciseId)) {
    await writeAll(db, { settings })
    return false
  }
  await writeAll(db, { templates: [{ ...lower, items: [{ ...squat }, ...lower.items] }], settings })
  return true
}

/**
 * Pone la sentadilla a una pierna con silla justo después de la búlgara en la sesión Tren inferior que David ya tuviera
 * (una sola vez; ajuste "singleLegSquatAdded"). Si ya la tenía, la había quitado de la biblioteca o no hay sesión, no
 * toca nada. Ejecutar DESPUÉS de seedLibraryIfNeeded y seedTemplatesIfNeeded. Devuelve true si cambió la sesión.
 */
export async function seedSingleLegSquatIfNeeded(db) {
  if (await getSetting(db, 'singleLegSquatAdded', false)) return false
  const [exercises, templates] = await Promise.all([getAll(db, 'exercises'), getAll(db, 'templates')])
  if (exercises.length === 0 || templates.length === 0) return false // se intentará otra vez más adelante
  const lower = templates.find((t) => t.id === 'tpl-lower')
  const item = DEFAULT_TEMPLATES.find((t) => t.id === 'tpl-lower').items.find((i) => i.exerciseId === 'single-leg-box-squat')
  const settings = [{ key: 'singleLegSquatAdded', value: true }]
  if (!lower || !exercises.some((e) => e.id === item.exerciseId) || lower.items.some((i) => i.exerciseId === item.exerciseId)) {
    await writeAll(db, { settings })
    return false
  }
  const after = lower.items.findIndex((i) => i.exerciseId === 'bulgarian-split-squat')
  const at = after >= 0 ? after + 1 : 0
  const items = [...lower.items.slice(0, at), { ...item }, ...lower.items.slice(at)]
  await writeAll(db, { templates: [{ ...lower, items }], settings })
  return true
}

/**
 * Cambia la descripción de la sentadilla goblet por la nueva (con lo de bajar despacio y aguantar), una sola vez y solo
 * si David no la había editado (ajuste "gobletNotesUpdated"). Devuelve true si la cambió.
 */
export async function updateGobletNotesIfNeeded(db) {
  if (await getSetting(db, 'gobletNotesUpdated', false)) return false
  const goblet = await get(db, 'exercises', 'goblet-squat')
  const settings = [{ key: 'gobletNotesUpdated', value: true }]
  if (!goblet || (goblet.notes ?? '').trim() !== OLD_GOBLET_NOTES) {
    if (goblet) await writeAll(db, { settings }) // editada por David (o ya nueva): no se toca
    return false
  }
  await writeAll(db, { exercises: [{ ...goblet, notes: GOBLET_NOTES }], settings })
  return true
}

const OLD_SUPERMAN_VIDEO = 'https://www.youtube.com/watch?v=jTNpZIl1qU0'

/**
 * Cambia el vídeo del superman (en inglés y donde casi no se veía el ejercicio) por el nuevo en español, una sola vez y
 * solo si David no había puesto otro (ajuste "supermanVideoUpdated"). Devuelve true si lo cambió.
 */
export async function updateSupermanVideoIfNeeded(db) {
  if (await getSetting(db, 'supermanVideoUpdated', false)) return false
  const stored = await get(db, 'exercises', 'superman')
  if (!stored) return false
  const settings = [{ key: 'supermanVideoUpdated', value: true }]
  if (stored.videoUrl !== OLD_SUPERMAN_VIDEO) {
    await writeAll(db, { settings })
    return false
  }
  const { videoUrl, videoChannel } = DEFAULT_EXERCISES.find((e) => e.id === 'superman')
  await writeAll(db, { exercises: [{ ...stored, videoUrl, videoChannel }], settings })
  return true
}

/**
 * Cambios de David en la rutina de movilidad, una sola vez por dispositivo (ajuste "mobilityRoutineTrimmed"):
 * retira los ejercicios que quitó (si alguno está en el historial, se archiva en vez de borrarse) y pone la cosaca
 * sin peso en lugar de la primera versión, respetando lo que él hubiera editado. Ejecutar DESPUÉS de
 * seedLibraryIfNeeded. Devuelve true si cambió algún ejercicio.
 */
export async function trimMobilityRoutineIfNeeded(db) {
  if (await getSetting(db, 'mobilityRoutineTrimmed', false)) return false
  const [exercises, sessions] = await Promise.all([getAll(db, 'exercises'), getAll(db, 'sessions')])
  const used = new Set(sessions.flatMap((session) => session.mobilityDone ?? []))
  const removed = exercises.filter((e) => REMOVED_MOBILITY_IDS.includes(e.id))
  const changed = removed.filter((e) => used.has(e.id) && !e.archived).map((e) => ({ ...e, archived: true }))
  const toDelete = removed.filter((e) => !used.has(e.id))

  const cossack = exercises.find((e) => e.id === 'mob-cossack')
  if (cossack) {
    const next = MOBILITY_EXERCISES.find((e) => e.id === 'mob-cossack')
    const updated = { ...cossack }
    if (cossack.name === OLD_COSSACK.name) updated.name = next.name
    if ((cossack.notes ?? '').trim() === OLD_COSSACK.notes) updated.notes = next.notes
    if (cossack.videoUrl === OLD_COSSACK.videoUrl) Object.assign(updated, { videoUrl: next.videoUrl, videoChannel: next.videoChannel })
    if (['name', 'notes', 'videoUrl'].some((field) => updated[field] !== cossack[field])) changed.push(updated)
  }

  for (const exercise of toDelete) await remove(db, 'exercises', exercise.id)
  await writeAll(db, { exercises: changed, settings: [{ key: 'mobilityRoutineTrimmed', value: true }] })
  return changed.length + toDelete.length > 0
}

/**
 * Carga las sesiones de fuerza de partida (tren superior e inferior) la primera vez.
 * Se hace UNA sola vez por dispositivo (ajuste "templatesSeeded"): si luego las cambias o las borras, no vuelven.
 * Quita de ellas los ejercicios que no existan en este dispositivo. Ejecutar DESPUÉS de seedLibraryIfNeeded.
 * Devuelve true si escribió algo.
 */
export async function seedTemplatesIfNeeded(db) {
  if (await getSetting(db, 'templatesSeeded', false)) return false
  const [exercises, existing] = await Promise.all([getAll(db, 'exercises'), getAll(db, 'templates')])
  if (exercises.length === 0) return false // sin ejercicios no hay con qué armarlas: se intentará otra vez más adelante
  const haveExercises = new Set(exercises.map((exercise) => exercise.id))
  const haveTemplates = new Set(existing.map((template) => template.id))

  const templates = DEFAULT_TEMPLATES.filter((template) => !haveTemplates.has(template.id))
    .map((template) => ({
      ...template,
      items: template.items
        .filter((item) => haveExercises.has(item.exerciseId))
        .map((item) => ({
          ...item,
          coreExerciseId: item.coreExerciseId === RANDOM_CORE || haveExercises.has(item.coreExerciseId) ? item.coreExerciseId : null,
        })),
    }))
    .filter((template) => template.items.length > 0)

  await writeAll(db, { templates, settings: [{ key: 'templatesSeeded', value: true }] })
  return templates.length > 0
}
