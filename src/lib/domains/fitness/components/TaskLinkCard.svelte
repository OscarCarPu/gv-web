<script lang="ts">
	import Icon from '$shared/components/Icon.svelte';
	import type { FitnessBoard } from '../fitnessBoard.svelte';

	let { board }: { board: FitnessBoard } = $props();
	const task = $derived(board.overview.task);
</script>

<div class="fitness-task-link fitness-order-task">
	<div class="fitness-task-info">
		<span class="detail-info-label">Linked task</span>
		{#if task}
			<span class="fitness-task-name">
				{task.name}
				<span class="status-badge {task.task_type}">{task.task_type}</span>
			</span>
			<span class="money-tile-sub">every logged session is linked to it</span>
		{:else}
			<span class="money-tile-sub">None — sessions are logged without a task</span>
		{/if}
	</div>
	<button class="btn-icon" title="Change linked task" onclick={() => board.openTaskSheet()}>
		<Icon name="pen" />
	</button>
</div>
