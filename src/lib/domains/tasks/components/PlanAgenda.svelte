<script lang="ts">
	import Icon from '$lib/shared/components/Icon.svelte';
	import { endHHmm, formatTime, isoToHHmm } from '$lib/shared/utils/datetime';
	import { PlanBoard } from '$lib/domains/tasks/planBoard.svelte';
	import type { PlanDraft } from '$lib/domains/tasks/planDraft.svelte';
	import {
		HOUR_MS,
		agendaRange,
		blockSpan,
		conflictIds,
		dragSpan,
		hourMarks,
		layoutLanes,
		mergeCandidate,
		sameSpan,
		splitPoint,
		type AgendaDragMode,
		type AgendaRange,
		type Span,
	} from '$lib/domains/tasks/utils/planAgenda';
	import type { PlanBlockResponse } from '$lib/domains/tasks/types/Plan.types';

	interface Props {
		board: PlanBoard;
		/** Unsaved edits; owned by the section so the editor can add to it too. */
		draft: PlanDraft;
		onedit: (b: PlanBlockResponse) => void;
		/** Start the timer on the block's task. */
		onstarttimer: (b: PlanBlockResponse) => Promise<void> | void;
		/** Move the running timer onto the block's task. */
		onassign: (b: PlanBlockResponse) => Promise<void> | void;
		/** Stop the running timer and start one on the block's task. */
		onstopandstart: (b: PlanBlockResponse) => Promise<void> | void;
		isTimerRunning: boolean;
	}

	let { board, draft, onedit, onstarttimer, onassign, onstopandstart, isTimerRunning }: Props =
		$props();

	const HOUR_PX = 56;
	/** Pointer travel before a press on a block counts as a move rather than a click. */
	const MOVE_THRESHOLD_PX = 4;

	// Drags only change the draft; nothing reaches the API until Save.

	const serverBlocks = $derived(board.data?.blocks ?? []);

	interface Drag {
		id: number;
		mode: AgendaDragMode;
		originY: number;
		origin: Span;
		/** The grid is frozen for the whole drag — recomputing it mid-drag would shift the
		 *  pixel origin under the pointer. */
		range: AgendaRange;
		value: Span;
		moved: boolean;
	}

	let drag = $state<Drag | null>(null);
	let busy = $state(false);
	/** Releasing an edge fires a click on the block (the handle is inside it) — swallow it so
	 *  the editor does not open. */
	let swallowClick = false;

	/** What the grid shows: server times overridden by the draft, plus the draft's new blocks,
	 *  all overridden by a live drag. New blocks get a stand-in response so the template can
	 *  treat both alike. */
	const items = $derived(
		[
			...serverBlocks.map((b) => {
				const server = blockSpan(b);
				const drafted = draft.spanFor(b);
				return {
					block: b,
					span: drafted ?? server,
					server: server as Span | null,
					isNew: false,
					dirty: !sameSpan(drafted ?? server, server),
				};
			}),
			...draft.added.map((n) => ({
				block: standIn(n.id, n.fields, n.label, n.span),
				span: n.span,
				server: null,
				isNew: true,
				dirty: true,
			})),
		]
			.map((it) => (drag?.id === it.block.id && drag.moved ? { ...it, span: drag.value } : it))
			.sort((a, b) => a.span.startMs - b.span.startMs)
	);

	function standIn(
		id: number,
		fields: PlanDraft['added'][number]['fields'],
		label: string,
		span: Span
	): PlanBlockResponse {
		return {
			id,
			plan_date: '',
			started_at: new Date(span.startMs).toISOString(),
			ended_at: new Date(span.endMs).toISOString(),
			task_id: fields.task_id ?? null,
			task_name: fields.task_id ? label : null,
			label,
			note: fields.note ?? null,
			event_ref: null,
			event_name: null,
			commitment_id: null,
		};
	}

	const idSpans = $derived(items.map((it) => ({ id: it.block.id, ...it.span })));
	const conflicts = $derived(conflictIds(idSpans));

	/** The past is what was done, not what was planned: blocks that ended before now are left
	 *  out (unless they carry unsaved edits, which must stay reachable), and the one in
	 *  progress is drawn from now on. The block's real span still drives dragging and saving. */
	const planned = $derived(
		items
			.filter((it) => it.dirty || it.span.endMs > board.nowMs)
			.map((it) => ({
				...it,
				shownStartMs: Math.max(it.span.startMs, Math.min(board.nowMs, it.span.endMs)),
			}))
	);
	const lanes = $derived(
		layoutLanes(
			planned.map((it) => ({ id: it.block.id, startMs: it.shownStartMs, endMs: it.span.endMs }))
		)
	);

	/** Time actually logged today, each entry as a block at its real clock position. */
	const done = $derived(
		board.items.flatMap((it) =>
			it.kind === 'actual'
				? [
						{
							id: it.entryId,
							name: it.taskName,
							note: it.comment,
							running: it.running,
							span: {
								startMs: new Date(it.startedAt).getTime(),
								endMs: new Date(it.endedAt).getTime(),
							},
						},
					]
				: []
		)
	);
	const doneLanes = $derived(layoutLanes(done.map((d) => ({ id: d.id, ...d.span }))));
	const dirtyCount = $derived(items.filter((it) => it.dirty).length);

	const liveRange = $derived(
		agendaRange([...items.map((it) => it.span), ...done.map((d) => d.span)], board.nowMs)
	);
	const range = $derived(drag?.range ?? liveRange);
	const marks = $derived(hourMarks(range));

	function toPx(ms: number): number {
		return ((ms - range.startMs) / HOUR_MS) * HOUR_PX;
	}

	/** The block as the editor should see it: with its drafted times. */
	function withSpan(b: PlanBlockResponse, span: Span): PlanBlockResponse {
		return {
			...b,
			started_at: new Date(span.startMs).toISOString(),
			ended_at: new Date(span.endMs).toISOString(),
		};
	}

	// ── drag (edges resize, the body moves) ─────────────────────────────

	function beginDrag(e: PointerEvent, it: (typeof items)[number], mode: AgendaDragMode) {
		if (busy || e.button !== 0) return;
		e.stopPropagation();
		if (mode !== 'move') {
			// An edge is a drag from the first pixel; the body waits for the threshold so a
			// plain click still opens the editor.
			e.preventDefault();
			swallowClick = true;
		}
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		drag = {
			id: it.block.id,
			mode,
			originY: e.clientY,
			origin: it.span,
			range,
			value: it.span,
			moved: mode !== 'move',
		};
	}

	function moveDrag(e: PointerEvent) {
		if (!drag) return;
		const dy = e.clientY - drag.originY;
		if (!drag.moved) {
			if (Math.abs(dy) < MOVE_THRESHOLD_PX) return;
			drag.moved = true;
			swallowClick = true;
		}
		drag.value = dragSpan(drag.origin, drag.mode, (dy / HOUR_PX) * HOUR_MS, drag.range);
	}

	function endDrag() {
		releaseClick();
		if (!drag) return;
		const d = drag;
		drag = null;
		if (!d.moved || sameSpan(d.value, d.origin)) return;
		const b = serverBlocks.find((x) => x.id === d.id);
		draft.setSpan(d.id, d.value, b ? blockSpan(b) : null);
	}

	function cancelDrag() {
		releaseClick();
		drag = null;
	}

	/** The click (if any) follows pointerup synchronously; after that the flag must not linger
	 *  or it would eat the next real click. */
	function releaseClick() {
		setTimeout(() => (swallowClick = false));
	}

	async function run(action: () => Promise<void>) {
		busy = true;
		try {
			await action();
		} finally {
			busy = false;
		}
	}

	// ── save / discard ──────────────────────────────────────────────────

	function save() {
		run(async () => {
			await draft.save(
				() => board.data?.blocks ?? [],
				idSpans,
				() => board.refresh()
			);
		});
	}

	// ── context menu ────────────────────────────────────────────────────

	let menu = $state<{ x: number; y: number; id: number } | null>(null);
	let menuEl = $state<HTMLElement | null>(null);

	function openMenu(e: MouseEvent, id: number) {
		e.preventDefault();
		if (busy || drag) return;
		menu = { x: e.clientX, y: e.clientY, id };
	}

	function closeMenu() {
		menu = null;
	}

	// Keep the menu on screen: flip it left/up when it would spill past the viewport edge.
	$effect(() => {
		if (!menu || !menuEl) return;
		const r = menuEl.getBoundingClientRect();
		const x = Math.min(menu.x, window.innerWidth - r.width - 8);
		const y = Math.min(menu.y, window.innerHeight - r.height - 8);
		menuEl.style.left = `${Math.max(8, x)}px`;
		menuEl.style.top = `${Math.max(8, y)}px`;
	});

	function onWindowPointerDown(e: PointerEvent) {
		if (menu && menuEl && !menuEl.contains(e.target as Node)) closeMenu();
	}

	function onWindowKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			closeMenu();
			cancelDrag();
		}
	}

	const menuIndex = $derived(menu ? items.findIndex((it) => it.block.id === menu!.id) : -1);
	const menuItem = $derived(menuIndex === -1 ? null : items[menuIndex]);
	const menuMergeNext = $derived.by(() => {
		if (menuIndex === -1) return null;
		const next = mergeCandidate(
			items.map((it) => it.block),
			menuIndex
		);
		return next && !items[menuIndex + 1].isNew ? items[menuIndex + 1] : null;
	});
	/** Split and merge work on the server's times; with unsaved changes on either block they
	 *  would act on something the user no longer sees. */
	const menuLocked = $derived(!!menuItem?.dirty || !!menuMergeNext?.dirty);

	/** Snapshot the targets before closing: they are derived from `menu`, so reading them after
	 *  `closeMenu()` would give null. */
	function menuAction(
		action: (b: PlanBlockResponse, next: PlanBlockResponse | null) => Promise<void> | void
	) {
		const b = menuItem?.block ?? null;
		const next = menuMergeNext?.block ?? null;
		closeMenu();
		if (b) run(async () => action(b, next));
	}

	function editFromMenu() {
		const it = menuItem;
		closeMenu();
		if (it) edit(it);
	}

	async function deleteBlock(b: PlanBlockResponse) {
		if (!draft.isNew(b.id)) await board.deleteBlock(b);
		draft.remove(b.id);
	}

	/** New blocks have no server row yet, so there is nothing for the editor to PUT to. */
	function edit(it: (typeof items)[number]) {
		if (!it.isNew) onedit(withSpan(it.block, it.span));
	}
</script>

<svelte:window
	onpointerdown={onWindowPointerDown}
	onkeydown={onWindowKeydown}
	onscroll={closeMenu}
	onresize={closeMenu}
/>

<div class="plan-agenda" class:dragging={drag?.moved} class:busy>
	{#if dirtyCount > 0}
		<div class="plan-agenda-savebar" class:has-conflicts={conflicts.size > 0}>
			<span class="plan-agenda-savebar-text">
				{#if conflicts.size > 0}
					<Icon name="circle-exclamation" />
					{conflicts.size} blocks overlap
				{:else}
					{dirtyCount} unsaved {dirtyCount === 1 ? 'change' : 'changes'}
				{/if}
			</span>
			<button class="btn-outline btn-sm" onclick={() => draft.discard()} disabled={busy}
				>Discard</button
			>
			<button class="btn-primary btn-sm" onclick={save} disabled={busy || conflicts.size > 0}>
				<Icon name="check" /> Save
			</button>
		</div>
	{/if}

	<div class="plan-agenda-grid" style="height: {toPx(range.endMs)}px">
		{#each marks as m (m)}
			<div class="plan-agenda-hour" style="top: {toPx(m)}px">
				<span class="plan-agenda-hour-label">{isoToHHmm(m)}</span>
			</div>
		{/each}

		{#if board.nowMs >= range.startMs && board.nowMs <= range.endMs}
			<div class="plan-agenda-now" style="top: {toPx(board.nowMs)}px">
				<span class="plan-agenda-now-label">{isoToHHmm(board.nowMs)}</span>
			</div>
		{/if}

		{#each done as d (d.id)}
			{@const heightPx = toPx(d.span.endMs) - toPx(d.span.startMs)}
			{@const lane = doneLanes.get(d.id) ?? { lane: 0, lanes: 1 }}
			<div
				class="plan-agenda-block plan-agenda-done"
				class:plan-agenda-running={d.running}
				class:plan-agenda-short={heightPx < 34}
				style="top: {toPx(
					d.span.startMs
				)}px; height: {heightPx}px; --lane: {lane.lane}; --lanes: {lane.lanes}"
			>
				<div class="plan-agenda-body">
					<span class="plan-agenda-name">{d.name}</span>
					<span class="plan-agenda-time">
						{isoToHHmm(d.span.startMs)}–{isoToHHmm(d.span.endMs)} · {formatTime(
							(d.span.endMs - d.span.startMs) / 1000
						)}
					</span>
					{#if d.note}<span class="plan-agenda-note">{d.note}</span>{/if}
				</div>
			</div>
		{/each}

		{#each planned as it (it.block.id)}
			{@const b = it.block}
			{@const span = it.span}
			{@const heightPx = toPx(span.endMs) - toPx(it.shownStartMs)}
			{@const lane = lanes.get(b.id) ?? { lane: 0, lanes: 1 }}
			<div
				class="plan-agenda-block"
				class:plan-agenda-free={b.task_id === null}
				class:plan-agenda-current={board.currentBlock?.id === b.id && !it.dirty}
				class:plan-agenda-past={span.endMs <= board.nowMs}
				class:plan-agenda-finished={PlanBoard.isFinished(b)}
				class:plan-agenda-short={heightPx < 34}
				class:plan-agenda-dirty={it.dirty}
				class:plan-agenda-new={it.isNew}
				class:plan-agenda-conflict={conflicts.has(b.id)}
				class:plan-agenda-active={drag?.id === b.id || menu?.id === b.id}
				style="top: {toPx(
					it.shownStartMs
				)}px; height: {heightPx}px; --lane: {lane.lane}; --lanes: {lane.lanes}"
				role="button"
				tabindex="0"
				onpointerdown={(e) => beginDrag(e, it, 'move')}
				onpointermove={moveDrag}
				onpointerup={endDrag}
				onpointercancel={cancelDrag}
				onclick={() => {
					if (swallowClick) swallowClick = false;
					else edit(it);
				}}
				onkeydown={(e) => {
					if (e.key === 'Enter') edit(it);
				}}
				oncontextmenu={(e) => openMenu(e, b.id)}
			>
				<div
					class="plan-agenda-handle plan-agenda-handle-start"
					aria-hidden="true"
					onpointerdown={(e) => beginDrag(e, it, 'start')}
					onpointermove={moveDrag}
					onpointerup={endDrag}
					onpointercancel={cancelDrag}
				></div>
				<div class="plan-agenda-body">
					<span class="plan-agenda-name">
						{#if b.event_name}<span class="plan-agenda-event" title="Linked to “{b.event_name}”"
								><Icon name="calendar" /></span
							>{/if}{b.label}
					</span>
					<span class="plan-agenda-time">
						{isoToHHmm(span.startMs)}–{endHHmm(span.startMs, span.endMs)} · {formatTime(
							(span.endMs - span.startMs) / 1000
						)}
					</span>
					{#if b.note}<span class="plan-agenda-note">{b.note}</span>{/if}
				</div>
				<div
					class="plan-agenda-handle plan-agenda-handle-end"
					aria-hidden="true"
					onpointerdown={(e) => beginDrag(e, it, 'end')}
					onpointermove={moveDrag}
					onpointerup={endDrag}
					onpointercancel={cancelDrag}
				></div>
			</div>
		{/each}
	</div>
</div>

{#if menu && menuItem}
	<div
		class="plan-agenda-menu"
		role="menu"
		bind:this={menuEl}
		style="left: {menu.x}px; top: {menu.y}px"
	>
		{#if !menuItem.isNew && menuItem.block.task_id !== null && !PlanBoard.isFinished(menuItem.block)}
			{#if isTimerRunning}
				<button role="menuitem" onclick={() => menuAction(onassign)}>
					<Icon name="arrow-right" /> Assign
				</button>
				<button role="menuitem" onclick={() => menuAction(onstopandstart)}>
					<Icon name="play" />
					{menuItem.block.task_type === 'recurring' ? 'Renew & start' : 'Stop & start'}
				</button>
			{:else}
				<button role="menuitem" onclick={() => menuAction(onstarttimer)}>
					<Icon name="play" /> Start timer
				</button>
			{/if}
		{/if}
		{#if !menuItem.isNew}
			<button role="menuitem" onclick={editFromMenu}>
				<Icon name="pen" /> Edit
			</button>
			<button
				role="menuitem"
				disabled={menuLocked || splitPoint(menuItem.block) === null}
				title={menuLocked ? 'Save or discard your changes first' : undefined}
				onclick={() => menuAction((b) => board.splitBlock(b))}
			>
				<Icon name="compress" /> Split in two
			</button>
			{#if menuMergeNext}
				<button
					role="menuitem"
					disabled={menuLocked}
					title={menuLocked ? 'Save or discard your changes first' : undefined}
					onclick={() => menuAction((b, next) => (next ? board.mergeBlocks(b, next) : undefined))}
				>
					<Icon name="expand" /> Merge with next
				</button>
			{/if}
		{/if}
		<button role="menuitem" class="plan-agenda-menu-danger" onclick={() => menuAction(deleteBlock)}>
			<Icon name="trash" />
			{menuItem.isNew ? 'Remove' : 'Delete'}
		</button>
	</div>
{/if}
