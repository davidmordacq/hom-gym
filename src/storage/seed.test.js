import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_SCALES } from '../core/defaultData.js'
import { DEFAULT_EXERCISES, GOBLET_NOTES, OLD_GOBLET_NOTES, ORIGINAL_LIBRARY_IDS } from '../core/exerciseLibrary.js'
import { MOBILITY_EXERCISES, OLD_COSSACK, REMOVED_MOBILITY_IDS } from '../core/mobilityLibrary.js'
import { get, getAll, getSetting, openDb, put, putMany, remove, replaceAll } from './db.js'
import {
  seedIfNeeded, seedLibraryIfNeeded, seedLowerSquatsIfNeeded, seedPlanksInCorePoolIfNeeded, seedScaleLevelsIfNeeded,
  seedSingleLegSquatIfNeeded, seedTemplatesIfNeeded, trimMobilityRoutineIfNeeded, updateGobletNotesIfNeeded,
  updateSupermanVideoIfNeeded,
} from './seed.js'

let db
let counter = 0
beforeEach(async () => {
  counter += 1
  db = await openDb(`seed-test-db-${counter}`)
})

const LIBRARY = [...DEFAULT_EXERCISES, ...MOBILITY_EXERCISES]
const NEW_IDS = LIBRARY.map((e) => e.id).filter((id) => !ORIGINAL_LIBRARY_IDS.includes(id))
const idsOf = async () => (await getAll(db, 'exercises')).map((e) => e.id).sort()

/** Un móvil con la entrega 1b: tiene los 30 ejercicios originales y la marca antigua, pero no la lista de ofrecidos. */
async function phoneWithDelivery1b() {
  await seedIfNeeded(db)
  await putMany(db, 'exercises', DEFAULT_EXERCISES.filter((e) => ORIGINAL_LIBRARY_IDS.includes(e.id)))
  await put(db, 'settings', { key: 'exerciseLibrarySeeded', value: true })
}

describe('la biblioteca y las ofertas', () => {
  it('los 30 originales siguen en la biblioteca y hay ejercicios nuevos', () => {
    const ids = LIBRARY.map((e) => e.id)
    for (const id of ORIGINAL_LIBRARY_IDS) expect(ids).toContain(id)
    expect(ORIGINAL_LIBRARY_IDS).toHaveLength(30)
    expect(NEW_IDS.length).toBeGreaterThan(0)
  })
})

describe('seedLibraryIfNeeded', () => {
  it('en una instalación nueva carga la biblioteca entera y apunta lo ofrecido', async () => {
    await seedIfNeeded(db)
    expect(await seedLibraryIfNeeded(db)).toBe(true)
    expect(await getAll(db, 'exercises')).toHaveLength(LIBRARY.length)
    expect((await getSetting(db, 'offeredExerciseIds')).sort()).toEqual(LIBRARY.map((e) => e.id).sort())
  })

  it('la segunda vez no hace nada (no recupera lo que borraste)', async () => {
    await seedLibraryIfNeeded(db)
    await remove(db, 'exercises', 'crunch')
    await remove(db, 'exercises', NEW_IDS[0])
    expect(await seedLibraryIfNeeded(db)).toBe(false)
    expect(await get(db, 'exercises', 'crunch')).toBeUndefined()
    expect(await get(db, 'exercises', NEW_IDS[0])).toBeUndefined()
  })

  it('no pisa un ejercicio que ya existe con el mismo id (respeta tus cambios)', async () => {
    await put(db, 'exercises', { ...DEFAULT_EXERCISES[0], name: 'Mi sentadilla' })
    await seedLibraryIfNeeded(db)
    expect((await get(db, 'exercises', DEFAULT_EXERCISES[0].id)).name).toBe('Mi sentadilla')
    expect(await getAll(db, 'exercises')).toHaveLength(LIBRARY.length)
  })

  it('conserva los ejercicios que creaste tú', async () => {
    await put(db, 'exercises', { id: 'custom-1', name: 'Mío', muscleGroups: ['core'], resistanceType: 'resisted', scaleId: null })
    await seedLibraryIfNeeded(db)
    expect(await get(db, 'exercises', 'custom-1')).toBeDefined()
  })

  it('un móvil con la 1b recibe solo los ejercicios nuevos', async () => {
    await phoneWithDelivery1b()
    expect(await seedLibraryIfNeeded(db)).toBe(true)
    expect(await idsOf()).toEqual(LIBRARY.map((e) => e.id).sort())
    expect(await seedLibraryIfNeeded(db)).toBe(false)
  })

  it('un móvil con la 1b que borró un ejercicio original no lo recupera', async () => {
    await phoneWithDelivery1b()
    await remove(db, 'exercises', 'crunch')
    await seedLibraryIfNeeded(db)
    expect(await get(db, 'exercises', 'crunch')).toBeUndefined()
    for (const id of NEW_IDS) expect(await get(db, 'exercises', id), id).toBeDefined()
  })

  it('un móvil con la 1b que editó un original conserva su edición', async () => {
    await phoneWithDelivery1b()
    await put(db, 'exercises', { ...DEFAULT_EXERCISES.find((e) => e.id === 'crunch'), name: 'Mi abdominal' })
    await seedLibraryIfNeeded(db)
    expect((await get(db, 'exercises', 'crunch')).name).toBe('Mi abdominal')
  })

  it('añade una escala que falta solo si la necesita un ejercicio nuevo', async () => {
    await phoneWithDelivery1b()
    await remove(db, 'scales', 'ankle-weights') // ningún ejercicio nuevo la usa: no debe volver
    await remove(db, 'scales', 'kg') // los ejercicios nuevos con kg la necesitan: vuelve
    await seedLibraryIfNeeded(db)
    const ids = (await getAll(db, 'scales')).map((s) => s.id)
    expect(ids).toContain('kg')
    expect(ids).not.toContain('ankle-weights')
  })

  it('no toca una escala existente aunque la hayas cambiado', async () => {
    await put(db, 'scales', { id: 'bands', name: 'Mis bandas', levels: [{ id: 'band-red', label: 'Roja' }] })
    await seedLibraryIfNeeded(db)
    expect((await get(db, 'scales', 'bands')).name).toBe('Mis bandas')
  })

  it('tras restaurar una copia antigua (sin biblioteca ni marcas) la biblioteca vuelve a cargarse', async () => {
    await seedIfNeeded(db)
    await seedLibraryIfNeeded(db)
    await replaceAll(db, { scales: DEFAULT_SCALES.slice(0, 2), settings: [{ key: 'seeded', value: true }] })
    expect(await getAll(db, 'exercises')).toHaveLength(0)
    expect(await seedLibraryIfNeeded(db)).toBe(true)
    expect(await getAll(db, 'exercises')).toHaveLength(LIBRARY.length)
    expect((await getAll(db, 'scales')).map((s) => s.id)).toEqual(expect.arrayContaining(['bands', 'kg']))
  })

  it('una copia con la lista de ofrecidos completa respeta que no haya ejercicios', async () => {
    await replaceAll(db, { settings: [{ key: 'offeredExerciseIds', value: LIBRARY.map((e) => e.id) }] })
    expect(await seedLibraryIfNeeded(db)).toBe(false)
    expect(await getAll(db, 'exercises')).toHaveLength(0)
  })

  it('una copia de la 1b sin ejercicios recibe solo los nuevos', async () => {
    await replaceAll(db, { settings: [{ key: 'exerciseLibrarySeeded', value: true }] })
    await seedLibraryIfNeeded(db)
    expect(await idsOf()).toEqual([...NEW_IDS].sort())
  })

  it('puede ejecutarse dos veces a la vez sin duplicar nada', async () => {
    await Promise.all([seedLibraryIfNeeded(db), seedLibraryIfNeeded(db)])
    expect(await getAll(db, 'exercises')).toHaveLength(LIBRARY.length)
  })
})

/** Escala de bandas tal como la tenía un móvil de la 1b: solo azul y verde. */
const OLD_BANDS = { id: 'bands', name: 'Bandas elásticas', levels: [
  { id: 'band-blue', label: 'Banda azul (más suave)' },
  { id: 'band-green', label: 'Banda verde (media)' },
] }
const levelIds = async () => (await get(db, 'scales', 'bands')).levels.map((l) => l.id)

describe('seedScaleLevelsIfNeeded (banda amarilla)', () => {
  it('la banda amarilla es la más dura: va después de la azul y la verde', () => {
    expect(DEFAULT_SCALES.find((s) => s.id === 'bands').levels.map((l) => l.id)).toEqual(['band-blue', 'band-green', 'band-yellow'])
  })

  it('en un móvil que ya tenía azul y verde, la añade al final', async () => {
    await put(db, 'scales', OLD_BANDS)
    expect(await seedScaleLevelsIfNeeded(db)).toBe(true)
    expect(await levelIds()).toEqual(['band-blue', 'band-green', 'band-yellow'])
  })

  it('solo la ofrece una vez: si la quitas, no vuelve', async () => {
    await put(db, 'scales', OLD_BANDS)
    await seedScaleLevelsIfNeeded(db)
    await put(db, 'scales', OLD_BANDS)
    expect(await seedScaleLevelsIfNeeded(db)).toBe(false)
    expect(await levelIds()).toEqual(['band-blue', 'band-green'])
  })

  it('en una instalación nueva no la duplica', async () => {
    await seedIfNeeded(db)
    await seedScaleLevelsIfNeeded(db)
    expect(await levelIds()).toEqual(['band-blue', 'band-green', 'band-yellow'])
  })

  it('respeta tus propias bandas: si ya tienes un nivel con ese id no lo toca; si no existe la escala, no la crea', async () => {
    await put(db, 'scales', { id: 'bands', name: 'Mis bandas', levels: [{ id: 'band-yellow', label: 'Mi amarilla' }, { id: 'band-red', label: 'Roja' }] })
    await seedScaleLevelsIfNeeded(db)
    expect((await get(db, 'scales', 'bands')).levels.map((l) => l.label)).toEqual(['Mi amarilla', 'Roja'])
    await remove(db, 'scales', 'bands')
    await remove(db, 'settings', 'offeredScaleLevelIds')
    expect(await seedScaleLevelsIfNeeded(db)).toBe(false)
    expect(await get(db, 'scales', 'bands')).toBeUndefined()
  })

  it('si la banda amarilla va sin la verde, se pone al final', async () => {
    await put(db, 'scales', { id: 'bands', name: 'Bandas', levels: [{ id: 'band-blue', label: 'Azul' }] })
    await seedScaleLevelsIfNeeded(db)
    expect(await levelIds()).toEqual(['band-blue', 'band-yellow'])
  })
})

describe('seedTemplatesIfNeeded (sesiones de partida)', () => {
  it('carga tren superior e inferior una vez la biblioteca está cargada', async () => {
    await seedIfNeeded(db)
    await seedLibraryIfNeeded(db)
    expect(await seedTemplatesIfNeeded(db)).toBe(true)
    const templates = await getAll(db, 'templates')
    expect(templates.map((t) => t.id).sort()).toEqual(['tpl-lower', 'tpl-upper'])
    expect(templates.find((t) => t.id === 'tpl-upper').items).toHaveLength(6)
    expect(templates.find((t) => t.id === 'tpl-lower').items).toHaveLength(7)
  })

  it('solo una vez: lo que borres o cambies no vuelve a cambiar', async () => {
    await seedLibraryIfNeeded(db)
    await seedTemplatesIfNeeded(db)
    await remove(db, 'templates', 'tpl-lower')
    await put(db, 'templates', { ...(await get(db, 'templates', 'tpl-upper')), name: 'Mi superior' })
    expect(await seedTemplatesIfNeeded(db)).toBe(false)
    expect(await get(db, 'templates', 'tpl-lower')).toBeUndefined()
    expect((await get(db, 'templates', 'tpl-upper')).name).toBe('Mi superior')
  })

  it('quita de las sesiones los ejercicios que no existen en este móvil (y su core)', async () => {
    await seedLibraryIfNeeded(db)
    await remove(db, 'exercises', 'push-up')
    await remove(db, 'exercises', 'dead-bug')
    await seedTemplatesIfNeeded(db)
    const upper = await get(db, 'templates', 'tpl-upper')
    expect(upper.items.map((i) => i.exerciseId)).not.toContain('push-up')
    expect(upper.items.every((i) => i.coreExerciseId !== 'dead-bug')).toBe(true)
    expect(upper.items.find((i) => i.exerciseId === 'assisted-pull-up').coreExerciseId).toBe('random') // el core aleatorio no depende de un ejercicio concreto
  })

  it('sin ejercicios no crea sesiones vacías', async () => {
    expect(await seedTemplatesIfNeeded(db)).toBe(false)
    expect(await getAll(db, 'templates')).toHaveLength(0)
  })

  it('no pisa una sesión tuya con el mismo id', async () => {
    await seedLibraryIfNeeded(db)
    await put(db, 'templates', { id: 'tpl-upper', name: 'Mía', order: 1, items: [] })
    await seedTemplatesIfNeeded(db)
    expect((await get(db, 'templates', 'tpl-upper')).name).toBe('Mía')
  })
})

describe('seedPlanksInCorePoolIfNeeded (planchas en el core de los descansos)', () => {
  it('si David ya había tocado el conjunto, añade las dos planchas una vez y respeta el resto', async () => {
    await put(db, 'settings', { key: 'corePool', value: ['dead-bug', 'superman'] })
    expect(await seedPlanksInCorePoolIfNeeded(db)).toBe(true)
    expect(await getSetting(db, 'corePool', null)).toEqual(['dead-bug', 'superman', 'plank', 'side-plank'])
  })

  it('solo una vez: si luego las quita, no vuelven', async () => {
    await put(db, 'settings', { key: 'corePool', value: ['dead-bug'] })
    await seedPlanksInCorePoolIfNeeded(db)
    await put(db, 'settings', { key: 'corePool', value: ['dead-bug', 'superman'] })
    expect(await seedPlanksInCorePoolIfNeeded(db)).toBe(false)
    expect(await getSetting(db, 'corePool', null)).toEqual(['dead-bug', 'superman'])
  })

  it('si nunca tocó el conjunto no lo guarda (ya incluye las planchas por defecto) y solo apunta la marca', async () => {
    expect(await seedPlanksInCorePoolIfNeeded(db)).toBe(false)
    expect(await getSetting(db, 'corePool', null)).toBeNull()
    expect(await getSetting(db, 'corePoolPlanksOffered', false)).toBe(true)
  })

  it('no duplica una plancha que ya estuviera marcada', async () => {
    await put(db, 'settings', { key: 'corePool', value: ['plank', 'dead-bug'] })
    await seedPlanksInCorePoolIfNeeded(db)
    expect(await getSetting(db, 'corePool', null)).toEqual(['plank', 'dead-bug', 'side-plank'])
  })
})

describe('seedLowerSquatsIfNeeded (50 sentadillas primero en Tren inferior)', () => {
  const OLD_LOWER = {
    id: 'tpl-lower',
    name: 'Tren inferior',
    order: 2,
    items: [{ exerciseId: 'bulgarian-split-squat', sets: 3, perSide: true, coreExerciseId: 'random' }],
  }
  const firstOf = async () => (await get(db, 'templates', 'tpl-lower')).items.map((i) => i.exerciseId)

  it('en un móvil con la sesión antigua, la pone la primera con 1 serie, y solo una vez', async () => {
    await seedLibraryIfNeeded(db)
    await put(db, 'templates', OLD_LOWER)
    expect(await seedLowerSquatsIfNeeded(db)).toBe(true)
    expect(await firstOf()).toEqual(['bodyweight-squat', 'bulgarian-split-squat'])
    expect((await get(db, 'templates', 'tpl-lower')).items[0]).toMatchObject({ sets: 1, perSide: false, coreExerciseId: null })
    // si luego la quita o la mueve, no vuelve a tocarse
    await put(db, 'templates', OLD_LOWER)
    expect(await seedLowerSquatsIfNeeded(db)).toBe(false)
    expect(await firstOf()).toEqual(['bulgarian-split-squat'])
  })

  it('en una instalación nueva la sesión de partida ya la lleva primera y no se duplica', async () => {
    await seedIfNeeded(db)
    await seedLibraryIfNeeded(db)
    await seedTemplatesIfNeeded(db)
    expect((await firstOf())[0]).toBe('bodyweight-squat')
    expect(await seedLowerSquatsIfNeeded(db)).toBe(false)
    expect((await firstOf()).filter((id) => id === 'bodyweight-squat')).toHaveLength(1)
  })

  it('si no hay sesión Tren inferior (la borró) no la crea', async () => {
    await seedLibraryIfNeeded(db)
    await put(db, 'templates', { ...OLD_LOWER, id: 'otra', name: 'Otra' })
    expect(await seedLowerSquatsIfNeeded(db)).toBe(false)
    expect(await get(db, 'templates', 'tpl-lower')).toBeUndefined()
  })

  it('sin ejercicios cargados no hace nada ni apunta la marca (se intentará más adelante)', async () => {
    await put(db, 'templates', OLD_LOWER)
    expect(await seedLowerSquatsIfNeeded(db)).toBe(false)
    expect(await getSetting(db, 'lowerSquatsAdded', false)).toBe(false)
  })
})

describe('seedSingleLegSquatIfNeeded (sentadilla a una pierna tras la búlgara)', () => {
  const OLD_LOWER = {
    id: 'tpl-lower',
    name: 'Tren inferior',
    order: 2,
    items: [
      { exerciseId: 'bodyweight-squat', sets: 1, perSide: false, coreExerciseId: null },
      { exerciseId: 'bulgarian-split-squat', sets: 3, perSide: true, coreExerciseId: 'random' },
      { exerciseId: 'goblet-squat', sets: 3, perSide: false, coreExerciseId: 'random' },
    ],
  }
  const idsInLower = async () => (await get(db, 'templates', 'tpl-lower')).items.map((i) => i.exerciseId)

  it('en un móvil con la sesión antigua, la pone justo después de la búlgara, a 3 series por cada lado, y solo una vez', async () => {
    await seedLibraryIfNeeded(db)
    await put(db, 'templates', OLD_LOWER)
    expect(await seedSingleLegSquatIfNeeded(db)).toBe(true)
    expect(await idsInLower()).toEqual(['bodyweight-squat', 'bulgarian-split-squat', 'single-leg-box-squat', 'goblet-squat'])
    expect((await get(db, 'templates', 'tpl-lower')).items[2]).toMatchObject({ sets: 3, perSide: true, coreExerciseId: 'random' })
    await put(db, 'templates', OLD_LOWER) // si luego la quita, no vuelve
    expect(await seedSingleLegSquatIfNeeded(db)).toBe(false)
    expect(await idsInLower()).toEqual(['bodyweight-squat', 'bulgarian-split-squat', 'goblet-squat'])
  })

  it('en una instalación nueva ya viene en la sesión de partida y no se duplica', async () => {
    await seedIfNeeded(db)
    await seedLibraryIfNeeded(db)
    await seedTemplatesIfNeeded(db)
    expect(await seedSingleLegSquatIfNeeded(db)).toBe(false)
    expect((await idsInLower()).filter((id) => id === 'single-leg-box-squat')).toHaveLength(1)
  })

  it('sin la búlgara en la sesión, la pone la primera; sin sesión Tren inferior no crea nada', async () => {
    await seedLibraryIfNeeded(db)
    await put(db, 'templates', { ...OLD_LOWER, items: [OLD_LOWER.items[2]] })
    await seedSingleLegSquatIfNeeded(db)
    expect((await idsInLower())[0]).toBe('single-leg-box-squat')
  })

  it('sin ejercicios cargados no hace nada ni apunta la marca', async () => {
    await put(db, 'templates', OLD_LOWER)
    expect(await seedSingleLegSquatIfNeeded(db)).toBe(false)
    expect(await getSetting(db, 'singleLegSquatAdded', false)).toBe(false)
  })
})

describe('updateGobletNotesIfNeeded (descripción de la goblet)', () => {
  it('cambia la descripción antigua por la nueva, que explica bajar despacio y aguantar abajo, una sola vez', async () => {
    await put(db, 'exercises', { ...DEFAULT_EXERCISES.find((e) => e.id === 'goblet-squat'), notes: OLD_GOBLET_NOTES })
    expect(await updateGobletNotesIfNeeded(db)).toBe(true)
    const notes = (await get(db, 'exercises', 'goblet-squat')).notes
    expect(notes).toBe(GOBLET_NOTES)
    expect(notes).toMatch(/despacio/)
    expect(notes).toMatch(/aguanta/)
    expect(notes.startsWith(OLD_GOBLET_NOTES)).toBe(true) // conserva lo que ya decía
    expect(await updateGobletNotesIfNeeded(db)).toBe(false)
  })

  it('si David la había editado, no la pisa', async () => {
    await put(db, 'exercises', { ...DEFAULT_EXERCISES.find((e) => e.id === 'goblet-squat'), notes: 'Mi nota' })
    expect(await updateGobletNotesIfNeeded(db)).toBe(false)
    expect((await get(db, 'exercises', 'goblet-squat')).notes).toBe('Mi nota')
  })

  it('sin la goblet (borrada o aún no cargada) no hace nada', async () => {
    expect(await updateGobletNotesIfNeeded(db)).toBe(false)
    expect(await getAll(db, 'exercises')).toEqual([])
  })
})

describe('updateSupermanVideoIfNeeded (vídeo del superman)', () => {
  const superman = DEFAULT_EXERCISES.find((e) => e.id === 'superman')
  const OLD = 'https://www.youtube.com/watch?v=jTNpZIl1qU0'

  it('cambia el vídeo antiguo por el nuevo, una sola vez', async () => {
    await put(db, 'exercises', { ...superman, videoUrl: OLD, videoChannel: 'MoveU' })
    expect(await updateSupermanVideoIfNeeded(db)).toBe(true)
    expect(await get(db, 'exercises', 'superman')).toMatchObject({ videoUrl: superman.videoUrl, videoChannel: 'Deportika Online' })
    expect(await updateSupermanVideoIfNeeded(db)).toBe(false)
  })

  it('si David había puesto otro, no lo pisa', async () => {
    await put(db, 'exercises', { ...superman, videoUrl: 'https://youtu.be/abcdefghijk' })
    expect(await updateSupermanVideoIfNeeded(db)).toBe(false)
    expect((await get(db, 'exercises', 'superman')).videoUrl).toBe('https://youtu.be/abcdefghijk')
  })

  it('sin el ejercicio no hace nada', async () => {
    expect(await updateSupermanVideoIfNeeded(db)).toBe(false)
    expect(await getAll(db, 'exercises')).toEqual([])
  })
})

describe('la sentadilla a una pierna de la biblioteca', () => {
  const squat = DEFAULT_EXERCISES.find((e) => e.id === 'single-leg-box-squat')
  it('existe, con vídeo y una descripción que explica la rodilla, el apoyo y la altura de la silla', () => {
    expect(squat).toBeDefined()
    expect(squat.videoUrl).toMatch(/Y2n7MbxIYO4/)
    expect(squat.notes).toMatch(/RODILLA/)
    expect(squat.notes).toMatch(/misma dirección que la punta del pie/)
    expect(squat.notes).toMatch(/hacia dentro/)
    expect(squat.notes).toMatch(/de un lado a otro/)
    expect(squat.notes).toMatch(/Agárrate/)
    expect(squat.notes).toMatch(/más alta que tu rodilla/i)
    expect(squat.notes).toMatch(/dolor/)
  })
  it('no es de los 30 originales (llega al móvil como ejercicio nuevo)', () => {
    expect(ORIGINAL_LIBRARY_IDS).not.toContain('single-leg-box-squat')
  })
})

describe('seedIfNeeded (primera vez)', () => {
  it('incluye ya la escala de tobilleras', async () => {
    await seedIfNeeded(db)
    expect((await getAll(db, 'scales')).map((s) => s.id)).toContain('ankle-weights')
  })
})

describe('trimMobilityRoutineIfNeeded (cambios en la rutina de movilidad)', () => {
  const cossack = MOBILITY_EXERCISES.find((e) => e.id === 'mob-cossack')
  const old = (id) => ({ id, name: id, category: 'mobility', muscleGroups: [], resistanceType: 'resisted', scaleId: null })
  const phone = async () => {
    await put(db, 'exercises', { ...cossack, ...OLD_COSSACK })
    for (const id of REMOVED_MOBILITY_IDS) await put(db, 'exercises', old(id))
    await put(db, 'exercises', old('mob-neck'))
  }

  it('la biblioteca ya no trae los quitados y la cosaca es sin peso', () => {
    for (const id of REMOVED_MOBILITY_IDS) expect(MOBILITY_EXERCISES.map((e) => e.id)).not.toContain(id)
    expect(cossack.notes).toMatch(/SIN PESO/)
    expect(cossack.videoUrl).not.toBe(OLD_COSSACK.videoUrl)
  })

  it('borra los quitados y cambia la cosaca, una sola vez', async () => {
    await phone()
    expect(await trimMobilityRoutineIfNeeded(db)).toBe(true)
    expect(await idsOf()).toEqual(['mob-cossack', 'mob-neck'])
    expect(await get(db, 'exercises', 'mob-cossack')).toEqual(cossack)
    expect(await trimMobilityRoutineIfNeeded(db)).toBe(false)
  })

  it('lo que está en el historial se archiva en vez de borrarse', async () => {
    await phone()
    await put(db, 'sessions', { id: 's1', type: 'mobility', mobilityDone: ['mob-hip-flexor'] })
    await trimMobilityRoutineIfNeeded(db)
    expect((await get(db, 'exercises', 'mob-hip-flexor')).archived).toBe(true)
    expect(await get(db, 'exercises', 'mob-lumbar-rotation')).toBeUndefined()
  })

  it('no pisa la descripción que David hubiera cambiado', async () => {
    await put(db, 'exercises', { ...cossack, ...OLD_COSSACK, notes: 'Mi nota' })
    await trimMobilityRoutineIfNeeded(db)
    expect(await get(db, 'exercises', 'mob-cossack')).toMatchObject({ notes: 'Mi nota', videoUrl: cossack.videoUrl })
  })
})
