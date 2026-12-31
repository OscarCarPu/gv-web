import type * as z from 'zod';
import type {
	ExerciseInfoSchema,
	ExerciseSchema,
	LiftSchema,
	LinkedHabitSchema,
	LinkedTaskSchema,
	OverviewSchema,
	SettingsSchema,
	WeightEntrySchema,
	WorkoutSchema,
} from '../api/fitness.schemas';
import type { RoutineId } from '../routines';

export type WeightEntry = z.infer<typeof WeightEntrySchema>;
export type Workout = z.infer<typeof WorkoutSchema>;
export type LinkedTask = z.infer<typeof LinkedTaskSchema>;
export type LinkedHabit = z.infer<typeof LinkedHabitSchema>;
export type FitnessSettings = z.infer<typeof SettingsSchema>;
export type FitnessOverview = z.infer<typeof OverviewSchema>;
export type Exercise = z.infer<typeof ExerciseSchema>;
export type ExerciseInfo = z.infer<typeof ExerciseInfoSchema>;
export type Lift = z.infer<typeof LiftSchema>;
export type WeekCompliance = FitnessOverview['weeks'][number];

export interface CreateWeightPayload {
	measured_on: string;
	weight_kg: string;
}

export interface CreateWorkoutPayload {
	done_on: string;
	routine: RoutineId;
	comment: string;
}

export interface ExerciseFields {
	name: string;
	reps: string;
	notes: string;
}

export interface CreateExercisePayload extends ExerciseFields {
	routine: RoutineId;
}

export interface CreateLiftPayload {
	lifted_on: string;
	weight_kg: string;
}

export interface TaskOption {
	id: number;
	name: string;
	project_name: string | null;
	task_type?: string;
}

/** The two habits this page can feed: one counts sessions, the other weigh-ins. */
export type HabitLink = 'workout' | 'weight';

/** What the page's controller needs; the real API and the review mock both implement it. */
export interface FitnessApi {
	overview(): Promise<FitnessOverview>;
	addWeight(p: CreateWeightPayload): Promise<WeightEntry>;
	deleteWeight(id: number): Promise<void>;
	addWorkout(p: CreateWorkoutPayload): Promise<Workout>;
	deleteWorkout(id: number): Promise<void>;
	setTask(taskId: number | null): Promise<FitnessSettings>;
	taskOptions(): Promise<TaskOption[]>;
	setHabit(link: HabitLink, habitId: number | null): Promise<FitnessSettings>;
	habitOptions(): Promise<LinkedHabit[]>;
	addExercise(p: CreateExercisePayload): Promise<ExerciseInfo>;
	updateExercise(id: number, p: ExerciseFields): Promise<ExerciseInfo>;
	deleteExercise(id: number): Promise<void>;
	addLift(exerciseId: number, p: CreateLiftPayload): Promise<Lift>;
	deleteLift(id: number): Promise<void>;
}
