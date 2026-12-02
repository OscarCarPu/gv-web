import * as z from 'zod';
import { fetchAPI } from '$shared/api/client';
import { tasksApi } from '$lib/domains/tasks/api/tasks.api';
import {
	OverviewSchema,
	SettingsSchema,
	WeightEntrySchema,
	WorkoutSchema,
} from './fitness.schemas';
import type { FitnessApi } from '../types/Fitness.types';

export const fitnessApi: FitnessApi = {
	overview: () => fetchAPI('/fitness', OverviewSchema),

	addWeight: (p) =>
		fetchAPI('/fitness/weights', WeightEntrySchema, { method: 'POST', body: JSON.stringify(p) }),

	deleteWeight: (id) => fetchAPI(`/fitness/weights/${id}`, z.void(), { method: 'DELETE' }),

	addWorkout: (p) =>
		fetchAPI('/fitness/workouts', WorkoutSchema, { method: 'POST', body: JSON.stringify(p) }),

	deleteWorkout: (id) => fetchAPI(`/fitness/workouts/${id}`, z.void(), { method: 'DELETE' }),

	setTask: (taskId) =>
		fetchAPI('/fitness/settings', SettingsSchema, {
			method: 'PUT',
			body: JSON.stringify({ task_id: taskId }),
		}),

	taskOptions: () => tasksApi.listTasksFast(),
};
