import { planApi } from '$lib/domains/tasks/api/plan.api';
import { PlanDraft, type NewBlockFields } from '$lib/domains/tasks/planDraft.svelte';
import {
	blockSpan,
	conflictIds,
	sameSpan,
	type IdSpan,
	type Span,
} from '$lib/domains/tasks/utils/planAgenda';
import { isoToLocalInput, localInputToISO } from '$lib/domains/calendar/utils/datetime';
import type { PlanBlockResponse } from '$lib/domains/tasks/types/Plan.types';

/** The id the block being created goes by until the server gives it one. It matches the first
 *  id a fresh `PlanDraft` hands out, which is what `save` relies on. */
export const NEW_BLOCK_ID = -1;

export interface ResolverRow {
	id: number;
	label: string;
	/** `YYYY-MM-DDTHH:MM`, as the inputs edit them. */
	start: string;
	end: string;
	/** Times on the server; null for the block being created. */
	server: Span | null;
	/** The block the sheet is about (created or edited); the others are in its way. */
	primary: boolean;
	/** Marked for deletion on save. Only blocks in the way can be. */
	deleted: boolean;
}

interface ResolverApi {
	deleteBlock: (id: number) => Promise<unknown>;
}

/**
 * Settles a plan block the API refused for overlapping: the block and every block it runs into
 * are listed with editable times (whole instants, so multi-day blocks work), conflicts are
 * flagged as they are typed, and Save writes it all in one go with the agenda's draft, which
 * orders the writes so none of them overlaps on the way.
 */
export class EventPlanResolver {
	rows = $state<ResolverRow[]>([]);

	#blocks: () => PlanBlockResponse[];
	#api: ResolverApi;

	/** `blocks` reads the plan blocks currently loaded (the calendar's range). */
	constructor(blocks: () => PlanBlockResponse[], api: ResolverApi = planApi) {
		this.#blocks = blocks;
		this.#api = api;
	}

	/** Start with the primary block at `span` and pull in whatever it overlaps. */
	begin(primary: { id: number; label: string; span: Span }): void {
		const server = this.#blocks().find((b) => b.id === primary.id);
		this.rows = [
			{
				id: primary.id,
				label: primary.label,
				start: isoToLocalInput(new Date(primary.span.startMs).toISOString()),
				end: isoToLocalInput(new Date(primary.span.endMs).toISOString()),
				server: server ? blockSpan(server) : null,
				primary: true,
				deleted: false,
			},
		];
		this.pullConflicts();
	}

	/** The row's times, or null while they do not make a valid range. */
	static span(row: ResolverRow): Span | null {
		if (!row.start || !row.end) return null;
		const startMs = new Date(localInputToISO(row.start)).getTime();
		const endMs = new Date(localInputToISO(row.end)).getTime();
		if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return null;
		return { startMs, endMs };
	}

	/** Every block as it would be after saving: rows override the server, deleted ones drop. */
	target = $derived.by((): IdSpan[] => {
		const byId = new Map(this.rows.map((r) => [r.id, r]));
		const out: IdSpan[] = [];
		for (const b of this.#blocks()) {
			const row = byId.get(b.id);
			if (row?.deleted) continue;
			const span = (row && EventPlanResolver.span(row)) ?? blockSpan(b);
			out.push({ id: b.id, ...span });
		}
		const primary = this.rows.find((r) => r.primary && r.server === null);
		const span = primary && EventPlanResolver.span(primary);
		if (primary && span) out.push({ id: primary.id, ...span });
		return out;
	});

	conflicts = $derived(conflictIds(this.target));

	invalid = $derived(
		new Set(this.rows.filter((r) => !r.deleted && !EventPlanResolver.span(r)).map((r) => r.id))
	);

	ready = $derived(this.conflicts.size === 0 && this.invalid.size === 0);

	/** Add a row for every loaded block that now clashes and is not listed yet, so moving one
	 *  block onto another brings that one in too. Rows already listed stay, even once clear. */
	pullConflicts(): void {
		const listed = new Set(this.rows.map((r) => r.id));
		for (const b of this.#blocks()) {
			if (listed.has(b.id) || !this.conflicts.has(b.id)) continue;
			this.rows.push({
				id: b.id,
				label: b.task_name || b.label,
				start: isoToLocalInput(b.started_at),
				end: isoToLocalInput(b.ended_at),
				server: blockSpan(b),
				primary: false,
				deleted: false,
			});
		}
	}

	toggleDelete(id: number): void {
		const row = this.rows.find((r) => r.id === id);
		if (row && !row.primary) row.deleted = !row.deleted;
		this.pullConflicts();
	}

	/** The primary block's times as typed, or null when invalid. */
	get primarySpan(): Span | null {
		const row = this.rows.find((r) => r.primary);
		return row ? EventPlanResolver.span(row) : null;
	}

	/**
	 * Delete what was marked, then write the new times (and create the primary block with
	 * `createFields` when it is new). Returns whether everything went through; errors are
	 * toasted by the draft.
	 */
	async save(createFields: NewBlockFields | null, refresh: () => Promise<void>): Promise<boolean> {
		if (!this.ready) return false;
		const deleted = new Set(this.rows.filter((r) => r.deleted).map((r) => r.id));
		for (const id of deleted) await this.#api.deleteBlock(id);

		const draft = new PlanDraft();
		for (const row of this.rows) {
			const span = EventPlanResolver.span(row);
			if (row.deleted || !span) continue;
			if (row.server === null) {
				if (createFields) draft.addNew(createFields, row.label, span);
			} else if (!sameSpan(span, row.server)) {
				draft.setSpan(row.id, span, row.server);
			}
		}
		const target = this.target;
		return draft.save(() => this.#blocks().filter((b) => !deleted.has(b.id)), target, refresh);
	}
}
