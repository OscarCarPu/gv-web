<script lang="ts">
	import Modal from '$lib/shared/components/Modal.svelte';
	import Icon from '$lib/shared/components/Icon.svelte';
	import { tasksApi } from '$lib/domains/tasks/api/tasks.api';
	import { planApi } from '$lib/domains/tasks/api/plan.api';
	import { addToast } from '$lib/shared/stores/toast.svelte';
	import {
		dayOffset,
		hhmmToISO,
		isoToHHmm,
		isoToLocalInput,
		toLocalDateString,
		formatDueDay,
	} from '$lib/shared/utils/datetime';
	import type { TaskListItem } from '$lib/domains/tasks/types/Task.types';
	import { groupTasksByProject } from '$lib/domains/tasks/utils/taskGroups';
	import type {
		CreatePlanBlockRequest,
		PlanBlockResponse,
	} from '$lib/domains/tasks/types/Plan.types';

	interface Props {
		open: boolean;
		block?: PlanBlockResponse | null;
		/** Day (local `YYYY-MM-DD`) a *new* block lands on; ignored when editing — an edited
		 *  block keeps its own day. Defaults to today. */
		date?: string;
		onclose: () => void;
		onsaved: () => void;
		/** When set, a *new* block the API refuses for overlapping is handed here (with the
		 *  name to show for it) instead of failing, so it can be placed by hand in the agenda. */
		onoverlap?: (payload: CreatePlanBlockRequest, label: string) => void;
	}

	let { open, block = null, date, onclose, onsaved, onoverlap }: Props = $props();

	/** The day times in this form are anchored to: the block's own day when editing, otherwise
	 *  the day passed in (or today). */
	function anchorDate(): string {
		return block ? block.plan_date.slice(0, 10) : (date ?? toLocalDateString());
	}

	let tasks = $state<TaskListItem[]>([]);
	let mode = $state<'task' | 'free'>('task');
	let taskId = $state<number | null>(null);
	let label = $state('');
	let startTime = $state('09:00');
	let endTime = $state('10:00');
	let note = $state('');
	let saving = $state(false);
	/** Unlink the block from its calendar event on save. */
	let unlink = $state(false);
	/** Whole date-times instead of hours on one day: for blocks that span several days. */
	let multiDay = $state(false);
	/** `YYYY-MM-DDTHH:MM`, used while `multiDay`. */
	let startAt = $state('');
	let endAt = $state('');

	$effect(() => {
		if (!open) return;
		unlink = false;
		tasksApi.listTasksFast().then((t) => (tasks = t));
		if (block) {
			mode = block.task_id !== null ? 'task' : 'free';
			taskId = block.task_id;
			label = block.label;
			startTime = isoToHHmm(block.started_at);
			endTime = isoToHHmm(block.ended_at);
			startAt = isoToLocalInput(block.started_at);
			endAt = isoToLocalInput(block.ended_at);
			// Ending at the next midnight still fits the one-day form.
			const days = dayOffset(block.started_at, block.ended_at);
			multiDay = days > 1 || (days === 1 && endTime !== '00:00');
			note = block.note ?? '';
		} else {
			mode = 'task';
			taskId = null;
			label = '';
			startTime = defaultStart();
			endTime = defaultEnd();
			multiDay = false;
			note = '';
		}
	});

	/** Carry the times across when switching between the one-day and several-days inputs. */
	function syncMultiDay() {
		const day = anchorDate();
		if (multiDay) {
			startAt = isoToLocalInput(hhmmToISO(startTime, false, day));
			endAt = isoToLocalInput(hhmmToISO(endTime, true, day));
		} else if (startAt && endAt) {
			startTime = isoToHHmm(new Date(startAt));
			endTime = isoToHHmm(new Date(endAt));
		}
	}

	function defaultStart(): string {
		const d = new Date();
		const h = String(d.getHours()).padStart(2, '0');
		return `${h}:00`;
	}

	function defaultEnd(): string {
		const d = new Date();
		const h = String((d.getHours() + 1) % 24).padStart(2, '0');
		return `${h}:00`;
	}

	const grouped = $derived(groupTasksByProject(tasks));

	async function remove() {
		if (!block || saving) return;
		saving = true;
		try {
			await planApi.deleteBlock(block.id);
			onsaved();
			onclose();
		} catch (e: unknown) {
			addToast(e instanceof Error ? e.message : 'Error deleting', 'error');
		} finally {
			saving = false;
		}
	}

	async function save() {
		if (saving) return;

		const day = anchorDate();
		if (multiDay && (!startAt || !endAt)) {
			addToast('Set when it starts and ends', 'error');
			return;
		}
		const startedAt = multiDay ? new Date(startAt).toISOString() : hhmmToISO(startTime, false, day);
		const endedAt = multiDay ? new Date(endAt).toISOString() : hhmmToISO(endTime, true, day);
		if (new Date(endedAt) <= new Date(startedAt)) {
			addToast('End time must be after start time', 'error');
			return;
		}

		if (mode === 'task' && taskId === null) {
			addToast('Choose a task or switch to free time', 'error');
			return;
		}
		if (mode === 'free' && label.trim() === '') {
			addToast('Describe what you will do during free time', 'error');
			return;
		}

		saving = true;
		try {
			if (block) {
				await planApi.updateBlock(block.id, {
					started_at: startedAt,
					ended_at: endedAt,
					task_id: mode === 'task' ? taskId! : undefined,
					clear_task: mode === 'free',
					label: label.trim() || undefined,
					note: note.trim() ? note.trim() : undefined,
					clear_note: note.trim() === '',
					clear_event_ref: unlink || undefined,
				});
			} else {
				const payload: CreatePlanBlockRequest = {
					started_at: startedAt,
					ended_at: endedAt,
					task_id: mode === 'task' ? taskId : null,
					label: label.trim() || null,
					note: note.trim() || null,
				};
				try {
					await planApi.createBlock(payload);
				} catch (e: unknown) {
					if (!onoverlap || !(e instanceof Error) || !e.message.includes('overlaps')) throw e;
					const taskName = tasks.find((t) => t.id === taskId)?.name;
					onoverlap(payload, mode === 'task' ? (taskName ?? 'Task') : label.trim());
					onclose();
					return;
				}
			}
			onsaved();
			onclose();
		} catch (e: unknown) {
			const msg = e instanceof Error ? e.message : 'Error saving';
			addToast(msg, 'error');
		} finally {
			saving = false;
		}
	}
</script>

<Modal {open} {onclose}>
	<div class="plan-editor">
		<h3 class="plan-editor-title">{block ? 'Edit block' : 'New block'}</h3>
		<p class="plan-editor-date">{formatDueDay(`${anchorDate()}T00:00:00`)}</p>
		{#if block?.commitment_id !== null && block?.commitment_id !== undefined}
			<span class="plan-editor-hint"
				>Repeats every week. Changes and deleting here apply to this day only.</span
			>
		{/if}

		{#if block?.event_ref}
			<div class="plan-editor-event" class:unlinked={unlink}>
				<Icon name="calendar" />
				<span class="plan-editor-event-name">
					{unlink ? 'Unlinked from' : 'Linked to'} “{block.event_name ?? 'calendar event'}”
				</span>
				<button type="button" class="plan-editor-event-btn" onclick={() => (unlink = !unlink)}>
					{unlink ? 'Undo' : 'Unlink'}
				</button>
			</div>
			{#if !unlink}
				<span class="plan-editor-hint">Moving the event in the calendar moves this block.</span>
			{/if}
		{/if}

		<div class="plan-editor-mode">
			<button class:active={mode === 'task'} onclick={() => (mode = 'task')}>Task</button>
			<button class:active={mode === 'free'} onclick={() => (mode = 'free')}>Free time</button>
		</div>

		<div class="plan-editor-times">
			{#if multiDay}
				<label>
					<span class="text-text-muted text-sm">From</span>
					<input type="datetime-local" bind:value={startAt} />
				</label>
				<label>
					<span class="text-text-muted text-sm">Until</span>
					<input type="datetime-local" bind:value={endAt} />
				</label>
			{:else}
				<label>
					<span class="text-text-muted text-sm">From</span>
					<input type="time" bind:value={startTime} />
				</label>
				<label>
					<span class="text-text-muted text-sm">Until</span>
					<input type="time" bind:value={endTime} />
				</label>
			{/if}
		</div>
		<label class="plan-editor-multiday">
			<input type="checkbox" bind:checked={multiDay} onchange={syncMultiDay} />
			Spans several days
		</label>

		{#if mode === 'task'}
			<label class="detail-field">
				<span class="text-text-muted text-sm font-medium">Task</span>
				<select
					bind:value={taskId}
					onchange={(e) => {
						const id = Number((e.target as HTMLSelectElement).value);
						const t = tasks.find((x) => x.id === id);
						if (t) label = t.name;
					}}
				>
					<option value={null}>Select a task...</option>
					{#each grouped as g (g.projectId)}
						<optgroup label={g.label}>
							{#each g.tasks as t (t.id)}
								<option value={t.id}>{t.name}</option>
							{/each}
						</optgroup>
					{/each}
				</select>
			</label>

			<label class="detail-field">
				<span class="text-text-muted text-sm font-medium">Label (optional)</span>
				<input type="text" bind:value={label} placeholder="Defaults to the task name" />
			</label>
		{:else}
			<label class="detail-field">
				<span class="text-text-muted text-sm font-medium">What you will do</span>
				<input type="text" bind:value={label} placeholder="lunch, walk, gym..." />
			</label>
		{/if}

		<label class="detail-field">
			<span class="text-text-muted text-sm font-medium">Note (optional)</span>
			<textarea bind:value={note} rows="2"></textarea>
		</label>

		<div class="plan-editor-actions">
			{#if block}
				<button class="btn-danger plan-editor-delete" onclick={remove} disabled={saving}>
					<Icon name="trash" /> Delete
				</button>
			{/if}
			<button class="btn-outline" onclick={onclose} disabled={saving}>Cancel</button>
			<button class="btn-primary" onclick={save} disabled={saving}>
				{block ? 'Save' : 'Create'}
			</button>
		</div>
	</div>
</Modal>
