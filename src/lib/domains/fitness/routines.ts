export type RoutineId = 'A' | 'B' | 'C';

export interface Routine {
	id: RoutineId;
	title: string;
	focus: string;
}

export const ROUTINE_IDS: RoutineId[] = ['A', 'B', 'C'];

export const SESSION = {
	title: 'Cada sesión (1 h 30)',
	steps: [
		'Calentamiento (10 min): bici o caminar, y movilidad de cadera y hombros',
		'Fuerza (50 min): la tabla del día',
		'Cardio (25 min): cinta inclinada, bici o elíptica, a un ritmo en el que puedas hablar con frases cortas',
		'Estiramientos (5 min)',
	],
};

export const CARDIO = {
	title: 'Cardio (25 min)',
	text: 'Cinta inclinada, bici o elíptica, a un ritmo en el que puedas hablar con frases cortas.',
};

export const STRETCHES = {
	title: 'Estiramientos (5 min)',
	steps: [
		'Isquios: 30 s por pierna',
		'Cuádriceps de pie, talón al glúteo: 30 s por pierna',
		'Flexores de cadera en zancada baja: 30 s por lado',
		'Pecho en el marco de una puerta o en una columna: 30 s',
		'Postura del niño: 45 s',
	],
};

export const OPTIONAL_DAY =
	'4º día (opcional): 45-60 min de cardio suave, natación o una caminata larga.';

export const ROUTINES: Record<RoutineId, Routine> = {
	A: {
		id: 'A',
		title: 'Día A',
		focus: 'Cuerpo completo · máquinas',
	},
	B: {
		id: 'B',
		title: 'Día B',
		focus: 'Cuerpo completo · mancuernas y polea',
	},
	C: {
		id: 'C',
		title: 'Día C',
		focus: 'Cuerpo completo · unilateral y cadera',
	},
};

export const PROGRESSION = {
	title: 'Progresión',
	phases: [
		'Semanas 1-2: aprende la técnica con poco peso.',
		'Termina cada serie con 2 repeticiones de sobra.',
		'Cuando completes todas las series con las repeticiones de la tabla, sube el peso un escalón la sesión siguiente.',
	],
};
