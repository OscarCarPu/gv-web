<script lang="ts">
	import BottomSheet from '$lib/shared/components/BottomSheet.svelte';
	import Icon from '$lib/shared/components/Icon.svelte';
	import { EventForm } from '$lib/domains/calendar/forms/eventForm.svelte';
	import PlanTaskPicker from '$lib/domains/calendar/components/PlanTaskPicker.svelte';
	import { planApi } from '$lib/domains/tasks/api/plan.api';
	import { addToast } from '$lib/shared/stores/toast.svelte';
	import { formatRange } from '$lib/domains/calendar/utils/datetime';
	import { hoursDiffer, type PlanTaskChoice } from '$lib/domains/calendar/utils/eventPlan';
	import type { CalendarEvent } from '$lib/domains/calendar/types/Calendar.types';
	import type { PlanBlockResponse } from '$lib/domains/tasks/types/Plan.types';

	interface Props {
		open: boolean;
		onclose: () => void;
		event?: CalendarEvent | null;
		/** Pre-fills the date of a new event when it was started from a day or an hour slot. */
		day?: Date | null;
		refresh: () => Promise<void>;
		/** The plan block linked to this event, if any. */
		linked?: PlanBlockResponse | null;
		/** Unlinked blocks sharing time with the event, offered to link. */
		candidates?: PlanBlockResponse[];
		/** Open the plan sheet: to create a plan, or to edit the linked one. */
		onplan?: () => void;
		onplanoverlap?: (event: CalendarEvent, choice: PlanTaskChoice) => void;
	}

	let {
		open,
		onclose,
		event = null,
		day = null,
		refresh,
		linked = null,
		candidates = [],
		onplan,
		onplanoverlap,
	}: Props = $props();

	const form = new EventForm({
		onclose: () => onclose(),
		refresh: () => refresh(),
		onplanoverlap: (e, choice) => onplanoverlap?.(e, choice),
	});

	let linking = $state(false);
	let busy = $state(false);

	$effect(() => {
		if (open) linking = false;
	});

	async function setLink(block: PlanBlockResponse, link: boolean) {
		if (!event || busy) return;
		busy = true;
		try {
			await planApi.updateBlock(
				block.id,
				link ? { event_ref: String(event.id) } : { clear_event_ref: true }
			);
			addToast(link ? 'Block linked' : 'Block unlinked');
			linking = false;
			await refresh();
		} catch (e) {
			addToast(e instanceof Error ? e.message : 'Something went wrong', 'error');
		} finally {
			busy = false;
		}
	}

	$effect(() => {
		if (open) form.reset(event, day ?? undefined);
	});
</script>

<BottomSheet {open} {onclose} constrained>
	<h3 class="modal-title">{form.isEdit ? 'Edit event' : 'New event'}</h3>

	<div class="detail-form">
		<div class="detail-field">
			<label for="cal-name">Name</label>
			<input
				id="cal-name"
				type="text"
				bind:value={form.name}
				class:field-error={form.nameError}
				oninput={() => (form.nameError = false)}
				placeholder="Dentist"
			/>
		</div>

		<div class="detail-inline-row">
			<div class="detail-field flex-1">
				<label for="cal-start">Starts</label>
				<input
					id="cal-start"
					type="datetime-local"
					bind:value={form.startTime}
					class:field-error={form.timeError}
					oninput={() => (form.timeError = false)}
				/>
			</div>
			<div class="detail-field flex-1">
				<label for="cal-end">Ends</label>
				<input
					id="cal-end"
					type="datetime-local"
					bind:value={form.endTime}
					class:field-error={form.timeError}
					oninput={() => (form.timeError = false)}
				/>
			</div>
		</div>

		{#if !form.isEdit}
			<label class="cal-switch">
				<input type="checkbox" bind:checked={form.withPlan} />
				Create a linked plan
			</label>
			{#if form.withPlan}
				<PlanTaskPicker
					bind:mode={form.planTaskMode}
					bind:taskId={form.planTaskId}
					bind:newTaskName={form.planNewTaskName}
					idPrefix="cal-plan"
				/>
				<span class="cal-hint">The plan takes the event's hours and follows it when it moves.</span>
			{/if}
		{:else if event}
			<div class="cal-plan-section">
				<span class="cal-label">Plan</span>
				{#if linked}
					<div class="cal-plan-card">
						<div class="cal-plan-card-body">
							<span class="cal-plan-card-name">
								<Icon name="calendar" />
								{linked.task_name || linked.label}
							</span>
							<span class="cal-plan-card-time">
								{formatRange(linked.started_at, linked.ended_at)}
							</span>
							{#if hoursDiffer(linked, event)}
								<span class="cal-plan-card-warn">
									<Icon name="circle-exclamation" /> Different hours from the event
								</span>
							{/if}
						</div>
						<div class="cal-plan-card-actions">
							<button
								type="button"
								class="cal-btn"
								data-action="edit-plan"
								onclick={() => onplan?.()}
								disabled={busy}><Icon name="pen" /> Edit</button
							>
							<button
								type="button"
								class="cal-btn"
								data-action="unlink-plan"
								onclick={() => setLink(linked, false)}
								disabled={busy}>Unlink</button
							>
						</div>
					</div>
				{:else if linking}
					<div class="cal-plan-candidates">
						{#each candidates as c (c.id)}
							<button
								type="button"
								class="cal-plan-candidate"
								onclick={() => setLink(c, true)}
								disabled={busy}
							>
								<span class="cal-plan-card-name">{c.task_name || c.label}</span>
								<span class="cal-plan-card-time">{formatRange(c.started_at, c.ended_at)}</span>
							</button>
						{/each}
						<button type="button" class="cal-link-btn" onclick={() => (linking = false)}>
							Cancel
						</button>
					</div>
				{:else}
					<span class="cal-hint">No plan block is linked to this event.</span>
					<div class="cal-plan-card-actions">
						<button
							type="button"
							class="cal-btn"
							data-action="create-plan"
							onclick={() => onplan?.()}
						>
							<Icon name="plus" /> Create plan
						</button>
						{#if candidates.length > 0}
							<button
								type="button"
								class="cal-btn"
								data-action="link-plan"
								onclick={() => (linking = true)}
							>
								Link existing block ({candidates.length})
							</button>
						{/if}
					</div>
				{/if}
			</div>
		{/if}
	</div>

	<div class="detail-actions">
		<button class="btn-primary" onclick={() => form.save()} disabled={form.saving}>
			{form.saving ? 'Saving…' : form.isEdit ? 'Save' : 'Create'}
		</button>
		{#if form.isEdit}
			<button
				class="btn-danger"
				onclick={() => form.remove()}
				disabled={form.deleting}
				title="Delete"
			>
				<Icon name="trash" />
				{form.deleting ? 'Deleting…' : 'Delete'}
			</button>
		{/if}
	</div>
</BottomSheet>
