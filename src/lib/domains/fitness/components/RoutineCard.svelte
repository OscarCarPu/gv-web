<script lang="ts">
	import {
		CARDIO,
		OPTIONAL_DAY,
		PROGRESSION,
		ROUTINE_IDS,
		ROUTINES,
		SESSION,
		STRETCHES,
	} from '../routines';
	import { formatKg } from '../format';
	import type { FitnessBoard } from '../fitnessBoard.svelte';

	let { board }: { board: FitnessBoard } = $props();

	const routine = $derived(ROUTINES[board.routine]);
	const exercises = $derived(board.exercisesOf(board.routine));
	let showSession = $state(false);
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
		onclick={() => (showSession = !showSession)}
		aria-expanded={showSession}
	>
		<span>{SESSION.title}</span><span class="fitness-fold-chevron">{showSession ? '−' : '+'}</span>
	</button>
	{#if showSession}
		<ol class="fitness-steps">
			{#each SESSION.steps as s (s)}<li>{s}</li>{/each}
		</ol>
		<p class="fitness-note">{OPTIONAL_DAY}</p>
	{/if}

	<ol class="fitness-exercises">
		{#each exercises as ex, i (ex.id)}
			<li>
				<button class="fitness-exercise" onclick={() => (board.exerciseSheet = ex.id)}>
					<span class="fitness-exercise-num">{i + 1}</span>
					<span class="fitness-exercise-body">
						<span class="fitness-exercise-top">
							<span class="fitness-exercise-name">{ex.name}</span>
							{#if ex.reps}<span class="fitness-exercise-dose">{ex.reps}</span>{/if}
						</span>
						{#if ex.notes}<span class="fitness-exercise-how">{ex.notes}</span>{/if}
					</span>
					<span class="fitness-exercise-kg" class:is-empty={ex.last_kg === null}
						>{ex.last_kg === null ? '+ kg' : formatKg(ex.last_kg)}</span
					>
				</button>
			</li>
		{:else}
			<li class="fitness-empty">No exercises in this routine.</li>
		{/each}
		<li>
			<button
				class="fitness-fold fitness-add-exercise"
				onclick={() => (board.exerciseSheet = 'new')}
			>
				<span>+ Exercise</span>
			</button>
		</li>
	</ol>

	<p class="money-group-label">{CARDIO.title}</p>
	<p class="fitness-note">{CARDIO.text}</p>

	<p class="money-group-label">{STRETCHES.title}</p>
	<ul class="fitness-steps fitness-stretches">
		{#each STRETCHES.steps as s (s)}<li>{s}</li>{/each}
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
	{/if}
</section>
