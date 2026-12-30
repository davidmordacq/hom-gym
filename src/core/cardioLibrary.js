// Bloque "Cardio" (David, 2026-12-30): rutinas que se siguen con un vídeo de YouTube. La app guarda, de cada vídeo, la
// lista de ejercicios con su minuto. Los vídeos los pasa David y la lista se saca viendo el vídeo (rótulos en pantalla y
// descripción; si no coinciden, manda lo que se ve). Para añadir un vídeo, otra entrada en CARDIO_VIDEOS.
// Solo datos y lógica, sin pantallas.

import { toIsoDate } from './dates.js'
import { SESSION_STATUS, SESSION_TYPES } from './model.js'

const item = (at, name, english = '') => ({ at, name, english })

export const CARDIO_VIDEOS = Object.freeze([
  {
    id: 'tiffxdan-hiit-duro',
    videoId: 'SGzYi5Bn2Cg',
    title: 'HIIT duro',
    channel: 'TIFF x DAN',
    minutes: 35,
    summary: 'Cuerpo entero, sobre todo piernas y core; el más completo. 40 s de ejercicio y 20 s de descanso, con 4 ejercicios finales sin descanso. Solo esterilla. No trae calentamiento.',
    parts: [
      {
        title: 'Circuito',
        items: [
          item('0:18', 'Correr en el sitio con talones al glúteo', 'Butt kicks'),
          item('1:18', 'Zancada atrás y subir la rodilla, pierna derecha', 'Reverse lunge + knee drive R'),
          item('2:18', 'Zancada atrás y subir la rodilla, pierna izquierda', 'Reverse lunge + knee drive L'),
          item('3:18', 'Saltitos con los pies en plancha', 'Plank hops'),
          item('4:18', 'Sentadilla y patada al frente', 'Squat + front kick'),
          item('5:18', 'Flexiones llevando la rodilla hacia el codo', 'Spiderman push ups'),
          item('6:18', 'Sentadillas con salto', 'Jump squats'),
          item('7:18', 'Plancha lateral bajando y subiendo la cadera, lado derecho', 'Side plank hip dips R'),
          item('8:18', 'Plancha lateral bajando y subiendo la cadera, lado izquierdo', 'Side plank hip dips L'),
          item('9:18', 'Abdominales en bicicleta', 'Bicycle crunches'),
          item('10:18', 'Correr en el sitio con rodillas arriba', 'High knees'),
          item('11:18', 'Sentadillas abriendo y cerrando los pies a saltos', 'In + out squats'),
          item('12:18', 'Zancada lateral alternando', 'Alternating side lunges'),
          item('13:18', 'Medio burpee', '1/2 burpees'),
          item('14:18', 'Puente de glúteo a una pierna, derecha', 'Single leg glute bridge R'),
          item('15:18', 'Puente de glúteo a una pierna, izquierda', 'Single leg glute bridge L'),
          item('16:18', 'Escaladores con pausa', 'Mtn climber pauses'),
          item('17:18', 'Plancha abriendo y cerrando los pies a saltos', 'Plank jacks'),
          item('18:18', 'Abdominales con gesto de correr', 'Sprinter sit ups'),
          item('19:18', 'Caminar con las manos hasta plancha y hacer una flexión', 'Inchworm push ups'),
          item('20:18', 'Plancha tocando los hombros', 'Shoulder taps'),
          item('21:18', 'Pasos laterales en sentadilla', 'Lateral squat walk'),
          item('22:18', 'Sentadilla con medio rebote y zancadas saltando', '1-1/2 squat + switch lunge'),
          item('23:18', 'Tumbado, estirar una pierna y encogerse', 'Single leg extend to crunch'),
          item('24:18', 'Tumbado, cambiar de pierna arriba y abajo', 'Leg switches'),
          item('25:18', 'Flexiones separando las manos del suelo abajo', 'Hand release push ups'),
          item('26:18', 'Saltitos de puntillas', 'Calf hops'),
          item('27:18', 'Saltos de patinador de lado a lado', 'Skaters'),
        ],
      },
      {
        title: 'Final sin descanso',
        items: [
          item('28:20', 'Escaladores cruzando la rodilla al otro lado', 'Cross mtn climbers'),
          item('28:50', 'Sentadilla con rebotes abajo', 'Squat pulses'),
          item('29:20', 'Flexiones con las manos juntas', 'Diamond push ups'),
          item('29:50', 'Burpees bajando el pecho al suelo', 'Burpees'),
        ],
      },
      {
        title: 'Vuelta a la calma',
        items: [
          item('30:40', 'Tumbado, rodilla al pecho, una pierna'),
          item('31:00', 'Tumbado, rodilla cruzada al otro lado, la misma pierna'),
          item('31:20', 'Tumbado, rodilla al pecho, la otra pierna'),
          item('31:40', 'Tumbado, rodilla cruzada al otro lado, la otra pierna'),
          item('32:00', 'Tumbado y estirado, brazos por encima de la cabeza'),
          item('32:20', 'Sentado en mariposa, plantas de los pies juntas'),
          item('32:40', 'Zancada baja para estirar la cadera, un lado'),
          item('33:00', 'Zancada baja para estirar la cadera, el otro lado'),
          item('33:20', 'De pie con las piernas abiertas, doblarse hacia delante'),
          item('33:40', 'De rodillas, un brazo cruzado delante del pecho'),
          item('34:00', 'De rodillas, el otro brazo cruzado delante del pecho'),
          item('34:20', 'De pie, inclinado, abrir y cerrar los brazos'),
        ],
      },
    ],
  },
  {
    id: 'girvan-cardio-continuo',
    videoId: 'kZDvg92tTMc',
    title: 'Cardio continuo',
    channel: 'Caroline Girvan',
    minutes: 34,
    summary: 'Sobre todo piernas, con muchos saltos (ella los hace suaves). 45 s por ejercicio, sin descansos. Solo esterilla. No trae calentamiento.',
    parts: [
      {
        title: 'Circuito',
        items: [
          item('1:00', 'Saltos de tijera', 'Jumping jacks'),
          item('1:45', 'Caminar con las manos y plancha lateral', 'Walk out to side planks'),
          item('2:30', 'Sentadilla con salto tocando el suelo con una mano', 'Alt hand to floor squat jumps'),
          item('3:15', 'Llevar los talones atrás, alternando', 'Heel taps'),
          item('4:00', 'Salto subiendo una rodilla', 'Single knee drive jump'),
          item('4:45', 'Salto subiendo la otra rodilla', 'Single knee drive jump (switch)'),
          item('5:30', 'Zancadas hacia atrás alternando', 'Alt rear step lunges'),
          item('6:15', 'De cuatro apoyos a flexión', 'Crouch to push up'),
          item('7:00', 'Plancha separando un pie y otro', 'Plank to alt foot tap'),
          item('7:45', 'Sentadillas', 'Squats'),
          item('8:30', 'Puñetazos girando el tronco', 'Rotate punch'),
          item('9:15', 'Zancada lateral alternando', 'Alt lateral lunge'),
          item('10:00', 'Zancada en tres direcciones', '3 point lunge'),
          item('10:45', 'Zancada en tres direcciones, la otra pierna', '3 point lunge (switch)'),
          item('11:30', 'Zancadas saltando y cambiando de pierna', 'Alt lunge jumps'),
          item('12:15', 'Flexiones en «escalera»', 'Push up to ladder'),
          item('13:00', 'Bajar a plancha de golpe y levantarse', 'Sprawl'),
          item('13:45', 'Sentadillas con salto suave', 'Soft squat jumps'),
          item('14:30', 'Zancada cruzada por detrás y por delante', 'Curtsey to x over curtsey'),
          item('15:15', 'Zancada cruzada por detrás y por delante, la otra pierna', 'Curtsey to x over curtsey (switch)'),
          item('16:00', 'Zancada, tocar el suelo y saltar subiendo la rodilla', 'Lunge hand tap to knee jump'),
          item('16:45', 'Zancada, tocar el suelo y saltar, segunda tanda', 'Lunge hand tap to knee jump'),
          item('17:30', 'Saltar a la comba sin cuerda', 'Skipping'),
          item('18:15', 'Burpees levantando las manos del suelo abajo', 'Hands off burpees'),
          item('19:00', 'Sentadilla y subir una pierna al frente, alternando', 'Squat to alt front leg raise'),
          item('19:45', 'Saltito y caer en sentadilla', 'Drop squat'),
          item('20:30', 'Boca arriba apoyado en las manos, tocar el pie contrario', 'Reverse alt foot reach'),
          item('21:15', 'Pasar una pierna por debajo del cuerpo, a un lado y a otro', 'Kick throughs'),
          item('22:00', 'Sentadilla abierta y subir de puntillas', 'Sumo squat to toes'),
          item('22:45', 'Subir la pierna y dar una palmada por debajo', 'Alt marches (clap under)'),
          item('23:30', 'En plancha, recoger las rodillas y hacer una flexión', 'Plank tuck to push up'),
          item('24:15', 'Plancha abriendo y cerrando los pies a saltos', 'Plank jack'),
          item('25:00', 'Gesto de esquiador y ponerse de puntillas', 'Skier to toes'),
          item('25:45', 'Zancadas girando de un lado a otro', 'Lunge pivots'),
          item('26:30', 'Escaladores parando en cada paso', 'Dead stop mountain climbers'),
          item('27:15', 'De postura hueca a recogerse sentado', 'Hollow to V sit tuck'),
          item('28:00', 'Abdominales en bicicleta', 'Bicycles'),
          item('28:45', 'Bicicleta con las piernas estiradas', 'Straight leg bicycles'),
          item('29:30', 'Llevar las rodillas al pecho tumbado', 'Reverse crunch'),
          item('30:15', 'Correr en el sitio con rodillas arriba', 'High knees skip'),
        ],
      },
      {
        title: 'Vuelta a la calma',
        items: [
          item('31:20', 'Tumbado, rodilla al pecho'),
          item('31:46', 'Tumbado, las dos rodillas al pecho'),
          item('31:56', 'Tumbado boca abajo, brazos estirados delante'),
          item('32:26', 'Boca abajo, levantar el pecho apoyando las manos (cobra)'),
          item('32:40', 'Sentado sobre los talones, brazos delante (postura del niño)'),
          item('32:56', 'Perro boca abajo'),
          item('33:26', 'De pie, doblarse hacia delante'),
        ],
      },
    ],
  },
  {
    id: 'heria-top10',
    videoId: 'Xzg9SONKMD4',
    title: 'Top 10 calorías',
    channel: 'Chris Heria',
    minutes: 14,
    summary: 'El corto: piernas y muchos saltos. 45 s de ejercicio y 15 s de descanso. Sin material. No trae calentamiento ni estiramientos.',
    parts: [
      {
        title: 'Circuito',
        items: [
          item('2:26', 'Burpees (él enseña varios niveles)'),
          item('3:29', 'Sentadillas con salto'),
          item('4:35', 'Zancadas saltando y cambiando de pierna'),
          item('5:38', 'Escaladores llevando la rodilla al codo contrario'),
          item('6:42', 'Flexiones'),
          item('7:43', 'Correr en el sitio tocando las rodillas'),
          item('8:40', 'En plancha, saltos con los pies: adentro, afuera, abrir y cerrar'),
          item('9:41', 'Sentadilla con salto tocando el suelo'),
          item('10:40', 'Saltos en sentadilla de lado a lado'),
          item('11:40', 'Saltos de tijera'),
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
