import type { PageServerLoad } from './$types';
import { fetchAPI } from '$shared/api/client';
import { OverviewSchema } from '$lib/domains/fitness/api/fitness.schemas';

export const load: PageServerLoad = async ({ locals }) => {
	try {
		const overview = await fetchAPI('/fitness', OverviewSchema, { token: locals.token });
		return { overview };
	} catch {
		return { overview: null };
	}
};
