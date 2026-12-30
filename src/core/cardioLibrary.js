// Bloque "Cardio" (David, 2026-12-30): rutinas que se siguen con un vídeo de YouTube. La app guarda, de cada vídeo, la
// lista de ejercicios con su minuto. Los vídeos los pasa David y la lista se saca viendo el vídeo (rótulos en pantalla y
// descripción; si no coinciden, manda lo que se ve). Para añadir un vídeo, otra entrada en CARDIO_VIDEOS.
// Solo datos y lógica, sin pantallas.

import { toIsoDate } from './dates.js'
import { SESSION_STATUS, SESSION_TYPES } from './model.js'

const item = (at, name, english = '') => ({ at, name, english })

export const CARDIO_VIDEOS = Object.freeze([
  {
    id: 'tiffxdan-hiit-40-20',
    videoId: '4nPKyvKmFi0',
    title: 'HIIT sin material',
    channel: 'TIFF x DAN',
    minutes: 36,
    summary: '40 s de ejercicio y 20 s de descanso. Solo esterilla. No trae calentamiento.',
    parts: [
      {
        title: 'Circuito',
        items: [
          item('0:24', 'Sentadilla con manos en la nuca y rodilla al codo', 'Prisoner squat + knee to elbow'),
          item('1:24', 'Zancadas hacia delante', 'Forward lunges'),
          item('2:24', 'Flexión y tocar el pie contrario con la mano', 'Push up + toe taps'),
          item('3:24', 'Plancha tocando los hombros', 'Shoulder taps'),
          item('4:24', 'Plancha sobre los codos llevando las rodillas hacia delante', 'Low plank climbers'),
          item('5:24', 'Zancada adelante y atrás, pierna derecha', 'Front to back lunge R'),
          item('6:24', 'Zancada adelante y atrás, pierna izquierda', 'Front to back lunge L'),
          item('7:24', 'Correr en el sitio con talones al glúteo', 'Butt kicks'),
          item('8:24', 'Saltos de tijera abriendo piernas y brazos', 'Power jacks'),
          item('9:24', 'Paso lateral y sentadilla con medio rebote', '1-1/2 side step squats'),
          item('10:24', 'Abdominales en bicicleta', 'Bicycle crunches'),
          item('11:24', 'Tumbado, patadas cortas alternas', 'Flutter kicks'),
          item('12:24', 'Sentado con apoyo de manos, recoger y estirar las piernas', 'Crunch kicks'),
          item('13:24', 'Plancha con brazos estirados, rodilla hacia el codo', 'High plank spider climbers'),
          item('14:24', '10 escaladores y 1 burpee, repetido durante 1 minuto', '10x mtn climber burpees'),
          item('15:44', 'Zancadas hacia atrás', 'Reverse lunges'),
          item('16:44', 'Correr en el sitio con rodillas arriba', 'High knees'),
          item('17:44', 'Paso atrás y subir la rodilla, pierna derecha', 'Step back knee drive R'),
          item('18:44', 'Paso atrás y subir la rodilla, pierna izquierda', 'Step back knee drive L'),
          item('19:44', 'Plancha: bajar de las manos a los codos y volver', 'Commandos'),
          item('20:44', 'Plancha abriendo y cerrando los pies a saltos', 'Plank jacks'),
          item('21:44', 'Plancha boca arriba, rodillas al pecho alternando', 'Reverse plank knee drives'),
          item('22:44', 'Sentadillas con salto, abriendo y cerrando los pies', 'Pop squats'),
          item('23:44', 'Caminar agachado con un pie adelantado', 'Staggered squat walk'),
          item('24:44', 'De pie, girar el tronco y subir la rodilla, lado derecho', 'Standing oblique twist R'),
          item('25:44', 'De pie, girar el tronco y subir la rodilla, lado izquierdo', 'Standing oblique twist L'),
          item('26:44', 'Sentadilla y giro al subir', 'Squat twist'),
          item('27:44', 'Flexiones', 'Standard push ups'),
          item('28:44', 'Aguantar sentado en el aire (él lo hace sin pared)', 'Wall sit'),
          item('29:44', '10 escaladores y 1 burpee, repetido durante 2 minutos', '10x mtn climber burpees'),
        ],
      },
      {
        title: 'Vuelta a la calma',
        items: [
          item('32:04', 'Tumbado, rodilla al pecho, una pierna'),
          item('32:24', 'Tumbado, rodilla cruzada al otro lado, la misma pierna'),
          item('32:44', 'Tumbado, rodilla al pecho, la otra pierna'),
          item('33:04', 'Tumbado, rodilla cruzada al otro lado, la otra pierna'),
          item('33:24', 'Sentado en mariposa, plantas de los pies juntas'),
          item('33:44', 'Zancada baja para estirar la cadera, un lado'),
          item('34:04', 'Zancada baja para estirar la cadera, el otro lado'),
          item('34:24', 'De pie con piernas abiertas, doblarse hacia delante'),
          item('34:44', 'Brazo cruzado delante del pecho (hombro)'),
          item('35:04', 'Brazos por encima de la cabeza (tríceps)'),
          item('35:44', 'Manos en la cintura, inclinar la cabeza a los lados (cuello)'),
        ],
      },
    ],
  },
])

export const findCardioVideo = (id) => CARDIO_VIDEOS.find((video) => video.id === id) ?? null

/** Cuántos ejercicios tiene un vídeo, sumando sus partes. */
export const cardioExerciseCount = (video) => video.parts.reduce((total, part) => total + part.items.length, 0)

/** La sesión que se guarda al marcar un vídeo como hecho: hoy y con la duración del vídeo (se puede corregir). */
export function doneCardioSession(video, { now = new Date(), id = `s-${now.getTime().toString(36)}-cardio` } = {}) {
  return {
    id,
    type: SESSION_TYPES.CARDIO,
    status: SESSION_STATUS.DONE,
    date: toIsoDate(now),
    name: `Cardio: ${video.title}`,
    cardioId: video.id,
    slotId: null,
    templateId: null,
    startedAt: null,
    endedAt: null,
    durationMin: video.minutes,
    tss: null,
    effort: null,
    notes: '',
  }
}
