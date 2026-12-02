export type RoutineId = 'A' | 'B' | 'C';

export interface Exercise {
	name: string;
	/** Sets × reps; absent in the circuit, where every exercise is timed. */
	dose?: string;
	how: string;
}

export interface Routine {
	id: RoutineId;
	title: string;
	focus: string;
	/** Circuit instructions, shown above the list. */
	format?: string;
	exercises: Exercise[];
	stretches: string[];
}

export const ROUTINE_IDS: RoutineId[] = ['A', 'B', 'C'];

export const WARMUP = {
	title: 'Calentamiento común (5 min)',
	steps: [
		'Círculos de hombros y brazos: 30 s',
		'Gato-vaca en la esterilla: 10 repeticiones',
		'Sentadilla con peso corporal: 10 repeticiones',
		'Puente de glúteos: 10 repeticiones',
		'Buenos días (bisagra de cadera sin peso): 10 repeticiones',
	],
};

export const EFFORT_NOTE =
	'Termina cada serie con 2 repeticiones de sobra; si podrías hacer más de 4, la serie fue demasiado fácil. Si usas la silla, ponla contra una pared para que no se deslice.';

export const ROUTINES: Record<RoutineId, Routine> = {
	A: {
		id: 'A',
		title: 'Sesión A',
		focus: 'Piernas y empuje',
		exercises: [
			{
				name: 'Sentadilla goblet (1 mancuerna pegada al pecho)',
				dose: '3 × 12',
				how: 'Baja en 3 s, rodillas hacia las puntas de los pies, espalda recta',
			},
			{
				name: 'Flexiones inclinadas (manos en la silla)',
				dose: '3 × 8-10',
				how: 'Cuerpo en línea recta, baja hasta casi rozar la silla con el pecho',
			},
			{
				name: 'Zancada hacia atrás alterna, con mancuernas',
				dose: '3 × 10 por pierna',
				how: 'Paso largo atrás, rodilla delantera sobre el tobillo',
			},
			{
				name: 'Remo a una mano apoyado en la silla',
				dose: '3 × 12 por lado',
				how: 'Lleva el codo hacia la cadera y aprieta la espátula',
			},
			{
				name: 'Press de hombros con mancuernas',
				dose: '3 × 12',
				how: 'De pie, abdomen firme, sin arquear la espalda baja',
			},
			{
				name: 'Plancha sobre antebrazos',
				dose: '3 × 30 s',
				how: 'Cuerpo recto, glúteos y abdomen apretados',
			},
		],
		stretches: [
			'Isquios sentado en el suelo, una pierna estirada: 40 s por pierna',
			'Cuádriceps de pie, talón al glúteo: 30 s por pierna',
			'Postura del niño (espalda baja): 45 s',
		],
	},
	B: {
		id: 'B',
		title: 'Sesión B',
		focus: 'Cadera, glúteo y tirón',
		exercises: [
			{
				name: 'Peso muerto rumano con 2 mancuernas',
				dose: '3 × 12',
				how: 'Cadera hacia atrás, rodillas casi rectas, baja hasta media espinilla con la espalda neutra',
			},
			{
				name: 'Puente de glúteos con 1 mancuerna sobre la cadera',
				dose: '3 × 15',
				how: 'Sube y aprieta 1 s arriba, sin arquear la espalda baja',
			},
			{
				name: 'Remo inclinado con 2 mancuernas',
				dose: '3 × 12',
				how: 'Torso inclinado, espalda plana, codos hacia atrás',
			},
			{
				name: 'Sentadilla búlgara (pie trasero en la silla)',
				dose: '3 × 8 por pierna',
				how: 'Sin peso al principio; si pierdes el equilibrio, hazla junto a una pared',
			},
			{
				name: 'Superserie: curl de bíceps y extensión de tríceps sobre la cabeza',
				dose: '3 × 12 + 12',
				how: 'Los dos seguidos, sin descanso entre ellos',
			},
			{
				name: 'Dead bug (tumbado, brazo y pierna contrarios)',
				dose: '3 × 8 por lado',
				how: 'Espalda baja pegada al suelo, movimiento lento',
			},
		],
		stretches: [
			'Isquios con el talón sobre la silla, torso recto hacia delante: 40 s por pierna',
			'Figura 4 tumbado (glúteo y cadera): 40 s por lado',
			'Postura del niño: 45 s',
		],
	},
	C: {
		id: 'C',
		title: 'Sesión C',
		focus: 'Circuito de cuerpo completo',
		format:
			'4 rondas de 6 ejercicios: 40 s de trabajo y 20 s de descanso entre ejercicios, y 60 s de descanso al acabar cada ronda (unos 27 min). Ritmo constante y controlado, sin saltos.',
		exercises: [
			{ name: 'Sentadilla goblet', how: '1 mancuerna al pecho, bajada lenta' },
			{
				name: 'Flexiones inclinadas (manos en la silla)',
				how: 'Si ya te resultan fáciles, baja a un sofá o escalón más bajo',
			},
			{
				name: 'Remo inclinado con 2 mancuernas',
				how: 'Espalda plana, aprieta las espátulas arriba',
			},
			{
				name: 'Step-up a la silla, alternando piernas',
				how: 'Silla contra la pared; sube con la pierna de arriba, sin impulso',
			},
			{ name: 'Press de hombros con mancuernas', how: 'De pie, abdomen firme' },
			{
				name: 'Plancha con toque de hombro',
				how: 'Cadera quieta, alterna la mano que toca el hombro',
			},
		],
		stretches: [
			'Isquios sentado, ambas piernas estiradas, inclinándote hacia delante: 60 s',
			'Flexores de cadera en zancada baja: 40 s por lado',
			'Postura del niño: 45 s',
		],
	},
};

export const PROGRESSION = {
	title: 'Progresión y cómo hacerlo más difícil con solo 5 kg',
	phases: [
		'Semanas 1-2: aprende la técnica.',
		'Semanas 3-6: añade 1-2 repeticiones por serie.',
		'Después, endurece un ejercicio sin comprar peso con una de estas palancas:',
	],
	levers: [
		'Tempo: bajada de 3 s y pausa de 1 s abajo',
		'Trabajo a una pierna (búlgara, step-up, zancadas)',
		'Mochila con libros en la sentadilla goblet para pasar de 5 kg a unos 8-10 kg',
		'Flexiones: de silla a un apoyo más bajo (sofá, escalón) y después al suelo',
	],
};
