import { addNotification } from '$shared/stores/notification.svelte';
import { addToast } from '$shared/stores/toast.svelte';
import { toLocalDateString } from '$shared/utils/datetime';
import type { RoutineId } from './routines';
import type { FitnessApi, FitnessOverview, TaskOption } from './types/Fitness.types';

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

	get doneToday(): boolean {
		const today = toLocalDateString();
		return this.overview.log.some((w) => w.done_on === today);
	}
}
