export type HabitFrequency = 'daily' | 'weekly' | 'monthly';

/** `manual` unless /fitness links the habit to its weigh-ins or its gym sessions. */
export type HabitSource = 'manual' | 'weight' | 'workouts';

export interface HabitWeight {
	last_kg: string | null;
	measured_on: string | null;
	goal_kg: string;
}

export interface HabitWithLog {
	id: number;
	name: string;
	description: string | null;
	log_value: number | null;
	frequency: HabitFrequency;
	target_min: number | null;
	target_max: number | null;
	source: HabitSource;
	period_value: number;
	current_streak: number;
	longest_streak: number;
	weight: HabitWeight | null;
}

export interface CreateHabitRequest {
	name: string;
	description?: string | null;
	frequency?: HabitFrequency;
	target_min?: number | null;
	target_max?: number | null;
}

export interface UpdateHabitRequest {
	name: string;
	description: string | null;
	frequency: HabitFrequency;
	target_min: number | null;
	target_max: number | null;
}

export interface LogUpsertRequest {
	habit_id: number;
	date: string;
	value: number;
}

export interface HabitHistoryEntry {
	date: string;
	value: number;
}

export interface HabitHistoryResponse {
	start_at: string;
	end_at: string;
	data: HabitHistoryEntry[];
}
