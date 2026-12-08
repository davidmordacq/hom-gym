// Rutina de movilidad de partida: todo el cuerpo en una sesión (unos 27 min), con más peso en tren inferior y core.
// El orden (`order`) agrupa las posturas para no estar levantándose y tumbándose: de pie, a cuatro apoyos, tumbado de
// lado, de rodillas, sentado, de pie y, para terminar, tumbado.
// Los vídeos son de personas reales; se comprobó que existen y se pueden incrustar (título, canal y miniatura).
//
// No son ejercicios de fuerza: no llevan grupos musculares ni series, sino `works` (qué trabaja), `dose` (cuánto) y
// `minutes` (tiempo aproximado).

import { RESISTANCE_TYPES } from './model.js'
import { youtubeWatchUrl } from './youtube.js'

const mobility = (order, { id, name, works, dose, minutes, video, channel, notes }) => ({
  id,
  name,
  category: 'mobility',
  order,
  works,
  dose,
  minutes,
  muscleGroups: [],
  resistanceType: RESISTANCE_TYPES.RESISTED,
  scaleId: null,
  videoUrl: youtubeWatchUrl(video),
  videoChannel: channel,
  notes,
})

export const MOBILITY_EXERCISES = [
  mobility(1, {
    id: 'mob-neck',
    name: 'Movilidad de cuello',
    works: 'Cuello (cervicales).',
    dose: '5 veces en cada dirección',
    minutes: 1,
    video: 'UrRPuBnXuBY',
    channel: 'espaldaycuello.com',
    notes:
      'De pie o sentado, con los hombros relajados. Gira la cabeza despacio a un lado y a otro; luego mira arriba y abajo; ' +
      'y acerca una oreja a cada hombro. Siempre lento y sin rebotes, solo hasta donde no moleste. Si notas mareo u hormigueo en los brazos, para.',
  }),
  mobility(2, {
    id: 'mob-shoulder-pass',
    name: 'Pases de hombro con banda',
    works: 'Hombros y pecho.',
    dose: '2 series de 8 pases lentos',
    minutes: 1.5,
    video: 'aXR9dM8TZvc',
    channel: 'Instituto de Entrenamiento Personal',
    notes:
      'De pie, coge la banda (o una toalla) con las manos muy separadas, delante de las caderas. Con los codos estirados, ' +
      'súbela por encima de la cabeza y llévala detrás de la espalda; vuelve por el mismo camino. No arquees las lumbares. ' +
      'Si te molesta el hombro o tienes que doblar los codos, separa más las manos.',
  }),
  mobility(3, {
    id: 'mob-wrists',
    name: 'Movilidad de muñecas',
    works: 'Muñecas y antebrazos (útil para flexiones y para el manillar).',
    dose: '1 min: círculos y apoyos suaves',
    minutes: 1,
    video: 'AfMr8hRqJLw',
    channel: 'Pablo Sánchez Caballero',
    notes:
      'Haz círculos con las muñecas en los dos sentidos. Después, a cuatro apoyos, pon las palmas en el suelo con los dedos ' +
      'hacia delante y balancea el cuerpo adelante y atrás; repite con los dedos hacia las rodillas, con muy poco peso.',
  }),
  mobility(4, {
    id: 'mob-cat-camel',
    name: 'Gato-camello',
    works: 'Toda la columna y control del core.',
    dose: '10 repeticiones lentas',
    minutes: 1.5,
    video: 'EeGZCFmRGQQ',
    channel: 'Estudio Training',
    notes:
      'A cuatro apoyos, manos bajo los hombros y rodillas bajo las caderas. Al soltar el aire redondea la espalda mirando al ombligo; ' +
      'al coger aire, hunde la espalda y mira al frente. Mueve la columna poco a poco, sin forzar los extremos.',
  }),
  mobility(5, {
    id: 'mob-hip-circles',
    name: 'Círculos de cadera a cuatro apoyos',
    works: 'Cadera (rotación en todo su recorrido), glúteos y core, que sujeta el tronco.',
    dose: '5 círculos en cada sentido, por pierna',
    minutes: 2,
    video: '3ooMOfKw3-w',
    channel: 'Instituto de Entrenamiento Personal',
    notes:
      'A cuatro apoyos, aprieta un poco el abdomen. Levanta una rodilla doblada y dibuja con ella el círculo más grande que puedas, ' +
      'muy despacio. El tronco y la cadera de apoyo no se mueven: si se balancean, haz el círculo más pequeño.',
  }),
  mobility(6, {
    id: 'mob-adductor-rock',
    name: 'Balanceo de aductores',
    works: 'Aductores (cara interna del muslo) y cadera.',
    dose: '8 repeticiones por lado',
    minutes: 1.5,
    video: 'AvvRaNQbblU',
    channel: 'met app',
    notes:
      'A cuatro apoyos, estira una pierna hacia el lado con toda la planta del pie en el suelo. Lleva las caderas hacia atrás, ' +
      'hacia el talón de abajo, con la espalda recta, y vuelve. Debes notar tensión suave por dentro del muslo estirado.',
  }),
  mobility(7, {
    id: 'mob-open-book',
    name: 'Libro abierto',
    works: 'Parte media de la espalda (columna torácica) y pecho. Compensa la postura de la bici.',
    dose: '8 repeticiones por lado',
    minutes: 2,
    video: 'VeE1jh0QT4E',
    channel: 'Instituto de Entrenamiento Personal',
    notes:
      'Tumbado de lado con las rodillas dobladas a 90° y los brazos estirados delante, palma contra palma. Abre el brazo de arriba ' +
      'hacia el otro lado, siguiéndolo con la mirada, sin despegar las rodillas del suelo. Suelta el aire al abrir y vuelve despacio.',
  }),
  mobility(8, {
    id: 'mob-hip-flexor',
    name: 'Flexor de cadera de rodillas',
    works: 'Flexores de la cadera (psoas) y cuádriceps, que se acortan al pedalear y al estar sentado.',
    dose: '2 veces 30 s por lado',
    minutes: 2,
    video: 'PyAGiPG53qM',
    channel: 'Fitness Consciente',
    notes:
      'Una rodilla en el suelo (pon algo blando debajo) y el otro pie delante. Aprieta el glúteo de la pierna de atrás y mete un poco ' +
      'la pelvis, como escondiendo la cola; solo entonces avanza unos centímetros. Se nota delante de la cadera de atrás, no en las lumbares.',
  }),
  mobility(9, {
    id: 'mob-hamstring',
    name: 'Isquiotibiales en movimiento',
    works: 'Isquiotibiales (parte de atrás del muslo).',
    dose: '8 balanceos por lado',
    minutes: 2,
    video: '6Lh1H8i5OKg',
    channel: 'Athletic Authority',
    notes:
      'Desde la posición de rodillas, lleva las caderas hacia atrás mientras estiras la pierna de delante, apoyada en el talón y con la ' +
      'punta del pie hacia arriba. Inclina el tronco con la espalda recta y vuelve adelante. Sin rebotes ni dolor detrás de la rodilla.',
  }),
  mobility(10, {
    id: 'mob-ankle-wall',
    name: 'Tobillo: rodilla a la pared',
    works: 'Tobillo (flexión) y gemelos. Ayuda a bajar mejor en las sentadillas.',
    dose: '10 repeticiones por lado',
    minutes: 2,
    video: 'fckbV4n6tM8',
    channel: 'Sweat4Success',
    notes:
      'Frente a una pared, con un pie a unos 5-10 cm. Lleva la rodilla hacia la pared sin levantar el talón, en la dirección de los ' +
      'dedos (que no se meta hacia dentro), y vuelve. Si tocas fácil, aleja un poco el pie. Compara los dos lados.',
  }),
  mobility(11, {
    id: 'mob-greatest-stretch',
    name: 'El mejor estiramiento del mundo',
    works: 'Todo a la vez: cadera, isquiotibiales, aductores, columna torácica y core.',
    dose: '4 repeticiones por lado',
    minutes: 2.5,
    video: 'ElbQE69lMXE',
    channel: 'Raquel Gcía Tarrazo Fisioterapia',
    notes:
      'Da una zancada larga y apoya las dos manos por dentro del pie de delante. Baja el codo de ese lado hacia el suelo; después gira ' +
      'el tronco y sube ese brazo hacia el techo, mirando la mano. Apoya de nuevo, repite y cambia de pierna. Puedes dejar la rodilla de atrás en el suelo.',
  }),
  mobility(12, {
    id: 'mob-90-90',
    name: 'Cadera 90/90',
    works: 'Rotación interna y externa de las dos caderas, y glúteos.',
    dose: '8 cambios de lado',
    minutes: 2,
    video: 'HAOY5pyJ-Xg',
    channel: 'Estudio Training',
    notes:
      'Sentado en el suelo, con una pierna doblada a 90° delante y la otra a 90° hacia el lado. Pasa las dos rodillas al otro lado, ' +
      'despacio, con el pecho alto. Al principio apoya las manos detrás. No fuerces la rodilla: si molesta, abre menos el ángulo.',
  }),
  mobility(13, {
    id: 'mob-cossack',
    name: 'Sentadilla cosaca',
    works: 'Aductores, cadera, tobillo y cuádriceps, de lado a lado.',
    dose: '6 repeticiones por lado',
    minutes: 2,
    video: 'EtdFWpaMbvQ',
    channel: 'Sergio Tejeda',
    notes:
      'De pie con las piernas muy abiertas. Baja hacia un lado doblando esa rodilla, mientras la otra pierna queda estirada y puede ' +
      'apoyar solo el talón. La rodilla doblada sigue la dirección de los dedos. Agárrate a algo estable y baja solo hasta donde controles.',
  }),
  mobility(14, {
    id: 'mob-deep-squat',
    name: 'Sentadilla profunda mantenida',
    works: 'Tobillos, caderas, aductores y espalda baja.',
    dose: '2 veces 30-40 s',
    minutes: 1.5,
    video: 'jIyBCfCyVZU',
    channel: 'Kranos Calistenia',
    notes:
      'Pies algo más abiertos que las caderas, puntas un poco hacia fuera. Baja todo lo que puedas con los talones apoyados y empuja ' +
      'las rodillas hacia fuera con los codos. Respira tranquilo. Sujétate al marco de una puerta si te caes hacia atrás.',
  }),
  mobility(15, {
    id: 'mob-lumbar-rotation',
    name: 'Rotación lumbar tumbado',
    works: 'Zona lumbar, cadera y oblicuos (core).',
    dose: '10 repeticiones a cada lado',
    minutes: 1.5,
    video: 'Uim-H4lkUKQ',
    channel: 'Ramona Gorraiz',
    notes:
      'Boca arriba, brazos en cruz, rodillas dobladas y pies en el suelo. Deja caer las rodillas juntas a un lado, despacio y sin ' +
      'despegar los hombros, y vuelve usando el abdomen. Solo hasta donde esté cómodo.',
  }),
  mobility(16, {
    id: 'mob-child-pose',
    name: 'Postura del niño',
    works: 'Espalda, hombros y caderas. Para terminar y respirar.',
    dose: '1 min respirando',
    minutes: 1,
    video: 'wzQqaCiYCqs',
    channel: 'SIKANA Español',
    notes:
      'De rodillas, siéntate sobre los talones y apoya el pecho en los muslos, con los brazos estirados delante y la frente en el suelo. ' +
      'Respira lento. Si las rodillas molestan, sepáralas o pon un cojín entre los talones y los glúteos.',
  }),
]
