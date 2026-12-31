import { describe, it, expect, vi } from 'vitest';
import { HabitsBoard } from '$lib/domains/habits/habitsBoard.svelte';
import { toLocalDateString } from '$shared/utils/datetime';
import type { HabitWithLog } from '$lib/domains/habits/types/Habit.types';

function habit(id: number): HabitWithLog {
	return {
		id,
		name: 'h',
		description: null,
		log_value: null,
		frequency: 'daily',
		target_min: null,
		target_max: null,
		source: 'manual',
		period_value: 0,
		current_streak: 0,
		longest_streak: 0,
		weight: null,
	};
}

const TODAY = toLocalDateString();
const day = (iso: string) => new Date(`${iso}T12:00:00`);

describe('HabitsBoard', () => {
	it('starts on the server habits for today', () => {
		const board = new HabitsBoard(() => [habit(1)], TODAY, { api: { getHabits: vi.fn() } });
		expect(board.habits.map((h) => h.id)).toEqual([1]);
		expect(board.currentDate).toBe(TODAY);
	});

	it('moves the date only once its habits arrive', async () => {
		let resolve!: (v: HabitWithLog[]) => void;
		const getHabits = vi.fn(() => new Promise<HabitWithLog[]>((r) => (resolve = r)));
		const board = new HabitsBoard(() => [habit(1)], TODAY, { api: { getHabits } });

		const change = board.changeDate(day('2026-03-10'));
		expect(board.currentDate).toBe(TODAY);
		resolve([habit(2)]);
		await change;

		expect(getHabits).toHaveBeenCalledWith('2026-03-10');
		expect(board.currentDate).toBe('2026-03-10');
		expect(board.habits.map((h) => h.id)).toEqual([2]);
	});

	it('ignores a slow answer for a date already left', async () => {
		const resolvers: Record<string, (v: HabitWithLog[]) => void> = {};
		const getHabits = (date?: string) => new Promise<HabitWithLog[]>((r) => (resolvers[date!] = r));
		const board = new HabitsBoard(() => [], TODAY, { api: { getHabits } });

		const first = board.changeDate(day('2026-03-10'));
		const second = board.changeDate(day('2026-03-11'));
		resolvers['2026-03-11']([habit(11)]);
		resolvers['2026-03-10']([habit(10)]);
		await Promise.all([first, second]);

		expect(board.currentDate).toBe('2026-03-11');
		expect(board.habits.map((h) => h.id)).toEqual([11]);
	});

	it('reloads when the server rendered another day', async () => {
		const getHabits = vi.fn().mockResolvedValue([habit(2)]);
		new HabitsBoard(() => [habit(1)], TODAY, { api: { getHabits } }).syncToday();
		expect(getHabits).not.toHaveBeenCalled();

		const board = new HabitsBoard(() => [habit(1)], '2026-03-10', { api: { getHabits } });
		board.syncToday();
		await vi.waitFor(() => expect(board.currentDate).toBe(TODAY));
		expect(getHabits).toHaveBeenCalledWith(TODAY);
	});

	it('never leaves another day under the new date when the load fails', async () => {
		const getHabits = vi.fn().mockRejectedValue(new Error('boom'));
		const board = new HabitsBoard(() => [habit(1)], TODAY, { api: { getHabits } });
		await board.refresh();
		expect(board.habits.map((h) => h.id)).toEqual([1]);

		const change = board.changeDate(day('2026-03-10'));
		expect(board.changingDate).toBe(true);
		await change;
		expect(board.changingDate).toBe(false);
		expect(board.currentDate).toBe('2026-03-10');
		expect(board.habits).toEqual([]);
	});
});
