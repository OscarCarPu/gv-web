import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { CalendarEvent } from '$lib/domains/calendar/types/Calendar.types';
import type { PlanBlockResponse } from '$lib/domains/tasks/types/Plan.types';

const createBlock = vi.fn();
const updateBlock = vi.fn();
const deleteBlock = vi.fn();
vi.mock('$lib/domains/tasks/api/plan.api', () => ({
	planApi: {
		createBlock: (...a: unknown[]) => createBlock(...a),
		updateBlock: (...a: unknown[]) => updateBlock(...a),
		deleteBlock: (...a: unknown[]) => deleteBlock(...a),
	},
}));
vi.mock('$lib/domains/tasks/api/tasks.api', () => ({ tasksApi: {} }));
vi.mock('$lib/shared/stores/toast.svelte', () => ({ addToast: vi.fn() }));

import {
	EventPlanResolver,
	NEW_BLOCK_ID,
} from '$lib/domains/calendar/forms/eventPlanResolver.svelte';
import { hoursDiffer, linkCandidates, linkedBlock } from '$lib/domains/calendar/utils/eventPlan';

// TZ=Europe/Madrid: 14:00Z in December is 15:00 local.

function block(id: number, start: string, end: string, over: Partial<PlanBlockResponse> = {}) {
	return {
		id,
		plan_date: start.slice(0, 10),
		started_at: start,
		ended_at: end,
		task_id: null,
		task_name: null,
		label: `b${id}`,
		note: null,
		event_ref: null,
		commitment_id: null,
		...over,
	} satisfies PlanBlockResponse;
}

const ms = (iso: string) => new Date(iso).getTime();

const trip: CalendarEvent = {
	id: 710,
	name: 'Fonsagrada',
	start_time: '2026-12-04T14:00:00Z',
	end_time: '2026-12-07T14:00:00Z',
};

beforeEach(() => vi.clearAllMocks());

describe('event plan helpers', () => {
	it('finds the linked block and offers unlinked ones that share time', () => {
		const linked = block(1, '2026-12-04T14:00:00Z', '2026-12-07T14:00:00Z', { event_ref: '710' });
		const inside = block(2, '2026-12-05T10:00:00Z', '2026-12-05T11:00:00Z');
		const other = block(3, '2026-12-05T12:00:00Z', '2026-12-05T13:00:00Z', { event_ref: '9' });
		const after = block(4, '2026-12-08T10:00:00Z', '2026-12-08T11:00:00Z');
		const blocks = [linked, inside, other, after];
		expect(linkedBlock(blocks, trip)).toBe(linked);
		expect(linkCandidates(blocks, trip)).toEqual([inside]);
		expect(hoursDiffer(linked, trip)).toBe(false);
		expect(hoursDiffer(inside, trip)).toBe(true);
	});
});

describe('EventPlanResolver', () => {
	const work = block(5, '2026-12-04T06:30:00Z', '2026-12-04T14:00:00Z', { task_name: 'Work' });
	const study = block(6, '2026-12-05T16:00:00Z', '2026-12-05T17:00:00Z');
	const later = block(7, '2026-12-08T10:00:00Z', '2026-12-08T11:00:00Z');

	function start(
		blocks: PlanBlockResponse[],
		span = { startMs: ms(trip.start_time), endMs: ms(trip.end_time) }
	) {
		const r = new EventPlanResolver(() => blocks);
		r.begin({ id: NEW_BLOCK_ID, label: 'Fonsagrada', span });
		return r;
	}

	it('lists the new block and only the blocks it runs into', () => {
		const r = start([work, study, later], {
			startMs: ms('2026-12-04T13:00:00Z'),
			endMs: ms(trip.end_time),
		});
		expect(r.rows.map((row) => row.id)).toEqual([NEW_BLOCK_ID, 5, 6]);
		expect(r.rows[0].start).toBe('2026-12-04T14:00');
		expect(r.rows[1].label).toBe('Work');
		expect(r.ready).toBe(false);
	});

	it('is ready once times are moved apart or a block is marked for deletion', () => {
		const r = start([work, study]);
		expect(r.rows.map((row) => row.id)).toEqual([NEW_BLOCK_ID, 6]);
		r.toggleDelete(6);
		expect(r.ready).toBe(true);
		r.toggleDelete(6);
		expect(r.ready).toBe(false);
		r.rows[1].start = '2026-12-07T16:00';
		r.rows[1].end = '2026-12-07T17:00';
		expect(r.ready).toBe(true);
	});

	it('pulls in a block a moved row now lands on', () => {
		const r = start([work, study]);
		r.rows[1].start = '2026-12-04T09:00';
		r.rows[1].end = '2026-12-04T10:00';
		r.pullConflicts();
		expect(r.rows.map((row) => row.id)).toEqual([NEW_BLOCK_ID, 6, 5]);
		expect(r.conflicts.has(5)).toBe(true);
	});

	it('flags an inverted range as invalid', () => {
		const r = start([]);
		r.rows[0].end = '2026-12-04T10:00';
		expect(r.invalid.has(NEW_BLOCK_ID)).toBe(true);
		expect(r.ready).toBe(false);
	});

	it('deletes, moves out of the way, then creates the new block', async () => {
		let blocks = [work, study];
		const r = new EventPlanResolver(() => blocks);
		r.begin({
			id: NEW_BLOCK_ID,
			label: 'Fonsagrada',
			span: { startMs: ms('2026-12-04T13:00:00Z'), endMs: ms(trip.end_time) },
		});
		r.toggleDelete(5);
		r.rows[2].start = '2026-12-07T16:00';
		r.rows[2].end = '2026-12-07T17:00';
		const calls: string[] = [];
		deleteBlock.mockImplementation(async (id: number) => {
			calls.push(`delete ${id}`);
			blocks = blocks.filter((b) => b.id !== id);
		});
		updateBlock.mockImplementation(async (id: number) => calls.push(`update ${id}`));
		createBlock.mockImplementation(async () => calls.push('create'));

		const ok = await r.save({ label: 'Fonsagrada', event_ref: '710' }, async () => {});
		expect(ok).toBe(true);
		expect(calls).toEqual(['delete 5', 'update 6', 'create']);
		expect(updateBlock).toHaveBeenCalledWith(6, {
			started_at: '2026-12-07T15:00:00.000Z',
			ended_at: '2026-12-07T16:00:00.000Z',
		});
		expect(createBlock).toHaveBeenCalledWith({
			label: 'Fonsagrada',
			event_ref: '710',
			started_at: '2026-12-04T13:00:00.000Z',
			ended_at: '2026-12-07T14:00:00.000Z',
		});
	});

	it('moves an existing primary block instead of creating one', async () => {
		const plan = block(8, '2026-12-05T09:00:00Z', '2026-12-05T10:00:00Z', { event_ref: '710' });
		const r = new EventPlanResolver(() => [plan, study]);
		r.begin({
			id: 8,
			label: 'Fonsagrada',
			span: { startMs: ms('2026-12-05T15:30:00Z'), endMs: ms('2026-12-05T16:30:00Z') },
		});
		expect(r.rows.map((row) => row.id)).toEqual([8, 6]);
		r.rows[0].end = '2026-12-05T17:00';
		const ok = await r.save(null, async () => {});
		expect(ok).toBe(true);
		expect(createBlock).not.toHaveBeenCalled();
		expect(updateBlock).toHaveBeenCalledWith(8, {
			started_at: '2026-12-05T15:30:00.000Z',
			ended_at: '2026-12-05T16:00:00.000Z',
		});
	});
});
