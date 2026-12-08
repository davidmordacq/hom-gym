import { useEffect, useState } from 'react'
import { mobilityRoutine, routineMinutes } from '../core/exercises.js'
import { activeMillis, finishMobilitySession, formatClock, pauseSession, resumeSession, toggleMobilityDone } from '../core/workout.js'
import { parseYoutubeId } from '../core/youtube.js'
import { discardSession, loadSession, saveSession } from '../storage/sessions.js'
import { keepScreenAwake } from '../ui/feedback.js'
import VideoPlayer from '../ui/VideoPlayer.jsx'

/** Sesión de movilidad en curso: reloj, la rutina como guía (cada ejercicio se puede marcar) y botón de terminar. */
export default function MobilityRunner({ db, sessionId, exercises, onExit, onChanged }) {
  const [session, setSession] = useState(null)
  const [openId, setOpenId] = useState(null) // ejercicio de la rutina que está desplegado
  const [now, setNow] = useState(Date.now())
  const [finished, setFinished] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    loadSession(db, sessionId)
      .then((loaded) => {
        if (cancelled) return
        if (!loaded) setError('La sesión ya no existe.')
        else setSession(loaded)
      })
      .catch((e) => !cancelled && setError(`No se pudo abrir la sesión: ${e.message}`))
    return () => {
      cancelled = true
    }
  }, [db, sessionId])

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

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

  if (finished) {
    return (
      <>
        <h1>Movilidad guardada</h1>
        <section className="card">
          <p className="card-title">{session.name}</p>
          <p>
            <strong>{session.durationMin} min</strong> reales
          </p>
          {session.mobilityDone?.length > 0 && (
            <p>
              {session.mobilityDone.length} {session.mobilityDone.length === 1 ? 'ejercicio marcado' : 'ejercicios marcados'}
            </p>
          )}
          <p className="muted small">Queda en tu historial y en el calendario.</p>
        </section>
        <div className="actions">
          <button type="button" className="btn btn-primary" onClick={onExit}>
            Volver a Hoy
          </button>
        </div>
      </>
    )
  }

  const seconds = Math.floor(activeMillis(session, new Date(now)) / 1000)
  const minutes = Math.floor(seconds / 60)
  const paused = Boolean(session.pausedAt)
  const routine = mobilityRoutine(exercises)
  const done = new Set(session.mobilityDone ?? [])
  const doneCount = routine.filter((e) => done.has(e.id)).length

  async function toggleDone(id) {
    const next = toggleMobilityDone(session, id)
    setSession(next)
    // Al marcar uno, se despliega el siguiente que falte, para seguir la rutina sin buscar.
    if (!done.has(id)) {
      const from = routine.findIndex((e) => e.id === id)
      const pending = [...routine.slice(from + 1), ...routine.slice(0, from)].find((e) => !done.has(e.id))
      setOpenId(pending?.id ?? null)
    }
    try {
      await saveSession(db, next)
    } catch (e) {
      setError(`No se pudo guardar: ${e.message}`)
    }
  }

  async function togglePause() {
    // (la pausa se guarda enseguida: si cierras la app en pausa, sigue en pausa al volver)
    const next = paused ? resumeSession(session) : pauseSession(session)
    setSession(next)
    try {
      await saveSession(db, next) // la pausa queda guardada aunque se cierre la app
    } catch (e) {
      setError(`No se pudo guardar la pausa: ${e.message}`)
    }
  }

  async function finish() {
    try {
      const done = finishMobilitySession(session, { notes: session.notes, now: new Date() })
      await saveSession(db, done)
      setSession(done)
      setFinished(true)
      await onChanged()
    } catch (e) {
      setError(`No se pudo guardar: ${e.message}`)
    }
  }

  async function discard() {
    if (!window.confirm('¿Descartar esta sesión de movilidad? No se guardará. No se puede deshacer.')) return
    try {
      await discardSession(db, session.id)
      await onChanged()
      onExit()
    } catch (e) {
      setError(`No se pudo descartar: ${e.message}`)
    }
  }

  return (
    <>
      <div className="run-header">
        <button type="button" className="back" onClick={onExit}>
          ← Salir
        </button>
        <span className="muted small">{session.name}</span>
      </div>
      <h1>Movilidad</h1>
      <section className={`card mobility-clock${paused ? ' mobility-paused' : ''}`} aria-live="off">
        <span className="rest-clock" role="timer">
          {formatClock(seconds)}
        </span>
        <span className="muted small">{paused ? 'En pausa: el reloj está parado' : `${minutes} min de movilidad`}</span>
      </section>
      <div className="actions">
        <button type="button" className="btn btn-secondary big-check" onClick={togglePause}>
          {paused ? '▶ Continuar' : '⏸ Pausar'}
        </button>
      </div>
      <p className="muted small">La rutina es una guía: haz los que quieras. Cuando termines, pulsa «Terminar» y se guarda el tiempo real.</p>

      {routine.length > 0 && (
        <section className="card" aria-label="Rutina de movilidad">
          <h2>Rutina</h2>
          <p className="muted small">
            {doneCount} de {routine.length} hechos · unos {routineMinutes(routine)} min en total. Toca un nombre para ver cómo se hace.
          </p>
          <ol className="routine">
            {routine.map((exercise, i) => {
              const open = openId === exercise.id
              const checked = done.has(exercise.id)
              const videoId = parseYoutubeId(exercise.videoUrl)
              return (
                <li key={exercise.id} className={checked ? 'routine-done' : undefined}>
                  <div className="routine-row">
                    <button type="button" className="routine-name" aria-expanded={open} onClick={() => setOpenId(open ? null : exercise.id)}>
                      <span className="exercise-name">
                        {i + 1}. {exercise.name}
                      </span>
                      {exercise.dose && <span className="muted small">{exercise.dose}</span>}
                    </button>
                    <button
                      type="button"
                      className={`btn ${checked ? 'btn-primary' : 'btn-secondary'} routine-check`}
                      aria-pressed={checked}
                      aria-label={`Hecho: ${exercise.name}`}
                      onClick={() => toggleDone(exercise.id)}
                    >
                      ✓
                    </button>
                  </div>
                  {open && (
                    <div className="routine-detail">
                      {exercise.works && (
                        <p>
                          <strong>Trabaja:</strong> {exercise.works}
                        </p>
                      )}
                      {exercise.notes && <p>{exercise.notes}</p>}
                      {videoId && <VideoPlayer videoId={videoId} title={exercise.name} channel={exercise.videoChannel} />}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      )}

      <section className="card">
        <label className="field">
          <span className="field-label">Notas (opcional)</span>
          <textarea rows={3} value={session.notes} onChange={(e) => setSession({ ...session, notes: e.target.value })} onBlur={() => saveSession(db, session).catch(() => {})} />
        </label>
      </section>

      {error && <p className="message message-error">{error}</p>}
      <div className="actions">
        <button type="button" className="btn btn-primary big-check" onClick={finish}>
          Terminar
        </button>
      </div>
      <div className="actions">
        <button type="button" className="btn btn-secondary btn-danger" onClick={discard}>
          Descartar
        </button>
      </div>
    </>
  )
}
