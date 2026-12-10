import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true }));
vi.mock('$lib/domains/tasks/api/tasks.api', () => ({
	tasksApi: {
		getTask: vi.fn((id: number) => Promise.resolve({ id })),
		listProjectsFast: vi.fn(() => Promise.resolve([])),
	},
}));

import { tasksApi } from '$lib/domains/tasks/api/tasks.api';
import {
	prefetchTask,
	takePrefetchedTask,
	takePrefetchedProjects,
	clearTaskPrefetch,
} from '$lib/domains/tasks/taskPrefetch';
import { fetchAPI } from '$lib/shared/api/client';

describe('taskPrefetch', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.clearAllMocks();
		clearTaskPrefetch();
	});
	afterEach(() => vi.useRealTimers());

	it('fetches once per task while fresh and hands the promise over once', async () => {
		prefetchTask(1);
		prefetchTask(1);
		expect(tasksApi.getTask).toHaveBeenCalledTimes(1);
		expect(tasksApi.listProjectsFast).toHaveBeenCalledTimes(1);
		await expect(takePrefetchedTask(1)).resolves.toEqual({ id: 1 });
		expect(takePrefetchedTask(1)).toBeUndefined();
		expect(takePrefetchedProjects()).toBeDefined();
		expect(takePrefetchedProjects()).toBeUndefined();
	});

	it('expires entries after 30s', () => {
		prefetchTask(2);
		vi.advanceTimersByTime(30_000);
		expect(takePrefetchedTask(2)).toBeUndefined();
		expect(takePrefetchedProjects()).toBeUndefined();
	});

	it('drops a failed prefetch', async () => {
		vi.mocked(tasksApi.getTask).mockRejectedValueOnce(new Error('x'));
		prefetchTask(3);
		await Promise.resolve();
		await Promise.resolve();
		expect(takePrefetchedTask(3)).toBeUndefined();
	});

	it('is cleared by any write through fetchAPI', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		prefetchTask(4);
		await fetchAPI('/tasks/tasks/4', (await import('zod')).void(), { method: 'PATCH' });
		expect(takePrefetchedTask(4)).toBeUndefined();
		vi.unstubAllGlobals();
	});

	it('is kept across reads', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
		prefetchTask(5);
		await fetchAPI('/tasks/tree', (await import('zod')).void());
		expect(takePrefetchedTask(5)).toBeDefined();
		vi.unstubAllGlobals();
	});
});
