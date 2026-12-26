import type { Equipment, Exercise, LogType, Muscle } from './types';

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Pecho',
  back: 'Espalda',
  shoulders: 'Hombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebrazo',
  quads: 'Cuádriceps',
  hamstrings: 'Isquios',
  glutes: 'Glúteos',
  calves: 'Gemelos',
  core: 'Core',
  fullBody: 'Cuerpo completo',
  cardio: 'Cardio',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barra',
  dumbbell: 'Mancuerna',
  machine: 'Máquina',
  cable: 'Polea',
  kettlebell: 'Kettlebell',
  bodyweight: 'Peso corporal',
  cardio: 'Cardio',
  other: 'Otro',
};

export const LOG_TYPE_LABELS: Record<LogType, string> = {
  weightReps: 'Peso × reps',
  reps: 'Solo reps',
  time: 'Tiempo',
  distanceTime: 'Distancia + tiempo',
};

export const MUSCLES = Object.keys(MUSCLE_LABELS) as Muscle[];
export const EQUIPMENTS = Object.keys(EQUIPMENT_LABELS) as Equipment[];
export const LOG_TYPES = Object.keys(LOG_TYPE_LABELS) as LogType[];

type Row = [id: string, name: string, muscle: Muscle, equipment: Equipment, logType?: LogType];

/** Shipped with the app; ids are stable forever (workouts and routines point to them). */
const ROWS: Row[] = [
  // Pecho
  ['press-banca', 'Press banca', 'chest', 'barbell'],
  ['press-banca-inclinado', 'Press banca inclinado', 'chest', 'barbell'],
  ['press-banca-declinado', 'Press banca declinado', 'chest', 'barbell'],
  ['press-mancuernas', 'Press con mancuernas', 'chest', 'dumbbell'],
  ['press-inclinado-mancuernas', 'Press inclinado con mancuernas', 'chest', 'dumbbell'],
  ['aperturas-mancuernas', 'Aperturas con mancuernas', 'chest', 'dumbbell'],
  ['aperturas-polea', 'Cruce de poleas', 'chest', 'cable'],
  ['press-pecho-maquina', 'Press de pecho en máquina', 'chest', 'machine'],
  ['contractor-pecho', 'Contractor de pecho (pec deck)', 'chest', 'machine'],
  ['flexiones', 'Flexiones', 'chest', 'bodyweight', 'reps'],
  ['fondos-pecho', 'Fondos en paralelas', 'chest', 'bodyweight', 'reps'],
  ['pullover-mancuerna', 'Pullover con mancuerna', 'chest', 'dumbbell'],
  // Espalda
  ['dominadas', 'Dominadas', 'back', 'bodyweight', 'reps'],
  ['dominadas-lastradas', 'Dominadas lastradas', 'back', 'bodyweight'],
  ['dominadas-supinas', 'Dominadas supinas', 'back', 'bodyweight', 'reps'],
  ['jalon-pecho', 'Jalón al pecho', 'back', 'cable'],
  ['jalon-agarre-estrecho', 'Jalón con agarre estrecho', 'back', 'cable'],
  ['remo-barra', 'Remo con barra', 'back', 'barbell'],
  ['remo-mancuerna', 'Remo con mancuerna', 'back', 'dumbbell'],
  ['remo-polea-baja', 'Remo en polea baja', 'back', 'cable'],
  ['remo-maquina', 'Remo en máquina', 'back', 'machine'],
  ['remo-t', 'Remo en T', 'back', 'barbell'],
  ['peso-muerto', 'Peso muerto', 'back', 'barbell'],
  ['pullover-polea', 'Pullover en polea', 'back', 'cable'],
  ['hiperextensiones', 'Hiperextensiones', 'back', 'bodyweight', 'reps'],
  ['remo-invertido', 'Remo invertido', 'back', 'bodyweight', 'reps'],
  ['encogimientos-mancuernas', 'Encogimientos con mancuernas', 'back', 'dumbbell'],
  // Hombros
  ['press-militar', 'Press militar', 'shoulders', 'barbell'],
  ['press-hombro-mancuernas', 'Press de hombro con mancuernas', 'shoulders', 'dumbbell'],
  ['press-arnold', 'Press Arnold', 'shoulders', 'dumbbell'],
  ['press-hombro-maquina', 'Press de hombro en máquina', 'shoulders', 'machine'],
  ['elevaciones-laterales', 'Elevaciones laterales', 'shoulders', 'dumbbell'],
  ['elevaciones-laterales-polea', 'Elevaciones laterales en polea', 'shoulders', 'cable'],
  ['elevaciones-frontales', 'Elevaciones frontales', 'shoulders', 'dumbbell'],
  ['pajaros', 'Pájaros (deltoides posterior)', 'shoulders', 'dumbbell'],
  ['face-pull', 'Face pull', 'shoulders', 'cable'],
  ['remo-al-menton', 'Remo al mentón', 'shoulders', 'barbell'],
  ['contractor-inverso', 'Contractor inverso', 'shoulders', 'machine'],
  // Bíceps
  ['curl-barra', 'Curl con barra', 'biceps', 'barbell'],
  ['curl-barra-z', 'Curl con barra Z', 'biceps', 'barbell'],
  ['curl-mancuernas', 'Curl con mancuernas', 'biceps', 'dumbbell'],
  ['curl-martillo', 'Curl martillo', 'biceps', 'dumbbell'],
  ['curl-inclinado', 'Curl inclinado con mancuernas', 'biceps', 'dumbbell'],
  ['curl-concentrado', 'Curl concentrado', 'biceps', 'dumbbell'],
  ['curl-predicador', 'Curl predicador', 'biceps', 'machine'],
  ['curl-polea', 'Curl en polea', 'biceps', 'cable'],
  // Tríceps
  ['press-frances', 'Press francés', 'triceps', 'barbell'],
  ['extension-triceps-polea', 'Extensión de tríceps en polea', 'triceps', 'cable'],
  ['extension-triceps-cuerda', 'Extensión de tríceps con cuerda', 'triceps', 'cable'],
  ['extension-triceps-mancuerna', 'Extensión de tríceps sobre la cabeza', 'triceps', 'dumbbell'],
  ['patada-triceps', 'Patada de tríceps', 'triceps', 'dumbbell'],
  ['press-banca-cerrado', 'Press banca agarre cerrado', 'triceps', 'barbell'],
  ['fondos-banco', 'Fondos en banco', 'triceps', 'bodyweight', 'reps'],
  ['fondos-maquina', 'Fondos en máquina', 'triceps', 'machine'],
  // Antebrazo
  ['curl-muneca', 'Curl de muñeca', 'forearms', 'dumbbell'],
  ['curl-muneca-inverso', 'Curl de muñeca inverso', 'forearms', 'dumbbell'],
  ['paseo-granjero', 'Paseo del granjero', 'forearms', 'dumbbell', 'time'],
  // Cuádriceps
  ['sentadilla', 'Sentadilla', 'quads', 'barbell'],
  ['sentadilla-frontal', 'Sentadilla frontal', 'quads', 'barbell'],
  ['sentadilla-goblet', 'Sentadilla goblet', 'quads', 'dumbbell'],
  ['sentadilla-bulgara', 'Sentadilla búlgara', 'quads', 'dumbbell'],
  ['sentadilla-hack', 'Sentadilla hack', 'quads', 'machine'],
  ['sentadilla-smith', 'Sentadilla en multipower', 'quads', 'machine'],
  ['prensa', 'Prensa de piernas', 'quads', 'machine'],
  ['extension-cuadriceps', 'Extensión de cuádriceps', 'quads', 'machine'],
  ['zancadas', 'Zancadas', 'quads', 'dumbbell'],
  ['zancadas-barra', 'Zancadas con barra', 'quads', 'barbell'],
  ['subida-cajon', 'Subida al cajón', 'quads', 'dumbbell'],
  ['sentadilla-peso-corporal', 'Sentadilla sin peso', 'quads', 'bodyweight', 'reps'],
  // Isquios
  ['peso-muerto-rumano', 'Peso muerto rumano', 'hamstrings', 'barbell'],
  ['peso-muerto-rumano-mancuernas', 'Peso muerto rumano con mancuernas', 'hamstrings', 'dumbbell'],
  ['peso-muerto-piernas-rigidas', 'Peso muerto piernas rígidas', 'hamstrings', 'barbell'],
  ['curl-femoral-tumbado', 'Curl femoral tumbado', 'hamstrings', 'machine'],
  ['curl-femoral-sentado', 'Curl femoral sentado', 'hamstrings', 'machine'],
  ['buenos-dias', 'Buenos días', 'hamstrings', 'barbell'],
  // Glúteos
  ['hip-thrust', 'Hip thrust', 'glutes', 'barbell'],
  ['puente-gluteo', 'Puente de glúteo', 'glutes', 'bodyweight', 'reps'],
  ['patada-gluteo-polea', 'Patada de glúteo en polea', 'glutes', 'cable'],
  ['abductores-maquina', 'Abductores en máquina', 'glutes', 'machine'],
  ['aductores-maquina', 'Aductores en máquina', 'glutes', 'machine'],
  ['peso-muerto-sumo', 'Peso muerto sumo', 'glutes', 'barbell'],
  // Gemelos
  ['gemelos-de-pie', 'Elevación de talones de pie', 'calves', 'machine'],
  ['gemelos-sentado', 'Elevación de talones sentado', 'calves', 'machine'],
  ['gemelos-prensa', 'Gemelos en prensa', 'calves', 'machine'],
  // Core
  ['plancha', 'Plancha', 'core', 'bodyweight', 'time'],
  ['plancha-lateral', 'Plancha lateral', 'core', 'bodyweight', 'time'],
  ['crunch', 'Crunch abdominal', 'core', 'bodyweight', 'reps'],
  ['crunch-polea', 'Crunch en polea', 'core', 'cable'],
  ['elevacion-piernas-colgado', 'Elevación de piernas colgado', 'core', 'bodyweight', 'reps'],
  ['elevacion-piernas-suelo', 'Elevación de piernas en el suelo', 'core', 'bodyweight', 'reps'],
  ['rueda-abdominal', 'Rueda abdominal', 'core', 'other', 'reps'],
  ['russian-twist', 'Giros rusos', 'core', 'bodyweight', 'reps'],
  ['pallof-press', 'Press Pallof', 'core', 'cable'],
  ['dead-bug', 'Dead bug', 'core', 'bodyweight', 'reps'],
  ['mountain-climbers', 'Escaladores', 'core', 'bodyweight', 'time'],
  // Cuerpo completo
  ['burpees', 'Burpees', 'fullBody', 'bodyweight', 'reps'],
  ['swing-kettlebell', 'Swing con kettlebell', 'fullBody', 'kettlebell'],
  ['cargada', 'Cargada de potencia', 'fullBody', 'barbell'],
  ['thruster', 'Thruster', 'fullBody', 'barbell'],
  ['saltos-comba', 'Saltar a la comba', 'fullBody', 'other', 'time'],
  // Cardio
  ['correr', 'Correr', 'cardio', 'cardio', 'distanceTime'],
  ['cinta', 'Cinta de correr', 'cardio', 'cardio', 'distanceTime'],
  ['bici-estatica', 'Bici estática', 'cardio', 'cardio', 'distanceTime'],
  ['bicicleta', 'Bicicleta', 'cardio', 'cardio', 'distanceTime'],
  ['eliptica', 'Elíptica', 'cardio', 'cardio', 'distanceTime'],
  ['remo-ergometro', 'Remo (ergómetro)', 'cardio', 'cardio', 'distanceTime'],
  ['caminar', 'Caminar', 'cardio', 'cardio', 'distanceTime'],
  ['nadar', 'Nadar', 'cardio', 'cardio', 'distanceTime'],
  ['escaleras', 'Escaladora', 'cardio', 'cardio', 'time'],
];

export const LIBRARY: Exercise[] = ROWS.map(([id, name, muscle, equipment, logType = 'weightReps']) => ({
  id: `lib-${id}`,
  name,
  muscle,
  equipment,
  logType,
}));

export const isLibraryId = (id: string): boolean => id.startsWith('lib-');

/** Lower-case, no accents: for search. */
export function normalizeName(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Exercises whose name contains every word of the query (accents ignored), optionally of one muscle. */
export function searchExercises(exercises: Exercise[], query: string, muscle: Muscle | null = null): Exercise[] {
  const words = normalizeName(query).split(/\s+/).filter(Boolean);
  return exercises
    .filter((e) => (muscle === null || e.muscle === muscle) && words.every((w) => normalizeName(e.name).includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/**
 * Splits an already sorted list into sections by initial ("Á" goes with "A"), for the library's letter headers.
 * Digits and symbols share the "#" section.
 */
export function groupByInitial<T extends { name: string }>(items: T[]): { letter: string; items: T[] }[] {
  const groups: { letter: string; items: T[] }[] = [];
  for (const item of items) {
    const first = normalizeName(item.name).charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(first) ? first : '#';
    const last = groups[groups.length - 1];
    if (last && last.letter === letter) last.items.push(item);
    else groups.push({ letter, items: [item] });
  }
  return groups;
}

/** What shows when an id is not found (an own exercise deleted from another device's backup). */
export function unknownExercise(id: string): Exercise {
  return { id, name: 'Ejercicio desconocido', muscle: 'fullBody', equipment: 'other', logType: 'weightReps' };
}

/** Library + own exercises by id. */
export function exerciseIndex(custom: Exercise[]): Map<string, Exercise> {
  return new Map([...LIBRARY, ...custom].map((e) => [e.id, e]));
}

/** 'Pecho · Barra' */
export function describeExercise(e: Exercise): string {
  return `${MUSCLE_LABELS[e.muscle]} · ${EQUIPMENT_LABELS[e.equipment]}`;
}
