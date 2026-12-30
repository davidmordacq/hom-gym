import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CORE_PACE_TEXT, CORE_ROUND_OPTIONS, beginCore, buildCoreSchedule, completedCoreWork, coreCue, coreElapsed, coreMinutes, corePhoto, coreSummary, coreTotalTurns,
  coreWorks,
  finishCoreSession, recoverCoreSession, repeatCoreSegment, resumeCoreSession, scheduleSeconds, segmentIndexAt, setCoreRounds, skipCoreSegment,
} from '../core/coreCircuit.js'
import { formatClock, pauseSession } from '../core/workout.js'
import { parseYoutubeId, youtubeWatchUrl } from '../core/youtube.js'
import { discardSession, loadSession, saveSession } from '../storage/sessions.js'
import { cueBeep, keepScreenAwake, unlockAudio } from '../ui/feedback.js'
import VideoPlayer from '../ui/VideoPlayer.jsx'

const PHASE_TEXT = { prep: 'Prepárate', rest: 'Descanso. Colócate para', work: '¡Dale!' }

/** Foto del ejercicio, sacada de su vídeo. Sin internet no carga y simplemente no se muestra. */
function Photo({ videoId, alt, className }) {
  const [failed, setFailed] = useState(null)
  const photo = corePhoto(videoId)
  if (!photo || failed === photo.src) return null
  return (
    <span className={className}>
      <img
        src={photo.src}
        alt={alt}
        style={photo.zoom > 1 ? { transform: `scale(${photo.zoom})`, transformOrigin: photo.origin } : undefined}
        onError={() => setFailed(photo.src)}
      />
    </span>
  )
}

/**
 * Bloque de core en marcha: va solo, sin tocar el móvil (cuenta atrás, pitidos y paso al siguiente). Antes de
 * empezar enseña la lista, con la descripción y el vídeo de cada ejercicio.
 */
export default function CoreRunner({ db, sessionId, exercises, onExit, onChanged }) {
  const [session, setSession] = useState(null)
  const [, setTick] = useState(0)
  const [openStep, setOpenStep] = useState(null)
  const [error, setError] = useState(null)
  const current = useRef(null) // la sesión más reciente, para el reloj y para guardar al salir
  const lastElapsed = useRef(0)

  const commit = useCallback(
    (next) => {
      current.current = next
      setSession(next)
      return saveSession(db, next).catch((e) => setError(`No se pudo guardar: ${e.message}`))
    },
    [db],
  )

  useEffect(() => {
    let cancelled = false
    loadSession(db, sessionId)
      .then((loaded) => {
        if (cancelled) return
        if (!loaded) return setError('La sesión ya no existe.')
        const recovered = recoverCoreSession(loaded)
        current.current = recovered
        lastElapsed.current = coreElapsed(recovered)
        setSession(recovered)
      })
      .catch((e) => !cancelled && setError(`No se pudo abrir la sesión: ${e.message}`))
    return () => {
      cancelled = true
    }
  }, [db, sessionId])

  const schedule = useMemo(() => (session ? buildCoreSchedule(session.steps, session.timing) : []), [session])
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises])

  const pauseNow = useCallback(() => {
    const s = current.current
    if (s && s.status === 'in_progress' && s.started && !s.pausedAt) commit(pauseSession(s))
  }, [commit])

  const finish = useCallback(async () => {
    const s = current.current
    if (!s || s.status !== 'in_progress') return
    await commit(finishCoreSession(s, buildCoreSchedule(s.steps, s.timing), { now: new Date() }))
    await onChanged()
  }, [commit, onChanged])

  // El reloj: pitidos, final automático y apuntar por dónde va en cada cambio de tramo.
  useEffect(() => {
    const id = setInterval(() => {
      const s = current.current
      if (!s || s.status !== 'in_progress' || !s.started || s.pausedAt) return
      const line = buildCoreSchedule(s.steps, s.timing)
      const elapsed = coreElapsed(s)
      const before = lastElapsed.current
      lastElapsed.current = elapsed
      cueBeep(coreCue(line, before, elapsed))
      if (elapsed >= scheduleSeconds(line)) finish()
      else {
        if (segmentIndexAt(line, before) !== segmentIndexAt(line, elapsed)) commit({ ...s, lastSeenAt: new Date().toISOString() })
        setTick((n) => n + 1)
      }
    }, 200)
    return () => clearInterval(id)
  }, [commit, finish])

  // Si se apaga la pantalla o se cambia de app (los pitidos dejarían de sonar), se pone en pausa. También al salir.
  useEffect(() => {
    const onHidden = () => document.visibilityState === 'hidden' && pauseNow()
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      document.removeEventListener('visibilitychange', onHidden)
      pauseNow()
    }
  }, [pauseNow])

  useEffect(() => {
    let release = () => {}
    let cancelled = false
    keepScreenAwake().then((fn) => {
      if (cancelled) fn()
      else release = fn
    })
    return () => {
      cancelled = true
      release()
    }
  }, [])

  function move(next) {
    lastElapsed.current = coreElapsed(next)
    commit(next)
  }

  async function discard(ask = true) {
    if (ask && !window.confirm('¿Descartar esta sesión de core? No se guardará. No se puede deshacer.')) return
    try {
      current.current = null
      await discardSession(db, sessionId)
      await onChanged()
      onExit()
    } catch (e) {
      setError(`No se pudo descartar: ${e.message}`)
    }
  }

  if (!session) {
    return (
      <>
        <button type="button" className="back" onClick={onExit}>
          ← Volver
        </button>
        <p className="status">{error ?? 'Abriendo la sesión…'}</p>
      </>
    )
  }

  const total = scheduleSeconds(schedule)

  if (session.status !== 'in_progress') {
    return (
      <>
        <h1>Core guardado</h1>
        <section className="card">
          <p>
            <strong>{session.durationMin} min</strong> · {session.coreLog.length} de {coreTotalTurns(session)} intervalos
          </p>
          <ul className="summary-list">
            {coreSummary(session).map((row) => (
              <li key={row.name}>
                <span>{row.name}</span>
                <span className="muted small">
                  {row.times} {row.times === 1 ? 'vez' : 'veces'} · {row.seconds} s
                </span>
              </li>
            ))}
          </ul>
          <label className="field">
            <span className="field-label">Notas (opcional)</span>
            <textarea rows={3} value={session.notes} onChange={(e) => commit({ ...session, notes: e.target.value })} />
          </label>
        </section>
        {error && <p className="message message-error">{error}</p>}
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={async () => {
              await onChanged()
              onExit()
            }}
          >
            Volver a Hoy
          </button>
        </div>
      </>
    )
  }

  if (!session.started) {
    return (
      <>
        <div className="run-header">
          <button type="button" className="back" onClick={() => discard(false)}>
            ← Volver
          </button>
        </div>
        <h1>Core</h1>
        <p className="muted">
          {session.timing.work} s de ejercicio y {session.timing.rest} s de descanso
        </p>
        <div className="field">
          <span className="field-label">¿Cuántas vueltas?</span>
          <div className="segmented" role="group" aria-label="Vueltas">
            {CORE_ROUND_OPTIONS.map((rounds) => {
              const active = session.timing.rounds === rounds
              return (
                <button
                  key={rounds}
                  type="button"
                  className={`seg core-round${active ? ' seg-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => commit(setCoreRounds(session, rounds))}
                >
                  <strong>
                    {rounds} {rounds === 1 ? 'vuelta' : 'vueltas'}
                  </strong>
                  <span>{coreMinutes(session.steps, rounds)} min</span>
                </button>
              )
            })}
          </div>
        </div>
        <p className="muted small">Va solo: pitidos a los 3, 2 y 1 s, al empezar y al acabar. Sube el volumen y deja la pantalla encendida.</p>
        {error && <p className="message message-error">{error}</p>}
        <div className="actions">
          <button
            type="button"
            className="btn btn-primary big-check"
            disabled={session.steps.length === 0}
            onClick={() => {
              unlockAudio()
              move(beginCore(session))
            }}
          >
            ▶ Empezar
          </button>
        </div>
        <section className="card" aria-label="Ejercicios del bloque">
          <h2>Una vuelta</h2>
          <p className="muted small">Toca un nombre para ver cómo se hace.</p>
          <ol className="routine">
            {session.steps.map((step, i) => {
              const exercise = byId.get(step.exerciseId)
              const open = openStep === i
              const videoId = parseYoutubeId(exercise?.videoUrl ?? '')
              return (
                <li key={`${step.exerciseId}-${step.name}`}>
                  <button type="button" className="routine-name core-routine" aria-expanded={open} onClick={() => setOpenStep(open ? null : i)}>
                    <span className="core-row">
                      <span>
                        <span className="exercise-name">
                          {i + 1}. {step.name}
                        </span>
                        <span className="muted small">{CORE_PACE_TEXT[step.pace]}</span>
                      </span>
                      <Photo videoId={videoId} alt="" className="core-thumb" />
                    </span>
                  </button>
                  {open && (
                    <div className="routine-detail">
                      <p>
                        <strong>Trabaja:</strong> {coreWorks(step.exerciseId)}
                      </p>
                      {exercise?.notes && <p>{exercise.notes}</p>}
                      {videoId && <VideoPlayer videoId={videoId} title={step.name} channel={exercise.videoChannel} />}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      </>
    )
  }

  const elapsed = coreElapsed(session)
  const index = segmentIndexAt(schedule, elapsed)
  const segment = schedule[Math.min(index, schedule.length - 1)]
  const step = session.steps[segment.stepIndex]
  const nextStep = session.steps[segment.stepIndex + 1] ?? (segment.round < session.timing.rounds ? session.steps[0] : null)
  const paused = Boolean(session.pausedAt)
  const resting = segment.kind !== 'work'
  const videoId = parseYoutubeId(byId.get(step.exerciseId)?.videoUrl ?? '')
  const percentLeft = total > 0 ? Math.max(0, Math.min(100, Math.round(((total - elapsed) / total) * 100))) : 0

  return (
    <>
      <div className="run-header">
        <button type="button" className="back" onClick={onExit}>
          ← Salir
        </button>
        <span className="muted small">
          Vuelta {segment.round} de {session.timing.rounds} · ejercicio {segment.stepIndex + 1} de {session.steps.length}
        </span>
      </div>

      <section className={`card core-stage${resting ? ' core-rest' : ' core-work'}${paused ? ' mobility-paused' : ''}`} aria-live="polite">
        <span className="core-phase">{paused ? 'En pausa' : PHASE_TEXT[segment.kind]}</span>
        <h1 className="core-name">{step.name}</h1>
        <span className="rest-clock core-clock" role="timer" aria-live="off">
          {Math.max(0, Math.ceil(segment.end - elapsed))}
        </span>
        <span className="muted">{CORE_PACE_TEXT[step.pace]}</span>
        <p className="core-works">
          <strong>Trabaja:</strong> {coreWorks(step.exerciseId)}
        </p>
        {videoId && (
          <a className="core-video" href={youtubeWatchUrl(videoId)} target="_blank" rel="noreferrer" onClick={pauseNow}>
            <Photo videoId={videoId} alt={`Cómo es: ${step.name}`} className="core-photo" />
            <span>▶ Ver vídeo en YouTube (se pone en pausa)</span>
          </a>
        )}
      </section>

      {paused && <p className="muted small">Al continuar tienes {session.timing.rest} s para colocarte y el ejercicio empieza de nuevo.</p>}

      <div className="core-progress">
        <p className="core-progress-text">
          <span>
            Llevas {completedCoreWork(session, schedule).length} de {coreTotalTurns(session)} ejercicios
          </span>
          <span>quedan {formatClock(Math.max(0, Math.round(total - elapsed)))}</span>
        </p>
        <div
          className="core-bar"
          role="progressbar"
          aria-label="Progreso del bloque"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={100 - percentLeft}
        >
          <span style={{ width: `${100 - percentLeft}%` }} />
        </div>
        <p className="core-progress-text">
          <span className="muted small">{nextStep ? `Después: ${nextStep.name}` : 'Es el último ejercicio.'}</span>
          <strong>Queda el {percentLeft} %</strong>
        </p>
      </div>

      <div className="actions">
        <button
          type="button"
          className="btn btn-primary big-check"
          onClick={() => {
            unlockAudio()
            move(paused ? resumeCoreSession(session, schedule) : pauseSession(session))
          }}
        >
          {paused ? '▶ Continuar' : '⏸ Pausar'}
        </button>
      </div>
      <div className="actions">
        <button type="button" className="btn btn-secondary" onClick={() => move(repeatCoreSegment(session, schedule))}>
          ← Repetir
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => move(skipCoreSegment(session, schedule))}>
          Saltar →
        </button>
      </div>
      {error && <p className="message message-error">{error}</p>}
      <div className="actions">
        <button type="button" className="btn btn-secondary" onClick={() => window.confirm('¿Terminar aquí? Se guarda lo que llevas.') && finish()}>
          Terminar aquí
        </button>
        <button type="button" className="btn btn-secondary btn-danger" onClick={() => discard()}>
          Descartar
        </button>
      </div>
    </>
  )
}
