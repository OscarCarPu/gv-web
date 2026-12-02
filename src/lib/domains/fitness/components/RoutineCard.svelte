<script lang="ts">
	import { EFFORT_NOTE, PROGRESSION, ROUTINE_IDS, ROUTINES, WARMUP } from '../routines';
	import type { FitnessBoard } from '../fitnessBoard.svelte';

	let { board }: { board: FitnessBoard } = $props();

	const routine = $derived(ROUTINES[board.routine]);
	let showWarmup = $state(false);
	let showProgression = $state(false);
</script>

<section class="tasks-section fitness-routine fitness-order-routine">
	<div class="section-header">
		<h2>Routine</h2>
		<button class="btn-primary" onclick={() => (board.workoutSheetOpen = true)}>
			+ Log session
		</button>
	</div>

	<div class="create-mode-toggle fitness-routine-toggle">
		{#each ROUTINE_IDS as id (id)}
			<button class:active={board.routine === id} onclick={() => (board.routine = id)}>
				{id}
				{#if id === board.overview.workouts.next_routine}<span
						class="fitness-next-dot"
						title="Next up"
					></span>{/if}
			</button>
		{/each}
	</div>

	<div class="fitness-routine-head">
		<h3>{routine.title} · {routine.focus}</h3>
		{#if board.routine === board.overview.workouts.next_routine}
			<span class="status-badge started">Next up</span>
		{/if}
	</div>

	<button
		class="fitness-fold"
		onclick={() => (showWarmup = !showWarmup)}
		aria-expanded={showWarmup}
	>
		<span>{WARMUP.title}</span><span class="fitness-fold-chevron">{showWarmup ? '−' : '+'}</span>
	</button>
	{#if showWarmup}
		<ol class="fitness-steps">
			{#each WARMUP.steps as s (s)}<li>{s}</li>{/each}
		</ol>
		<p class="fitness-note">{EFFORT_NOTE}</p>
	{/if}

	{#if routine.format}
		<p class="fitness-note">{routine.format}</p>
	{/if}

	<ol class="fitness-exercises">
		{#each routine.exercises as ex, i (ex.name)}
			<li class="fitness-exercise">
				<span class="fitness-exercise-num">{i + 1}</span>
				<div class="fitness-exercise-body">
					<div class="fitness-exercise-top">
						<span class="fitness-exercise-name">{ex.name}</span>
						{#if ex.dose}<span class="fitness-exercise-dose">{ex.dose}</span>{/if}
					</div>
					<span class="fitness-exercise-how">{ex.how}</span>
				</div>
			</li>
		{/each}
	</ol>

	<p class="money-group-label">Flexibilidad (5-6 min)</p>
	<ul class="fitness-steps fitness-stretches">
		{#each routine.stretches as s (s)}<li>{s}</li>{/each}
	</ul>

	<button
		class="fitness-fold"
		onclick={() => (showProgression = !showProgression)}
		aria-expanded={showProgression}
	>
		<span>{PROGRESSION.title}</span><span class="fitness-fold-chevron"
			>{showProgression ? '−' : '+'}</span
		>
	</button>
	{#if showProgression}
		{#each PROGRESSION.phases as p (p)}<p class="fitness-note">{p}</p>{/each}
		<ul class="fitness-steps">
			{#each PROGRESSION.levers as l (l)}<li>{l}</li>{/each}
		</ul>
	{/if}
</section>
