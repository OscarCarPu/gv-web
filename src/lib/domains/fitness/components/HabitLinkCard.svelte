<script lang="ts">
	import Icon from '$shared/components/Icon.svelte';
	import type { FitnessBoard } from '../fitnessBoard.svelte';
	import type { HabitLink } from '../types/Fitness.types';

	let { board, link }: { board: FitnessBoard; link: HabitLink } = $props();
	const habit = $derived(board.linkedHabit(link));
	const label = $derived(link === 'workout' ? 'Gym habit' : 'Weight habit');
	const logged = $derived(link === 'workout' ? 'sessions' : 'weight');
</script>

<div class="fitness-task-link fitness-order-task">
	<div class="fitness-task-info">
		<span class="detail-info-label">{label}</span>
		{#if habit}
			<a href="/habits" class="fitness-task-name">{habit.name}</a>
			<span class="money-tile-sub">follows the {logged} logged here</span>
		{:else}
			<span class="money-tile-sub">None — no habit follows the {logged}</span>
		{/if}
	</div>
	<button
		class="btn-icon"
		title="Change {label.toLowerCase()}"
		onclick={() => board.openHabitSheet(link)}
	>
		<Icon name="pen" />
	</button>
</div>
