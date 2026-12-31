import { habitsApi } from '$habits/api/habits.api';
import { toLocalDateString } from '$shared/utils/datetime';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const date = toLocalDateString();
	try {
		const habits = await habitsApi.getHabits(date, locals.token);
		return { date, habits };
	} catch (error) {
		console.error('Failed to load habits:', error);
		return { date, habits: [] };
	}
};
