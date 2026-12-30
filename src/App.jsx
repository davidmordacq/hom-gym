import { useCallback, useEffect, useRef, useState } from 'react'
import { autoSyncDue } from './core/intervals.js'
import { DEFAULT_PROGRESSION_RULES, sanitizeRules } from './core/progressionConfig.js'
import { syncIntervals } from './storage/intervalsSync.js'
import { getAll, getSetting, openDb } from './storage/db.js'
import { DEFAULT_GOALS } from './core/defaultData.js'
import { DEFAULT_PER_SIDE_REST_SECONDS, DEFAULT_REST_SECONDS } from './core/templates.js'
import {
  migrateCoreToRandomIfNeeded, seedIfNeeded, seedLibraryIfNeeded, seedLowerSquatsIfNeeded, seedPlanksInCorePoolIfNeeded,
  seedScaleLevelsIfNeeded, seedSingleLegSquatIfNeeded, seedTemplatesIfNeeded, trimMobilityRoutineIfNeeded, updateGobletNotesIfNeeded,
  updateSupermanVideoIfNeeded,
} from './storage/seed.js'
import { CORE_REST_POOL_IDS } from './core/exerciseLibrary.js'
import { applyTheme } from './theme.js'
import { CalendarIcon, ChartIcon, DumbbellIcon, HistoryIcon, HomeIcon, SlidersIcon } from './ui/icons.jsx'
import Exercises from './screens/Exercises.jsx'
import History from './screens/History.jsx'
import CoreRunner from './screens/CoreRunner.jsx'
import MobilityRunner from './screens/MobilityRunner.jsx'
import Progress from './screens/Progress.jsx'
import SessionRunner from './screens/SessionRunner.jsx'
import Settings from './screens/Settings.jsx'
import Today from './screens/Today.jsx'
import Week from './screens/Week.jsx'

const TABS = [
  { id: 'today', label: 'Hoy', Icon: HomeIcon },
  { id: 'week', label: 'Semana', Icon: CalendarIcon },
  { id: 'history', label: 'Historial', Icon: HistoryIcon },
  { id: 'progress', label: 'Progreso', Icon: ChartIcon },
  { id: 'exercises', label: 'Ejercicios', Icon: DumbbellIcon },
  { id: 'settings', label: 'Ajustes', Icon: SlidersIcon },
]

/** Pide al navegador que no borre los datos por falta de espacio. Devuelve si quedó protegido. */
async function requestPersistence() {
  try {
    if (await navigator.storage?.persisted?.()) return true
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

async function loadAppData(db) {
  // También tras restaurar una copia antigua que no traía ejercicios, niveles o sesiones. El orden importa:
  // las sesiones de partida necesitan que los ejercicios ya estén cargados.
  await seedLibraryIfNeeded(db)
  await seedScaleLevelsIfNeeded(db)
  await seedTemplatesIfNeeded(db)
  await migrateCoreToRandomIfNeeded(db)
  await seedPlanksInCorePoolIfNeeded(db)
  await seedLowerSquatsIfNeeded(db)
  await seedSingleLegSquatIfNeeded(db)
  await updateGobletNotesIfNeeded(db)
  await updateSupermanVideoIfNeeded(db)
  await trimMobilityRoutineIfNeeded(db)
  const [plan, theme, exercises, scales, rules, templates, sessions, goals, restSeconds, perSideRestSeconds, installedAt, lastBackupAt, backupSnoozedUntil, intervalsKey, intervalsLastSyncAt, intervalsLastResult, storedCorePool] = await Promise.all([
    getAll(db, 'plan'),
    getSetting(db, 'theme', 'dark'),
    getAll(db, 'exercises'),
    getAll(db, 'scales'),
    getSetting(db, 'progressionRules', DEFAULT_PROGRESSION_RULES),
    getAll(db, 'templates'),
    getAll(db, 'sessions'),
    getSetting(db, 'goals', DEFAULT_GOALS),
    getSetting(db, 'restSeconds', DEFAULT_REST_SECONDS),
    getSetting(db, 'perSideRestSeconds', DEFAULT_PER_SIDE_REST_SECONDS),
    getSetting(db, 'installedAt', null),
    getSetting(db, 'lastBackupAt', null),
    getSetting(db, 'backupSnoozedUntil', null),
    getSetting(db, 'intervalsApiKey', null),
    getSetting(db, 'intervalsLastSyncAt', null),
    getSetting(db, 'intervalsLastResult', null),
    getSetting(db, 'corePool', null),
  ])
  applyTheme(theme)
  // Si las reglas guardadas estuvieran dañadas, se usan las de fábrica en vez de romper la app.
  return {
    plan,
    theme,
    exercises,
    scales,
    rules: sanitizeRules(rules),
    templates,
    sessions,
    goals,
    restSeconds,
    perSideRestSeconds,
    installedAt,
    lastBackupAt,
    backupSnoozedUntil,
    // Conjunto de core para los descansos: el que David haya marcado en Ajustes o, si no ha tocado nada, el de partida.
    corePool: Array.isArray(storedCorePool) ? storedCorePool : [...CORE_REST_POOL_IDS],
    // La clave en sí no sale de la base de datos: la pantalla solo sabe si está conectado.
    intervals: { connected: Boolean(intervalsKey), lastSyncAt: intervalsLastSyncAt, lastResult: intervalsLastResult },
  }
}

export default function App() {
  const [tab, setTab] = useState('today')
  const [runningId, setRunningId] = useState(null) // sesión de fuerza abierta a pantalla completa
  const [state, setState] = useState({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const db = await openDb()
        if (cancelled) return db.close()
        await seedIfNeeded(db)
        const data = await loadAppData(db)
        const persisted = await requestPersistence()
        if (!cancelled) setState({ status: 'ready', db, persisted, ...data })
      } catch (error) {
        if (!cancelled) setState({ status: 'error', error })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const reload = useCallback(async () => {
    const data = await loadAppData(state.db)
    setState((previous) => ({ ...previous, ...data }))
  }, [state.db])

  // Al abrir la app, si Intervals.icu está conectado y hace más de 6 horas que no se sincroniza, se sincroniza solo.
  // Un fallo (sin internet, por ejemplo) no molesta: queda apuntado en Ajustes.
  const autoSynced = useRef(false)
  useEffect(() => {
    if (state.status !== 'ready' || autoSynced.current) return
    autoSynced.current = true
    if (!state.intervals.connected || !autoSyncDue(state.intervals.lastSyncAt)) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    syncIntervals(state.db)
      .catch(() => {})
      .finally(() => reload())
  }, [state.status]) // eslint-disable-line react-hooks/exhaustive-deps

  if (state.status === 'loading') return <p className="status">Abriendo…</p>

  if (state.status === 'error') {
    return (
      <main className="screen">
        <h1>No se pudo abrir el guardado</h1>
        <p className="muted">
          La app necesita guardar tus datos en este dispositivo y el navegador no lo permite. Si estás en una
          ventana privada, ábrela en una ventana normal.
        </p>
        <p className="muted small">{String(state.error?.message ?? state.error)}</p>
      </main>
    )
  }

  // La sesión en curso ocupa toda la pantalla (sin menú inferior) para no tocarlo sin querer.
  if (runningId) {
    const exit = async () => {
      setRunningId(null)
      await reload()
    }
    const runningType = state.sessions.find((s) => s.id === runningId)?.type
    if (runningType === 'core') {
      return (
        <div className="app">
          <main className="screen">
            <CoreRunner db={state.db} sessionId={runningId} exercises={state.exercises} onExit={exit} onChanged={reload} />
          </main>
        </div>
      )
    }
    if (runningType === 'mobility') {
      return (
        <div className="app">
          <main className="screen">
            <MobilityRunner db={state.db} sessionId={runningId} exercises={state.exercises} onExit={exit} onChanged={reload} />
          </main>
        </div>
      )
    }
    return (
      <div className="app">
        <main className="screen">
          <SessionRunner
            db={state.db}
            sessionId={runningId}
            exercises={state.exercises}
            scales={state.scales}
            rules={state.rules}
            restSeconds={state.restSeconds}
            corePool={state.corePool}
            sessions={state.sessions}
            onExit={exit}
            onChanged={reload}
          />
        </main>
      </div>
    )
  }

  return (
    <div className="app">
      <main className="screen">
        {tab === 'today' && (
          <Today
            db={state.db}
            plan={state.plan}
            templates={state.templates}
            exercises={state.exercises}
            sessions={state.sessions}
            rules={state.rules}
            restSeconds={state.restSeconds}
            perSideRestSeconds={state.perSideRestSeconds}
            lastBackupAt={state.lastBackupAt}
            backupSnoozedUntil={state.backupSnoozedUntil}
            onOpenSession={setRunningId}
            onChanged={reload}
          />
        )}
        {tab === 'week' && (
          <Week
            db={state.db}
            plan={state.plan}
            templates={state.templates}
            sessions={state.sessions}
            exercises={state.exercises}
            rules={state.rules}
            restSeconds={state.restSeconds}
            perSideRestSeconds={state.perSideRestSeconds}
            goals={state.goals}
            installedAt={state.installedAt}
            onChanged={reload}
          />
        )}
        {tab === 'history' && (
          <History db={state.db} sessions={state.sessions} exercises={state.exercises} scales={state.scales} onChanged={reload} />
        )}
        {tab === 'progress' && (
          <Progress db={state.db} sessions={state.sessions} exercises={state.exercises} scales={state.scales} templates={state.templates} />
        )}
        {tab === 'exercises' && (
          <Exercises
            db={state.db}
            exercises={state.exercises}
            scales={state.scales}
            rules={state.rules}
            sessions={state.sessions}
            templates={state.templates}
            onChanged={reload}
          />
        )}
        {tab === 'settings' && (
          <Settings
            db={state.db}
            theme={state.theme}
            persisted={state.persisted}
            restSeconds={state.restSeconds}
            perSideRestSeconds={state.perSideRestSeconds}
            rules={state.rules}
            lastBackupAt={state.lastBackupAt}
            intervals={state.intervals}
            exercises={state.exercises}
            corePool={state.corePool}
            onChanged={reload}
          />
        )}
      </main>
      <nav className="tabbar" aria-label="Secciones">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`tab${tab === id ? ' tab-active' : ''}`}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => setTab(id)}
          >
            <Icon />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
