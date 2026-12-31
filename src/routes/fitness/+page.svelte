<script lang="ts" module>
	const EMPTY: FitnessOverview = {
		weekly_target: 3,
		task: null,
		workout_habit: null,
		weight_habit: null,
		weight: {
			goal_kg: '65.00',
			start_kg: null,
			current_kg: null,
			lowest_kg: null,
			lost_kg: null,
			remaining_kg: null,
			progress_pct: null,
		},
		workouts: {
			total: 0,
			this_week: 0,
			this_month: 0,
			by_routine: { A: 0, B: 0, C: 0 },
			next_routine: 'A',
			compliance_pct: '0',
			streak_weeks: 0,
		},
		weeks: [],
		weights: [],
		log: [],
		exercises: [],
	};
</script>

<script lang="ts">
	import { fitnessApi } from '$lib/domains/fitness/api/fitness.api';
	import { FitnessBoard } from '$lib/domains/fitness/fitnessBoard.svelte';
	import FitnessTiles from '$lib/domains/fitness/components/FitnessTiles.svelte';
	import WeightChart from '$lib/domains/fitness/components/WeightChart.svelte';
	import ComplianceChart from '$lib/domains/fitness/components/ComplianceChart.svelte';
	import RoutineCard from '$lib/domains/fitness/components/RoutineCard.svelte';
	import TaskLinkCard from '$lib/domains/fitness/components/TaskLinkCard.svelte';
	import HabitLinkCard from '$lib/domains/fitness/components/HabitLinkCard.svelte';
	import HistoryCard from '$lib/domains/fitness/components/HistoryCard.svelte';
	import WeightSheet from '$lib/domains/fitness/components/WeightSheet.svelte';
	import WorkoutSheet from '$lib/domains/fitness/components/WorkoutSheet.svelte';
	import TaskLinkSheet from '$lib/domains/fitness/components/TaskLinkSheet.svelte';
	import HabitLinkSheet from '$lib/domains/fitness/components/HabitLinkSheet.svelte';
	import ExerciseSheet from '$lib/domains/fitness/components/ExerciseSheet.svelte';
	import type { FitnessOverview } from '$lib/domains/fitness/types/Fitness.types';

	let { data }: { data: { overview: FitnessOverview | null } } = $props();

	// SSR values are a seed; the board owns them from here on.
	// svelte-ignore state_referenced_locally
	const board = new FitnessBoard(fitnessApi, data.overview ?? EMPTY);
	// svelte-ignore state_referenced_locally
	const failed = data.overview === null;

	const goal = $derived(parseFloat(board.overview.weight.goal_kg));
	const weightPoints = $derived(
		board.overview.weights.map((w) => ({ id: w.id, day: w.measured_on, kg: w.weight_kg }))
	);
</script>

<svelte:head>
	<title>Fitness</title>
</svelte:head>

<div class="fitness-content">
	{#if failed}
		<p class="fitness-error-banner">Could not load fitness data.</p>
	{/if}

	<div class="fitness-main">
		<section class="tasks-section fitness-order-tiles">
			<FitnessTiles overview={board.overview} />
		</section>

		<section class="tasks-section fitness-order-weight">
			<div class="section-header">
				<h2>Weight</h2>
				<button class="btn-primary" onclick={() => (board.weightSheetOpen = true)}>+ Weight</button>
			</div>
			<WeightChart entries={weightPoints} {goal} />
		</section>

		<section class="tasks-section fitness-order-weeks">
			<div class="section-header">
				<h2>Sessions per week</h2>
				<span class="money-tile-sub">target {board.overview.weekly_target}/week</span>
			</div>
			<ComplianceChart weeks={board.overview.weeks} />
		</section>

		<HistoryCard {board} />
	</div>

	<div class="fitness-side">
		<RoutineCard {board} />
		<TaskLinkCard {board} />
		<HabitLinkCard {board} link="workout" />
		<HabitLinkCard {board} link="weight" />
	</div>
</div>

<WeightSheet {board} />
<WorkoutSheet {board} />
<TaskLinkSheet {board} />
<HabitLinkSheet {board} />
<ExerciseSheet {board} />
