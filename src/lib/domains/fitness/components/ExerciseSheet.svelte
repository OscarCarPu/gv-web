<script lang="ts">
	import BottomSheet from '$shared/components/BottomSheet.svelte';
	import Icon from '$shared/components/Icon.svelte';
	import { toLocalDateString } from '$shared/utils/datetime';
	import { formatDay, formatKg } from '../format';
	import { ROUTINES } from '../routines';
	import type { FitnessBoard } from '../fitnessBoard.svelte';
	import WeightChart from './WeightChart.svelte';

	let { board }: { board: FitnessBoard } = $props();

	const exercise = $derived(board.openExercise);
	const isNew = $derived(board.exerciseSheet === 'new');
	const open = $derived(isNew || exercise !== null);

	let name = $state('');
	let reps = $state('');
	let notes = $state('');
	let editing = $state(false);
	let date = $state('');
	let kg = $state<number | null>(null);
	let limit = $state(10);

	const liftValid = $derived(!!date && kg !== null && kg >= 0 && kg < 1000);
	const fieldsValid = $derived(name.trim() !== '');
	const points = $derived(
		(exercise?.lifts ?? []).map((l) => ({ id: l.id, day: l.lifted_on, kg: l.weight_kg }))
	);
	const liftsDesc = $derived([...(exercise?.lifts ?? [])].reverse());

	let shownFor: number | 'new' | null = null;
	$effect(() => {
		const key = board.exerciseSheet;
		if (key === shownFor) return;
		shownFor = key;
		if (key === null) return;
		const ex = board.openExercise;
		name = ex?.name ?? '';
		reps = ex?.reps ?? '';
		notes = ex?.notes ?? '';
		editing = key === 'new';
		date = toLocalDateString();
		kg = ex?.last_kg == null ? null : parseFloat(ex.last_kg);
		limit = 10;
	});

	function close() {
		board.exerciseSheet = null;
	}

	function logLift() {
		if (exercise && liftValid) board.addLift(exercise.id, date, kg!.toFixed(2));
	}

	async function saveFields() {
		if (!fieldsValid) return;
		const fields = { name: name.trim(), reps: reps.trim(), notes: notes.trim() };
		if (isNew) {
			await board.addExercise(fields);
		} else if (exercise && (await board.updateExercise(exercise.id, fields))) {
			editing = false;
		}
	}
</script>

<BottomSheet {open} onclose={close} constrained>
	{#if isNew}
		<h3 class="modal-title">New exercise</h3>
		<p class="money-tile-sub fitness-sheet-sub">
			{ROUTINES[board.routine].title} · {ROUTINES[board.routine].focus}
		</p>
	{:else if exercise}
		<h3 class="modal-title">{exercise.name}</h3>
		<p class="money-tile-sub fitness-sheet-sub">
			{ROUTINES[exercise.routine].title}{exercise.reps ? ` · ${exercise.reps}` : ''}
		</p>

		<div class="fitness-lift-stats">
			<div class="money-tile">
				<span class="detail-info-label">Last</span>
				<span class="detail-info-value">{formatKg(exercise.last_kg)}</span>
			</div>
			<div class="money-tile">
				<span class="detail-info-label">Best</span>
				<span class="detail-info-value">{formatKg(exercise.best_kg)}</span>
			</div>
			<div class="money-tile">
				<span class="detail-info-label">Logged</span>
				<span class="detail-info-value">{exercise.lifts.length}</span>
			</div>
		</div>

		<WeightChart
			entries={points}
			height={180}
			label="Weight lifted over time"
			empty="No weight logged yet."
		/>

		<div class="detail-form">
			<div class="fitness-lift-form">
				<div class="detail-field">
					<label for="fitness-lift-date">Date</label>
					<input id="fitness-lift-date" type="date" bind:value={date} max={toLocalDateString()} />
				</div>
				<div class="detail-field">
					<label for="fitness-lift-kg">Weight (kg)</label>
					<input
						id="fitness-lift-kg"
						type="number"
						inputmode="decimal"
						step="0.5"
						min="0"
						max="999"
						bind:value={kg}
						onkeydown={(e) => e.key === 'Enter' && logLift()}
					/>
				</div>
				<button class="btn-primary" onclick={logLift} disabled={!liftValid || board.saving}
					>Log</button
				>
			</div>
			<span class="money-tile-sub">A second weight on the same day replaces the first.</span>
		</div>

		{#if liftsDesc.length}
			<ul class="task-list fitness-history">
				{#each liftsDesc.slice(0, limit) as l, i (l.id)}
					{@const prev = liftsDesc[i + 1]}
					{@const diff = prev ? parseFloat(l.weight_kg) - parseFloat(prev.weight_kg) : null}
					<li class="task-item fitness-row">
						<div class="fitness-row-info">
							<span>{formatDay(l.lifted_on, true)}</span>
						</div>
						<span class="fitness-row-kg">{formatKg(l.weight_kg)}</span>
						<span
							class="fitness-row-diff"
							class:amount-positive={diff !== null && diff > 0}
							class:amount-negative={diff !== null && diff < 0}
							>{diff === null
								? ''
								: `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${Math.abs(diff).toFixed(1)}`}</span
						>
						<button
							class="btn-icon-only"
							title="Remove"
							disabled={board.saving}
							onclick={() => board.deleteLift(l.id)}><Icon name="trash" /></button
						>
					</li>
				{/each}
			</ul>
			{#if liftsDesc.length > limit}
				<button class="show-more-btn" onclick={() => (limit += 10)}>
					<span class="show-more-line"></span>
					<span class="show-more-pill">
						<Icon name="chevron-down" />
						<span>{liftsDesc.length - limit} more</span>
					</span>
					<span class="show-more-line"></span>
				</button>
			{/if}
		{/if}

		<button class="fitness-fold" onclick={() => (editing = !editing)} aria-expanded={editing}>
			<span>Edit exercise</span><span class="fitness-fold-chevron">{editing ? '−' : '+'}</span>
		</button>
	{/if}

	{#if editing}
		<div class="detail-form">
			<div class="detail-field">
				<label for="fitness-ex-name">Name</label>
				<input id="fitness-ex-name" type="text" maxlength="100" bind:value={name} />
			</div>
			<div class="detail-field">
				<label for="fitness-ex-reps">Repetitions</label>
				<input
					id="fitness-ex-reps"
					type="text"
					maxlength="50"
					placeholder="3 × 12"
					bind:value={reps}
				/>
			</div>
			<div class="detail-field">
				<label for="fitness-ex-notes">Notes</label>
				<textarea id="fitness-ex-notes" rows="2" maxlength="300" bind:value={notes}></textarea>
			</div>
			<div class="detail-actions">
				{#if exercise}
					<button
						class="btn-danger"
						disabled={board.saving}
						onclick={() => board.deleteExercise(exercise.id)}>Delete</button
					>
				{/if}
				<button class="btn-primary" onclick={saveFields} disabled={!fieldsValid || board.saving}
					>{isNew ? 'Add' : 'Save'}</button
				>
			</div>
		</div>
	{/if}
</BottomSheet>
