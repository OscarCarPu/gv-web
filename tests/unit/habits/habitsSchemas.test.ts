import { describe, it, expect } from 'vitest';
import {
	HabitWithLogListSchema,
	CreateHabitResponseSchema,
} from '$lib/domains/habits/api/habits.schemas';

describe('habits schemas', () => {
	it('HabitWithLogListSchema parses list', () => {
		const result = HabitWithLogListSchema.parse([
			{
				id: 1,
				name: 'Read',
				description: null,
				log_value: 1,
				frequency: 'daily',
				target_min: null,
				target_max: null,
				source: 'weight',
				period_value: 1,
				current_streak: 3,
				longest_streak: 10,
				weight: { last_kg: '70.00', measured_on: '2026-03-02', goal_kg: '65.00' },
			},
		]);
		expect(result).toHaveLength(1);
	});

	it('HabitWithLogListSchema transforms null to empty array', () => {
		const result = HabitWithLogListSchema.parse(null);
		expect(result).toEqual([]);
	});

	it('CreateHabitResponseSchema parses response', () => {
		const result = CreateHabitResponseSchema.parse({
			id: 1,
			name: 'Read',
			description: null,
			frequency: 'daily',
			target_min: null,
			target_max: null,
			source: 'manual',
		});
		expect(result.id).toBe(1);
	});
});
