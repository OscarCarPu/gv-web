<script lang="ts">
	import BottomSheet from '$shared/components/BottomSheet.svelte';
	import { toLocalDateString } from '$shared/utils/datetime';
	import type { FitnessBoard } from '../fitnessBoard.svelte';

	let { board }: { board: FitnessBoard } = $props();

	let date = $state('');

	$effect(() => {
		if (board.workoutSheetOpen) date = toLocalDateString();
	});

	function save() {
		if (date) board.addWorkout(date);
	}
</script>

<BottomSheet
	open={board.workoutSheetOpen}
	onclose={() => (board.workoutSheetOpen = false)}
	constrained
>
	<h3 class="modal-title">Log session</h3>
	<div class="detail-form">
		<div class="detail-field">
			<label for="fitness-workout-date">Date</label>
			<input id="fitness-workout-date" type="date" bind:value={date} max={toLocalDateString()} />
		</div>
		{#if board.overview.task}
			<span class="money-tile-sub">Linked to “{board.overview.task.name}”.</span>
		{/if}
		<div class="detail-actions">
			<button class="btn-primary" onclick={save} disabled={!date || board.saving}>Save</button>
		</div>
	</div>
</BottomSheet>
