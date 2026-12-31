<script lang="ts">
	import Icon from '$shared/components/Icon.svelte';
	import type { FitnessBoard } from '../fitnessBoard.svelte';
	import type { HabitLink } from '../types/Fitness.types';

	let { board, link }: { board: FitnessBoard; link: HabitLink } = $props();
	const habit = $derived(board.linkedHabit(link));
	const label = $derived(link === 'workout' ? 'Gym habit' : 'Weight habit');
	const counted = $derived(link === 'workout' ? 'sessions' : 'weigh-ins');
</script>

<div class="fitness-task-link fitness-order-task">
	<div class="fitness-task-info">
		<span class="detail-info-label">{label}</span>
		{#if habit}
			<a href="/habits" class="fitness-task-name">{habit.name}</a>
			<span class="money-tile-sub">counts the {counted} logged here</span>
		{:else}
			<span class="money-tile-sub">None — {counted} count for no habit</span>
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
