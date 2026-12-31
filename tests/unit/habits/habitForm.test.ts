import { describe, it, expect, vi } from 'vitest';
import { HabitForm } from '$lib/domains/habits/habitForm.svelte';
import type { HabitWithLog } from '$lib/domains/habits/types/Habit.types';

function setup() {
	const api = {
		createHabit: vi.fn().mockResolvedValue({}),
		updateHabit: vi.fn().mockResolvedValue({}),
	};
	const onclose = vi.fn();
	const refresh = vi.fn().mockResolvedValue(undefined);
	return { api, onclose, refresh, form: new HabitForm(api, { onclose, refresh }) };
}

const gym: HabitWithLog = {
	id: 7,
	name: 'Gym',
	description: null,
	log_value: null,
	frequency: 'weekly',
	target_min: 3,
	target_max: null,
	source: 'workouts',
	period_value: 0,
	current_streak: 0,
	longest_streak: 0,
	weight: null,
};

describe('HabitForm', () => {
	it('creates with a target of 0', async () => {
		const { api, form, onclose, refresh } = setup();
		form.loadFrom(null);
		form.name = ' Clean ';
		form.targetMax = 0;
		await form.save();
		expect(api.createHabit).toHaveBeenCalledWith({
			name: 'Clean',
			description: null,
			frequency: 'daily',
			target_min: null,
			target_max: 0,
		});
		expect(onclose).toHaveBeenCalled();
		expect(refresh).toHaveBeenCalled();
	});

	it('updates every field of the habit', async () => {
		const { api, form } = setup();
		form.loadFrom(gym);
		form.targetMin = 4;
		await form.save();
		expect(api.updateHabit).toHaveBeenCalledWith(7, {
			name: 'Gym',
			description: null,
			frequency: 'weekly',
			target_min: 4,
			target_max: null,
		});
	});

	it('rejects an empty name and crossed or negative targets', async () => {
		const { api, form } = setup();
		form.loadFrom(null);
		await form.save();
		expect(form.nameError).toBe(true);
		form.name = 'x';
		for (const [min, max] of [
			[5, 1],
			[-1, null],
			[null, -1],
		]) {
			form.targetError = false;
			form.targetMin = min;
			form.targetMax = max;
			await form.save();
			expect(form.targetError).toBe(true);
		}
		expect(api.createHabit).not.toHaveBeenCalled();
	});
});
