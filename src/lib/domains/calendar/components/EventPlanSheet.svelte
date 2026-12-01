<script lang="ts">
	import { untrack } from 'svelte';
	import BottomSheet from '$lib/shared/components/BottomSheet.svelte';
	import Icon from '$lib/shared/components/Icon.svelte';
	import { addToast } from '$lib/shared/stores/toast.svelte';
	import { calendarApi } from '$lib/domains/calendar/api/calendar.api';
	import { planApi } from '$lib/domains/tasks/api/plan.api';
	import {
		localInputToISO,
		isoToLocalInput,
		formatRange,
	} from '$lib/domains/calendar/utils/datetime';
	import {
		eventBlockFields,
		isOverlapError,
		planTaskChoiceValid,
		resolvePlanTask,
		type PlanTaskChoice,
		type PlanTaskMode,
	} from '$lib/domains/calendar/utils/eventPlan';
	import {
		EventPlanResolver,
		NEW_BLOCK_ID,
	} from '$lib/domains/calendar/forms/eventPlanResolver.svelte';
	import PlanTaskPicker from '$lib/domains/calendar/components/PlanTaskPicker.svelte';
	import type { CalendarEvent } from '$lib/domains/calendar/types/Calendar.types';
	import type {
		PlanBlockResponse,
		UpdatePlanBlockRequest,
	} from '$lib/domains/tasks/types/Plan.types';

	interface Props {
		open: boolean;
		onclose: () => void;
		event: CalendarEvent | null;
		/** The block already linked to the event: the sheet edits it. Null creates one. */
		block?: PlanBlockResponse | null;
		/** Plan blocks loaded in the calendar, to find what a refused block runs into. */
		blocks: PlanBlockResponse[];
		refresh: () => Promise<void>;
		/** Pre-selects the task, when it was already chosen while creating the event. */
		initialChoice?: PlanTaskChoice | null;
		/** Open straight on the overlap step: the plan was just refused while creating the
		 *  event. */
		resolveOnOpen?: boolean;
	}

	let {
		open,
		onclose,
		event,
		block = null,
		blocks,
		refresh,
		initialChoice = null,
		resolveOnOpen = false,
	}: Props = $props();

	let taskMode = $state<PlanTaskMode>('none');
	let selectedTaskId = $state<number | null>(null);
	let newTaskName = $state('');
	let startedAt = $state('');
	let endedAt = $state('');
	let saving = $state(false);
	let timeError = $state(false);

	/** 'form' picks the task and times; 'resolve' settles the overlap the API refused. */
	let step = $state<'form' | 'resolve'>('form');
	/** The task, once resolved (a new one is created only once, before the first write). */
	let taskId = $state<number | null>(null);

	const resolver = new EventPlanResolver(() => blocks);
	/** The block being edited, fixed when the sheet opens: a refresh after creating one would
	 *  otherwise turn the sheet into an editor of the block it just made. */
	let editing = $state<PlanBlockResponse | null>(null);
	const isEdit = $derived(editing !== null);

	// Seed on opening only: later refreshes hand in new `blocks`/`block` objects, and re-seeding
	// then would throw away what is being edited.
	$effect(() => {
		if (open) untrack(seed);
	});

	function seed() {
		editing = block;
		if (!event) return;
		step = 'form';
		timeError = false;
		const choice: PlanTaskChoice = initialChoice ?? {
			mode: editing?.task_id ? 'existing' : 'none',
			taskId: editing?.task_id ?? null,
			newTaskName: '',
		};
		taskMode = choice.mode;
		selectedTaskId = choice.taskId;
		newTaskName = choice.newTaskName;
		startedAt = isoToLocalInput(editing?.started_at ?? event.start_time);
		endedAt = isoToLocalInput(editing?.ended_at ?? event.end_time);
		if (resolveOnOpen) {
			taskId = choice.mode === 'existing' ? choice.taskId : null;
			enterResolve(localInputToISO(startedAt), localInputToISO(endedAt));
		}
	}

	function useEventHours() {
		if (!event) return;
		startedAt = isoToLocalInput(event.start_time);
		endedAt = isoToLocalInput(event.end_time);
		timeError = false;
	}

	const differsFromEvent = $derived(
		!!event &&
			!!startedAt &&
			!!endedAt &&
			(startedAt !== isoToLocalInput(event.start_time) ||
				endedAt !== isoToLocalInput(event.end_time))
	);

	/** The task fields an edited block is written with. */
	function taskUpdate(): UpdatePlanBlockRequest {
		return taskId === null ? { clear_task: true } : { task_id: taskId };
	}

	function enterResolve(startIso: string, endIso: string) {
		if (!event) return;
		resolver.begin({
			id: editing?.id ?? NEW_BLOCK_ID,
			label: editing ? editing.task_name || editing.label : event.name || 'Event',
			span: { startMs: new Date(startIso).getTime(), endMs: new Date(endIso).getTime() },
		});
		step = 'resolve';
	}

	async function submit() {
		if (!event) return;
		if (!startedAt || !endedAt) {
			timeError = true;
			return;
		}
		const startIso = localInputToISO(startedAt);
		const endIso = localInputToISO(endedAt);
		if (new Date(endIso) <= new Date(startIso)) {
			timeError = true;
			return;
		}
		const choice = { mode: taskMode, taskId: selectedTaskId, newTaskName };
		if (!planTaskChoiceValid(choice)) {
			addToast(taskMode === 'new' ? 'Name the new task' : 'Choose a task', 'error');
			return;
		}

		saving = true;
		try {
			taskId = await resolvePlanTask(choice);
			// A task made here exists now: pick it, so going back and saving again reuses it.
			if (taskId !== null) {
				taskMode = 'existing';
				selectedTaskId = taskId;
			}
			try {
				if (editing) {
					await planApi.updateBlock(editing.id, {
						started_at: startIso,
						ended_at: endIso,
						...taskUpdate(),
					});
					addToast('Plan updated');
				} else {
					// A new plan takes the event along: the event moves to the plan's hours.
					await moveEventTo(startIso, endIso);
					await planApi.createBlock({
						...eventBlockFields(event, taskId),
						started_at: startIso,
						ended_at: endIso,
					});
					addToast('Plan created');
				}
			} catch (e) {
				if (!isOverlapError(e)) throw e;
				await refresh();
				enterResolve(startIso, endIso);
				return;
			}
			onclose();
			await refresh();
		} catch (e) {
			addToast(e instanceof Error ? e.message : 'Error saving plan', 'error');
		} finally {
			saving = false;
		}
	}

	async function moveEventTo(startIso: string, endIso: string) {
		if (!event) return;
		if (startIso !== event.start_time || endIso !== event.end_time) {
			await calendarApi.updateEvent(event.id, { start_time: startIso, end_time: endIso });
		}
	}

	async function saveResolved() {
		if (!event || !resolver.ready) return;
		saving = true;
		try {
			const span = resolver.primarySpan;
			if (!editing && span) {
				await moveEventTo(new Date(span.startMs).toISOString(), new Date(span.endMs).toISOString());
			}
			const ok = await resolver.save(editing ? null : eventBlockFields(event, taskId), refresh);
			if (!ok) return;
			if (editing) await planApi.updateBlock(editing.id, taskUpdate());
			addToast(editing ? 'Plan updated' : 'Plan created');
			onclose();
			await refresh();
		} catch (e) {
			addToast(e instanceof Error ? e.message : 'Error saving plan', 'error');
		} finally {
			saving = false;
		}
	}
</script>

<BottomSheet {open} {onclose} constrained>
	{#if step === 'form'}
		<h3 class="modal-title">{isEdit ? 'Edit plan' : 'Create plan'}</h3>

		<div class="detail-form">
			{#if open}
				<PlanTaskPicker
					bind:mode={taskMode}
					bind:taskId={selectedTaskId}
					bind:newTaskName
					idPrefix="plan-sheet"
				/>
			{/if}

			<div class="detail-inline-row">
				<div class="detail-field flex-1">
					<label for="plan-started">Starts</label>
					<input
						id="plan-started"
						type="datetime-local"
						bind:value={startedAt}
						class:field-error={timeError}
						oninput={() => (timeError = false)}
					/>
				</div>
				<div class="detail-field flex-1">
					<label for="plan-ended">Ends</label>
					<input
						id="plan-ended"
						type="datetime-local"
						bind:value={endedAt}
						class:field-error={timeError}
						oninput={() => (timeError = false)}
					/>
				</div>
			</div>

			{#if event}
				<div class="cal-plan-event">
					<Icon name="calendar" />
					<span>Event: {formatRange(event.start_time, event.end_time)}</span>
					{#if differsFromEvent}
						<button type="button" class="cal-link-btn" onclick={useEventHours}>
							Use event hours
						</button>
					{/if}
				</div>
				<span class="cal-hint">
					{isEdit
						? 'Changing the plan does not move the event; moving the event moves the plan.'
						: 'The event takes the plan’s hours, and the plan follows the event when it moves.'}
				</span>
			{/if}
		</div>

		<div class="detail-actions">
			<button class="btn-primary" onclick={submit} disabled={saving}>
				{saving ? 'Saving…' : isEdit ? 'Save' : 'Create plan'}
			</button>
		</div>
	{:else}
		<h3 class="modal-title">Make room for the plan</h3>
		<p class="cal-hint">
			It overlaps other blocks. Adjust the times or remove blocks until nothing is red, then save.
		</p>

		<div class="cal-resolve-list">
			{#each resolver.rows as row (row.id)}
				{@const conflict = resolver.conflicts.has(row.id) && !row.deleted}
				{@const invalid = resolver.invalid.has(row.id)}
				<div
					class="cal-resolve-row"
					class:primary={row.primary}
					class:conflict
					class:deleted={row.deleted}
				>
					<div class="cal-resolve-head">
						{#if row.primary}<Icon name="calendar" />{/if}
						<span class="cal-resolve-name">{row.label}</span>
						{#if row.primary}
							<span class="cal-resolve-tag">{isEdit ? 'this plan' : 'new'}</span>
						{/if}
						{#if conflict}
							<span class="cal-resolve-flag" title="Overlaps another block">
								<Icon name="circle-exclamation" />
							</span>
						{/if}
						{#if !row.primary}
							<button
								type="button"
								class="btn-icon"
								title={row.deleted ? 'Keep' : 'Delete on save'}
								aria-label={row.deleted ? 'Keep block' : 'Delete block on save'}
								onclick={() => resolver.toggleDelete(row.id)}
							>
								<Icon name={row.deleted ? 'rotate-left' : 'trash'} />
							</button>
						{/if}
					</div>
					{#if !row.deleted}
						<div class="detail-inline-row">
							<input
								type="datetime-local"
								aria-label="Starts"
								bind:value={row.start}
								class:field-error={invalid}
								oninput={() => resolver.pullConflicts()}
							/>
							<input
								type="datetime-local"
								aria-label="Ends"
								bind:value={row.end}
								class:field-error={invalid}
								oninput={() => resolver.pullConflicts()}
							/>
						</div>
					{/if}
				</div>
			{/each}
		</div>

		<div class="detail-actions">
			<button
				class="btn-outline"
				onclick={() => (step = 'form')}
				disabled={saving || resolveOnOpen}
			>
				Back
			</button>
			<button class="btn-primary" onclick={saveResolved} disabled={saving || !resolver.ready}>
				{saving
					? 'Saving…'
					: resolver.conflicts.size > 0
						? `${resolver.conflicts.size} blocks overlap`
						: 'Save'}
			</button>
		</div>
	{/if}
</BottomSheet>
