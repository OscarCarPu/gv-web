<script lang="ts">
	import BottomSheet from '$shared/components/BottomSheet.svelte';
	import type { FitnessBoard } from '../fitnessBoard.svelte';

	let { board }: { board: FitnessBoard } = $props();

	let selected = $state<number | null>(null);

	$effect(() => {
		if (board.taskSheetOpen) selected = board.overview.task?.id ?? null;
	});
</script>

<BottomSheet open={board.taskSheetOpen} onclose={() => (board.taskSheetOpen = false)} constrained>
	<h3 class="modal-title">Linked task</h3>
	<div class="detail-form">
		<div class="detail-field">
			<label for="fitness-task">Task</label>
			<select id="fitness-task" bind:value={selected}>
				<option value={null}>None</option>
				{#each board.taskOptions as t (t.id)}
					<option value={t.id}>{t.project_name ? `${t.project_name} / ` : ''}{t.name}</option>
				{/each}
			</select>
			<span class="money-tile-sub">
				New sessions are linked to this task; past sessions keep the task they were logged with.
			</span>
		</div>
		<div class="detail-actions">
			<button class="btn-primary" onclick={() => board.setTask(selected)} disabled={board.saving}
				>Save</button
			>
		</div>
	</div>
</BottomSheet>
