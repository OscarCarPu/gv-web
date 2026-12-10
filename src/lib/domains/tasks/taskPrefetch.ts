import { browser } from '$app/environment';
import { onMutation } from '$lib/shared/api/client';
import { tasksApi } from '$lib/domains/tasks/api/tasks.api';
import type { ProjectListItem, TaskFullResponse } from '$lib/domains/tasks/types/Task.types';

/**
 * Hover prefetch for the task detail sheet. Hovering (or focusing, or pressing) a task's name
 * starts `GET /tasks/tasks/{id}` (and, the first time, the project list the sheet also needs);
 * opening the sheet then takes those promises instead of starting new requests.
 *
 * An entry is used at most once and lives `TTL_MS`, and any write through `fetchAPI` empties the
 * cache, so the sheet never shows a task older than the last change made from this tab.
 */
const TTL_MS = 30_000;

interface Entry {
	promise: Promise<TaskFullResponse>;
	at: number;
}

const cache = new Map<number, Entry>();
let projects: { promise: Promise<ProjectListItem[]>; at: number } | null = null;

if (browser) onMutation(clearTaskPrefetch);

export function prefetchTask(id: number, fetchTask = tasksApi.getTask): void {
	if (!browser) return;
	if (!projects || Date.now() - projects.at >= TTL_MS) {
		const entry = { promise: tasksApi.listProjectsFast(), at: Date.now() };
		projects = entry;
		entry.promise.catch(() => {
			if (projects === entry) projects = null;
		});
	}
	const hit = cache.get(id);
	if (hit && Date.now() - hit.at < TTL_MS) return;
	const promise = fetchTask(id);
	const entry = { promise, at: Date.now() };
	cache.set(id, entry);
	// A failed prefetch must not be handed to the sheet; it fetches again on open.
	promise.catch(() => {
		if (cache.get(id) === entry) cache.delete(id);
	});
}

/** The prefetched task, if a fresh one is waiting (consumed), otherwise `undefined`. */
export function takePrefetchedTask(id: number): Promise<TaskFullResponse> | undefined {
	const hit = cache.get(id);
	cache.delete(id);
	if (!hit || Date.now() - hit.at >= TTL_MS) return undefined;
	return hit.promise;
}

/** The prefetched project list, if a fresh one is waiting (consumed), otherwise `undefined`. */
export function takePrefetchedProjects(): Promise<ProjectListItem[]> | undefined {
	const hit = projects;
	projects = null;
	if (!hit || Date.now() - hit.at >= TTL_MS) return undefined;
	return hit.promise;
}

export function clearTaskPrefetch(): void {
	cache.clear();
	projects = null;
}

/**
 * `use:taskPrefetch={id}` on whatever opens the sheet. Desktop prefetches on hover; touch has no
 * hover, so `pointerdown` still buys the time between press and click.
 */
export function taskPrefetch(node: HTMLElement, id: number) {
	let current = id;
	const go = () => prefetchTask(current);
	node.addEventListener('pointerenter', go);
	node.addEventListener('pointerdown', go);
	node.addEventListener('focus', go);
	return {
		update(next: number) {
			current = next;
		},
		destroy() {
			node.removeEventListener('pointerenter', go);
			node.removeEventListener('pointerdown', go);
			node.removeEventListener('focus', go);
		},
	};
}
