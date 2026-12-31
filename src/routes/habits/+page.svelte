<script lang="ts">
	import { onMount } from 'svelte';
	import type { HabitWithLog } from '$habits/types/Habit.types';
	import { HabitsBoard } from '$habits/habitsBoard.svelte';
	import HabitCard from '$habits/components/HabitCard.svelte';
	import HabitFormSheet from '$habits/components/HabitFormSheet.svelte';
	import DateNavigation from '$shared/components/DateNavigation.svelte';

	let { data }: { data: { date: string; habits: HabitWithLog[] } } = $props();
	// svelte-ignore state_referenced_locally
	const board = new HabitsBoard(() => data.habits, data.date);

	onMount(() => board.syncToday());
</script>

<svelte:head>
	<title>Habits</title>
</svelte:head>

<div class="container">
	<h1>Habits</h1>
	<div class="habits-toolbar">
		<DateNavigation onDateChange={(date) => board.changeDate(date)} />
		<button class="btn-primary" onclick={() => board.openCreate()}>+ New habit</button>
	</div>

	<div class="habit-list" inert={board.changingDate}>
		{#each board.habits as habit (`${habit.id}-${board.currentDate}`)}
			<HabitCard
				{habit}
				currentDate={board.currentDate}
				onRefresh={() => board.refresh()}
				onEdit={() => board.openEdit(habit)}
			/>
		{/each}
	</div>
</div>

<HabitFormSheet
	open={board.formOpen}
	habit={board.editingHabit}
	onclose={() => board.closeForm()}
/>
