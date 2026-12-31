<script lang="ts">
	import BottomSheet from '$shared/components/BottomSheet.svelte';
	import type { FitnessBoard } from '../fitnessBoard.svelte';

	let { board }: { board: FitnessBoard } = $props();

	let selected = $state<number | null>(null);

	$effect(() => {
		if (board.habitSheet) selected = board.linkedHabit(board.habitSheet)?.id ?? null;
	});
</script>

<BottomSheet open={board.habitSheet !== null} onclose={() => (board.habitSheet = null)} constrained>
	<h3 class="modal-title">{board.habitSheet === 'weight' ? 'Weight habit' : 'Gym habit'}</h3>
	<div class="detail-form">
		<div class="detail-field">
			<label for="fitness-habit">Habit</label>
			<select id="fitness-habit" bind:value={selected}>
				<option value={null}>None</option>
				{#each board.habitOptions as h (h.id)}
					<option value={h.id}>{h.name}</option>
				{/each}
			</select>
			<span class="money-tile-sub">
				Follows every {board.habitSheet === 'weight' ? 'weigh-in' : 'session'}, past ones included.
			</span>
		</div>
		<div class="detail-actions">
			<button class="btn-primary" onclick={() => board.setHabit(selected)} disabled={board.saving}
				>Save</button
			>
		</div>
	</div>
</BottomSheet>
