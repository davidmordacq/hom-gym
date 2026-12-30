/** Lista de ejercicios de un vídeo de cardio, con el minuto en el que empieza cada uno. */
export default function CardioExercises({ video }) {
  return video.parts.map((part) => (
    <div key={part.title}>
      <h3 className="cardio-part">{part.title}</h3>
      <ul className="summary-list">
        {part.items.map((exercise) => (
          <li key={exercise.at}>
            <span className="cardio-item">
              <span className="muted small cardio-at">{exercise.at}</span>
              <span>
                {exercise.name}
                {exercise.english && <span className="muted small cardio-english">{exercise.english}</span>}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  ))
}
