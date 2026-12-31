import * as z from 'zod';

const FrequencySchema = z.enum(['daily', 'weekly', 'monthly']);
const SourceSchema = z.enum(['manual', 'weight', 'workouts']);

const HabitWithLogSchema = z.object({
	id: z.number(),
	name: z.string(),
	description: z.string().nullable(),
	log_value: z.number().nullable(),
	frequency: FrequencySchema,
	target_min: z.number().nullable(),
	target_max: z.number().nullable(),
	source: SourceSchema,
	period_value: z.number(),
	current_streak: z.number(),
	longest_streak: z.number(),
	weight: z
		.object({
			last_kg: z.string().nullable(),
			measured_on: z.string().nullable(),
			goal_kg: z.string(),
		})
		.nullable(),
});

export const HabitWithLogListSchema = z
	.array(HabitWithLogSchema)
	.nullable()
	.transform((v) => v ?? []);

export const CreateHabitResponseSchema = z.object({
	id: z.number(),
	name: z.string(),
	description: z.string().nullable(),
	frequency: FrequencySchema,
	target_min: z.number().nullable(),
	target_max: z.number().nullable(),
	source: SourceSchema,
});

export const HabitHistorySchema = z.object({
	start_at: z.string(),
	end_at: z.string(),
	data: z.array(z.object({ date: z.string(), value: z.number() })),
});
