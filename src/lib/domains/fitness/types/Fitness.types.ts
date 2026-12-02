import type * as z from 'zod';
import type {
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
export type FitnessSettings = z.infer<typeof SettingsSchema>;
export type FitnessOverview = z.infer<typeof OverviewSchema>;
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

export interface TaskOption {
	id: number;
	name: string;
	project_name: string | null;
	task_type?: string;
}

/** What the page's controller needs; the real API and the review mock both implement it. */
export interface FitnessApi {
	overview(): Promise<FitnessOverview>;
	addWeight(p: CreateWeightPayload): Promise<WeightEntry>;
	deleteWeight(id: number): Promise<void>;
	addWorkout(p: CreateWorkoutPayload): Promise<Workout>;
	deleteWorkout(id: number): Promise<void>;
	setTask(taskId: number | null): Promise<FitnessSettings>;
	taskOptions(): Promise<TaskOption[]>;
}
