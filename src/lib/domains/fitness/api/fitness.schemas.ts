import * as z from 'zod';

const ROUTINE = z.enum(['A', 'B', 'C']);

export const WeightEntrySchema = z.object({
	id: z.number(),
	measured_on: z.string(), // YYYY-MM-DD
	weight_kg: z.string(), // NUMERIC(5,2) as a string
});

export const WorkoutSchema = z.object({
	id: z.number(),
	done_on: z.string(), // YYYY-MM-DD
	routine: ROUTINE,
	task_id: z.number().nullable(),
	comment: z.string(),
});

export const LiftSchema = z.object({
	id: z.number(),
	exercise_id: z.number(),
	lifted_on: z.string(), // YYYY-MM-DD
	weight_kg: z.string(), // NUMERIC(6,2) as a string
});

export const ExerciseInfoSchema = z.object({
	id: z.number(),
	routine: ROUTINE,
	position: z.number(),
	name: z.string(),
	reps: z.string(),
	notes: z.string(),
});

export const ExerciseSchema = ExerciseInfoSchema.extend({
	last_kg: z.string().nullable(),
	best_kg: z.string().nullable(),
	lifts: z.array(LiftSchema),
});

export const LinkedTaskSchema = z.object({
	id: z.number(),
	name: z.string(),
	task_type: z.string(),
	project_name: z.string().nullable(),
});

export const LinkedHabitSchema = z.object({ id: z.number(), name: z.string() });

export const SettingsSchema = z.object({
	task: LinkedTaskSchema.nullable(),
	workout_habit: LinkedHabitSchema.nullable(),
	weight_habit: LinkedHabitSchema.nullable(),
});

const kg = z.string().nullable();

export const OverviewSchema = z.object({
	weekly_target: z.number(),
	task: LinkedTaskSchema.nullable(),
	workout_habit: LinkedHabitSchema.nullable(),
	weight_habit: LinkedHabitSchema.nullable(),
	weight: z.object({
		goal_kg: z.string(),
		start_kg: kg,
		current_kg: kg,
		lowest_kg: kg,
		lost_kg: kg,
		remaining_kg: kg,
		progress_pct: kg,
	}),
	workouts: z.object({
		total: z.number(),
		this_week: z.number(),
		this_month: z.number(),
		by_routine: z.record(z.string(), z.number()),
		next_routine: ROUTINE,
		compliance_pct: z.string(),
		streak_weeks: z.number(),
	}),
	weeks: z.array(z.object({ week_start: z.string(), done: z.number(), target: z.number() })),
	weights: z.array(WeightEntrySchema),
	log: z.array(WorkoutSchema),
	exercises: z.array(ExerciseSchema),
});
