import { useState } from 'react'
import { CARDIO_VIDEOS, cardioExerciseCount, doneCardioSession } from '../core/cardioLibrary.js'
import { youtubeWatchUrl } from '../core/youtube.js'
import { saveSession } from '../storage/sessions.js'
import CardioExercises from '../ui/CardioExercises.jsx'

/** Los vídeos de cardio: se abre el vídeo en YouTube, se sigue y al volver se marca como hecho. */
export default function Cardio({ db, onBack, onChanged }) {
  const [open, setOpen] = useState(null) // id del vídeo con la lista desplegada
  const [saved, setSaved] = useState(() => new Set()) // vídeos ya marcados en esta visita
  const [error, setError] = useState(null)

  async function markDone(video) {
    setError(null)
    setSaved((previous) => new Set(previous).add(video.id))
    try {
      await saveSession(db, doneCardioSession(video))
      await onChanged()
    } catch (e) {
      setSaved((previous) => new Set([...previous].filter((id) => id !== video.id)))
      setError(`No se pudo guardar: ${e.message}`)
    }
  }

  return (
    <>
      <button type="button" className="back" onClick={onBack}>
        ← Hoy
      </button>
      <h1>Cardio</h1>
      <p className="muted small">Abre el vídeo, sigue la rutina y, al volver, márcala como hecha.</p>
      {error && <p className="message message-error">{error}</p>}

      {CARDIO_VIDEOS.map((video) => (
        <section className="card" key={video.id}>
          <a className="cardio-video" href={youtubeWatchUrl(video.videoId)} target="_blank" rel="noreferrer">
            <img src={`https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`} alt="" />
          </a>
          <p className="card-title">{video.title}</p>
          <p className="muted small">
            {video.channel} · {video.minutes} min
          </p>
          <p className="muted small">{video.summary}</p>
          <div className="stack">
            <a className="btn btn-primary" href={youtubeWatchUrl(video.videoId)} target="_blank" rel="noreferrer">
              ▶ Ver vídeo en YouTube
            </a>
            <button type="button" className="btn btn-secondary" disabled={saved.has(video.id)} onClick={() => markDone(video)}>
              {saved.has(video.id) ? 'Guardado ✓' : 'Marcar como hecho'}
            </button>
            {saved.has(video.id) && <p className="muted small">Puedes corregir el día o los minutos, o borrarlo, en Historial.</p>}
            <button
              type="button"
              className="btn btn-secondary"
              aria-expanded={open === video.id}
              onClick={() => setOpen(open === video.id ? null : video.id)}
            >
              {open === video.id ? 'Ocultar ejercicios' : `Ver los ${cardioExerciseCount(video)} ejercicios`}
            </button>
          </div>
          {open === video.id && <CardioExercises video={video} />}
        </section>
      ))}
    </>
  )
}
