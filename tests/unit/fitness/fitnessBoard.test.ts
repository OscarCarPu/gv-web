import { describe, it, expect, vi } from 'vitest';
import { FitnessBoard } from '$lib/domains/fitness/fitnessBoard.svelte';
import type { FitnessApi, FitnessOverview } from '$lib/domains/fitness/types/Fitness.types';

const gym = { id: 1, name: 'Gym' };
const kg = { id: 2, name: 'Weight' };
const read = { id: 3, name: 'Read' };

function setup(links: Partial<FitnessOverview> = {}) {
	const initial = {
		workouts: { next_routine: 'A' },
		workout_habit: null,
		weight_habit: null,
		...links,
	} as FitnessOverview;
	const api = {
		overview: vi.fn().mockResolvedValue({ ...initial, workout_habit: read }),
		setHabit: vi.fn().mockResolvedValue({}),
		habitOptions: vi.fn().mockResolvedValue([gym, kg, read]),
	};
	return { api, board: new FitnessBoard(api as unknown as FitnessApi, initial) };
}

describe('FitnessBoard habit links', () => {
	it('links the habit of the open sheet and closes it', async () => {
		const { api, board } = setup();
		await board.openHabitSheet('workout');
		await board.setHabit(3);
		expect(api.setHabit).toHaveBeenCalledWith('workout', 3);
		expect(board.linkedHabit('workout')).toEqual(read);
		expect(board.habitSheet).toBeNull();
	});

	it('does not offer the habit the other link has', async () => {
		const { board } = setup({ workout_habit: gym, weight_habit: kg });
		await board.openHabitSheet('workout');
		expect(board.habitOptions).toEqual([gym, read]);
		await board.openHabitSheet('weight');
		expect(board.habitOptions).toEqual([kg, read]);
	});

	it('keeps the sheet open when linking fails', async () => {
		const { api, board } = setup();
		api.setHabit.mockRejectedValue(new Error('habit not found'));
		await board.openHabitSheet('weight');
		await board.setHabit(3);
		expect(board.habitSheet).toBe('weight');
	});
});
