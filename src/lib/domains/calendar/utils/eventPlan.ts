import { tasksApi } from '$lib/domains/tasks/api/tasks.api';
import { planApi } from '$lib/domains/tasks/api/plan.api';
import { blockSpan, spansOverlap, type Span } from '$lib/domains/tasks/utils/planAgenda';
import type { CalendarEvent } from '$lib/domains/calendar/types/Calendar.types';
import type {
	CreatePlanBlockRequest,
	PlanBlockResponse,
} from '$lib/domains/tasks/types/Plan.types';

export type PlanTaskMode = 'none' | 'existing' | 'new';

export interface PlanTaskChoice {
	mode: PlanTaskMode;
	taskId: number | null;
	newTaskName: string;
}

/** Whether the choice is complete enough to submit. */
export function planTaskChoiceValid(choice: PlanTaskChoice): boolean {
	if (choice.mode === 'existing') return choice.taskId !== null;
	if (choice.mode === 'new') return choice.newTaskName.trim() !== '';
	return true;
}

/** The task the choice points at, creating it first when it asks for a new one. */
export async function resolvePlanTask(choice: PlanTaskChoice): Promise<number | null> {
	if (choice.mode === 'existing') return choice.taskId;
	if (choice.mode === 'new') {
		const created = await tasksApi.createTask({ name: choice.newTaskName.trim() });
		return created.id;
	}
	return null;
}

/** What a block hanging off `event` carries besides its times. Without a task it is labelled
 *  after the event. */
export function eventBlockFields(
	event: CalendarEvent,
	taskId: number | null
): Omit<CreatePlanBlockRequest, 'started_at' | 'ended_at'> {
	return {
		task_id: taskId,
		label: taskId ? undefined : event.name || 'Event',
		event_ref: String(event.id),
	};
}

/**
 * Creates the plan block that hangs off `event` (via `event_ref`, the event's id), creating the
 * task first when the choice asks for a new one.
 */
export async function createEventPlan(
	event: CalendarEvent,
	startIso: string,
	endIso: string,
	choice: PlanTaskChoice
) {
	const taskId = await resolvePlanTask(choice);
	return planApi.createBlock({
		...eventBlockFields(event, taskId),
		started_at: startIso,
		ended_at: endIso,
	});
}

/** Whether the API refused a write because the block would overlap another one. */
export function isOverlapError(e: unknown): boolean {
	return e instanceof Error && e.message.includes('overlaps');
}

export function eventSpan(event: CalendarEvent): Span {
	return {
		startMs: new Date(event.start_time).getTime(),
		endMs: new Date(event.end_time).getTime(),
	};
}

/** The block linked to the event, if any. */
export function linkedBlock(
	blocks: PlanBlockResponse[],
	event: CalendarEvent
): PlanBlockResponse | null {
	return blocks.find((b) => b.event_ref === String(event.id)) ?? null;
}

/** Unlinked blocks that share time with the event: the ones worth offering to link to it. */
export function linkCandidates(
	blocks: PlanBlockResponse[],
	event: CalendarEvent
): PlanBlockResponse[] {
	const span = eventSpan(event);
	return blocks.filter((b) => b.event_ref === null && spansOverlap(blockSpan(b), span));
}

/** Whether a linked block no longer covers exactly its event's hours. */
export function hoursDiffer(block: PlanBlockResponse, event: CalendarEvent): boolean {
	const a = blockSpan(block);
	const b = eventSpan(event);
	return a.startMs !== b.startMs || a.endMs !== b.endMs;
}
