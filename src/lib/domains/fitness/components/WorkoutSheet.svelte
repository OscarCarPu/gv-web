<script lang="ts">
	import BottomSheet from '$shared/components/BottomSheet.svelte';
	import { toLocalDateString } from '$shared/utils/datetime';
	import { ROUTINE_IDS, ROUTINES, type RoutineId } from '../routines';
	import type { FitnessBoard } from '../fitnessBoard.svelte';

	let { board }: { board: FitnessBoard } = $props();

	let date = $state('');
	let routine = $state<RoutineId>('A');
	let comment = $state('');

	$effect(() => {
		if (board.workoutSheetOpen) {
			date = toLocalDateString();
			routine = board.routine;
			comment = '';
		}
	});

	function save() {
		if (date) board.addWorkout(date, routine, comment.trim());
	}
</script>

<BottomSheet
	open={board.workoutSheetOpen}
	onclose={() => (board.workoutSheetOpen = false)}
	constrained
>
	<h3 class="modal-title">Log session</h3>
	<div class="create-mode-toggle">
		{#each ROUTINE_IDS as id (id)}
			<button class:active={routine === id} onclick={() => (routine = id)}>{id}</button>
		{/each}
	</div>
	<p class="money-tile-sub fitness-sheet-sub">{ROUTINES[routine].focus}</p>
	<div class="detail-form">
		<div class="detail-field">
			<label for="fitness-workout-date">Date</label>
			<input id="fitness-workout-date" type="date" bind:value={date} max={toLocalDateString()} />
		</div>
		<div class="detail-field">
			<label for="fitness-workout-comment">Comment</label>
			<input
				id="fitness-workout-comment"
				type="text"
				placeholder="Optional"
				bind:value={comment}
				onkeydown={(e) => e.key === 'Enter' && save()}
			/>
		</div>
		{#if board.overview.task}
			<span class="money-tile-sub">Linked to “{board.overview.task.name}”.</span>
		{/if}
		<div class="detail-actions">
			<button class="btn-primary" onclick={save} disabled={!date || board.saving}>Save</button>
		</div>
	</div>
</BottomSheet>
