import { addNotification } from '$shared/stores/notification.svelte';
import { addToast } from '$shared/stores/toast.svelte';
import { toLocalDateString } from '$shared/utils/datetime';
import type { RoutineId } from './routines';
import type {
	Exercise,
	ExerciseFields,
	FitnessApi,
	FitnessOverview,
	HabitLink,
	LinkedHabit,
	TaskOption,
} from './types/Fitness.types';

/** The /fitness page: the overview the API computes, plus the sheets that write to it. */
export class FitnessBoard {
	#api: FitnessApi;

	overview = $state<FitnessOverview>() as FitnessOverview;
	/** The routine shown in the routine card; starts on the one that comes next. */
	routine = $state<RoutineId>('A');
	saving = $state(false);

	weightSheetOpen = $state(false);
	workoutSheetOpen = $state(false);
	taskSheetOpen = $state(false);
	taskOptions = $state<TaskOption[]>([]);
	/** The habit link being changed, or closed. */
	habitSheet = $state<HabitLink | null>(null);
	#habits = $state<LinkedHabit[]>([]);
	/** The exercise sheet: an exercise's id, 'new' to add one to `routine`, or closed. */
	exerciseSheet = $state<number | 'new' | null>(null);

	constructor(api: FitnessApi, initial: FitnessOverview) {
		this.#api = api;
		this.overview = initial;
		this.routine = initial.workouts.next_routine;
	}

	async refresh(): Promise<void> {
		try {
			this.overview = await this.#api.overview();
		} catch {
			addToast('Error loading fitness data', 'error');
		}
	}

	async #write(action: () => Promise<unknown>, done: string, failed: string): Promise<boolean> {
		this.saving = true;
		try {
			await action();
			addNotification(done, 'success');
			await this.refresh();
			return true;
		} catch (e) {
			addToast(e instanceof Error && e.message ? e.message : failed, 'error');
			return false;
		} finally {
			this.saving = false;
		}
	}

	async addWeight(measuredOn: string, kg: string): Promise<void> {
		const ok = await this.#write(
			() => this.#api.addWeight({ measured_on: measuredOn, weight_kg: kg }),
			'Weight logged',
			'Error logging weight'
		);
		if (ok) this.weightSheetOpen = false;
	}

	deleteWeight(id: number): Promise<boolean> {
		return this.#write(() => this.#api.deleteWeight(id), 'Weight removed', 'Error removing weight');
	}

	async addWorkout(doneOn: string, routine: RoutineId, comment: string): Promise<void> {
		const ok = await this.#write(
			() => this.#api.addWorkout({ done_on: doneOn, routine, comment }),
			`Session ${routine} logged`,
			'Error logging workout'
		);
		if (ok) {
			this.workoutSheetOpen = false;
			this.routine = this.overview.workouts.next_routine;
		}
	}

	deleteWorkout(id: number): Promise<boolean> {
		return this.#write(
			() => this.#api.deleteWorkout(id),
			'Workout removed',
			'Error removing workout'
		);
	}

	async openTaskSheet(): Promise<void> {
		this.taskSheetOpen = true;
		try {
			this.taskOptions = await this.#api.taskOptions();
		} catch {
			addToast('Error loading tasks', 'error');
		}
	}

	async setTask(taskId: number | null): Promise<void> {
		const ok = await this.#write(
			() => this.#api.setTask(taskId),
			taskId === null ? 'Task unlinked' : 'Task linked',
			'Error linking task'
		);
		if (ok) this.taskSheetOpen = false;
	}

	linkedHabit(link: HabitLink): LinkedHabit | null {
		return link === 'workout' ? this.overview.workout_habit : this.overview.weight_habit;
	}

	/** Habits the open sheet can link: a habit cannot follow both, so the other link's is out. */
	get habitOptions(): LinkedHabit[] {
		const other = this.linkedHabit(this.habitSheet === 'workout' ? 'weight' : 'workout');
		return this.#habits.filter((h) => h.id !== other?.id);
	}

	async openHabitSheet(link: HabitLink): Promise<void> {
		this.habitSheet = link;
		try {
			this.#habits = await this.#api.habitOptions();
		} catch {
			addToast('Error loading habits', 'error');
		}
	}

	async setHabit(habitId: number | null): Promise<void> {
		const link = this.habitSheet;
		if (link === null) return;
		const ok = await this.#write(
			() => this.#api.setHabit(link, habitId),
			habitId === null ? 'Habit unlinked' : 'Habit linked',
			'Error linking habit'
		);
		if (ok) this.habitSheet = null;
	}

	exercisesOf(routine: RoutineId): Exercise[] {
		return this.overview.exercises.filter((e) => e.routine === routine);
	}

	get openExercise(): Exercise | null {
		const id = this.exerciseSheet;
		return typeof id === 'number'
			? (this.overview.exercises.find((e) => e.id === id) ?? null)
			: null;
	}

	async addExercise(fields: ExerciseFields): Promise<void> {
		const routine = this.routine;
		let created: number | null = null;
		const ok = await this.#write(
			async () => {
				created = (await this.#api.addExercise({ routine, ...fields })).id;
			},
			'Exercise added',
			'Error adding exercise'
		);
		if (ok) this.exerciseSheet = created;
	}

	updateExercise(id: number, fields: ExerciseFields): Promise<boolean> {
		return this.#write(
			() => this.#api.updateExercise(id, fields),
			'Exercise saved',
			'Error saving exercise'
		);
	}

	async deleteExercise(id: number): Promise<void> {
		const ok = await this.#write(
			() => this.#api.deleteExercise(id),
			'Exercise removed',
			'Error removing exercise'
		);
		if (ok) this.exerciseSheet = null;
	}

	addLift(exerciseId: number, liftedOn: string, kg: string): Promise<boolean> {
		return this.#write(
			() => this.#api.addLift(exerciseId, { lifted_on: liftedOn, weight_kg: kg }),
			'Weight logged',
			'Error logging weight'
		);
	}

	deleteLift(id: number): Promise<boolean> {
		return this.#write(() => this.#api.deleteLift(id), 'Weight removed', 'Error removing weight');
	}

	get doneToday(): boolean {
		const today = toLocalDateString();
		return this.overview.log.some((w) => w.done_on === today);
	}
}
