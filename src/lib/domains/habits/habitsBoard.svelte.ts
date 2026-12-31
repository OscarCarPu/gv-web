import { habitsApi } from '$habits/api/habits.api';
import { addToast } from '$shared/stores/toast.svelte';
import { toLocalDateString } from '$shared/utils/datetime';
import type { HabitWithLog } from '$habits/types/Habit.types';

interface HabitsBoardApi {
	getHabits: (date?: string, token?: string) => Promise<HabitWithLog[]>;
}

interface HabitsBoardOptions {
	api?: HabitsBoardApi;
}

/**
 * Owns the habits page's logic: the SSR-vs-fetched habits override, the current date,
 * date navigation (fetch on change), the post-mutation refresh, and the form
 * open/edit/close state. Mirrors `TaskBoard`: injected `#api`, named methods,
 * reactive state read directly by the template.
 */
export class HabitsBoard {
	// Injected (the getter keeps the SSR `data.habits` reactive, like `TaskBoard`).
	#getInitialHabits: () => HabitWithLog[];
	#api: HabitsBoardApi;

	// Override of the SSR habits once a date has been fetched.
	#fetchedHabits = $state<HabitWithLog[] | null>(null);

	currentDate = $state('');
	#requestedDate = $state('');
	#request = 0;

	// Form state.
	formOpen = $state(false);
	editingHabit = $state<HabitWithLog | null>(null);

	constructor(
		getInitialHabits: () => HabitWithLog[],
		initialDate: string,
		{ api = habitsApi }: HabitsBoardOptions = {}
	) {
		this.#getInitialHabits = getInitialHabits;
		this.currentDate = this.#requestedDate = initialDate;
		this.#api = api;
	}

	/** True while the shown cards belong to a day already left. */
	get changingDate(): boolean {
		return this.#requestedDate !== this.currentDate;
	}

	get habits(): HabitWithLog[] {
		return this.#fetchedHabits ?? this.#getInitialHabits();
	}

	// ── date navigation ─────────────────────────────────────────────────

	changeDate(date: Date): Promise<void> {
		return this.#load(toLocalDateString(date));
	}

	/** Around midnight the server's day may not be the browser's, which the date header shows. */
	syncToday(): void {
		if (this.currentDate !== toLocalDateString()) this.changeDate(new Date());
	}

	refresh(): Promise<void> {
		return this.#load(this.#requestedDate);
	}

	/** The date and its habits change together, so a card never logs one day's value on another. */
	async #load(date: string): Promise<void> {
		this.#requestedDate = date;
		const request = ++this.#request;
		let habits: HabitWithLog[] | null = null;
		try {
			habits = await this.#api.getHabits(date);
		} catch {
			if (request === this.#request) addToast('Error loading habits', 'error');
		}
		if (request !== this.#request) return;
		if (habits !== null || date !== this.currentDate) this.#fetchedHabits = habits ?? [];
		this.currentDate = date;
	}

	// ── form open / edit / close ────────────────────────────────────────

	openCreate(): void {
		this.editingHabit = null;
		this.formOpen = true;
	}

	openEdit(habit: HabitWithLog): void {
		this.editingHabit = habit;
		this.formOpen = true;
	}

	closeForm(): void {
		this.formOpen = false;
		this.editingHabit = null;
		this.refresh();
	}
}
