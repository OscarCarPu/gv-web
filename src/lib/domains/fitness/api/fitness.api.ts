import * as z from 'zod';
import { fetchAPI } from '$shared/api/client';
import { habitsApi } from '$habits/api/habits.api';
import { tasksApi } from '$lib/domains/tasks/api/tasks.api';
import {
	ExerciseInfoSchema,
	LiftSchema,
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

	setHabit: (link, habitId) =>
		fetchAPI('/fitness/settings', SettingsSchema, {
			method: 'PUT',
			body: JSON.stringify({ [`${link}_habit_id`]: habitId }),
		}),

	habitOptions: () => habitsApi.getHabits(),

	addExercise: (p) =>
		fetchAPI('/fitness/exercises', ExerciseInfoSchema, {
			method: 'POST',
			body: JSON.stringify(p),
		}),

	updateExercise: (id, p) =>
		fetchAPI(`/fitness/exercises/${id}`, ExerciseInfoSchema, {
			method: 'PUT',
			body: JSON.stringify(p),
		}),

	deleteExercise: (id) => fetchAPI(`/fitness/exercises/${id}`, z.void(), { method: 'DELETE' }),

	addLift: (exerciseId, p) =>
		fetchAPI(`/fitness/exercises/${exerciseId}/lifts`, LiftSchema, {
			method: 'POST',
			body: JSON.stringify(p),
		}),

	deleteLift: (id) => fetchAPI(`/fitness/lifts/${id}`, z.void(), { method: 'DELETE' }),
};
