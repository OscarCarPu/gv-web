<script lang="ts">
	import Icon from '$shared/components/Icon.svelte';
	import PageTabs from '$shared/components/PageTabs.svelte';
	import { formatDay, formatKg } from '../format';
	import { ROUTINES } from '../routines';
	import type { FitnessBoard } from '../fitnessBoard.svelte';

	let { board }: { board: FitnessBoard } = $props();

	type Tab = 'sessions' | 'weights';
	let tab = $state<Tab>('sessions');
	let limit = $state(15);

	const weightsDesc = $derived([...board.overview.weights].reverse());
	const rows = $derived(tab === 'sessions' ? board.overview.log.length : weightsDesc.length);

	function select(t: Tab) {
		tab = t;
		limit = 15;
	}
</script>

<section class="tasks-section fitness-order-history">
	<div class="section-header">
		<h2>History</h2>
	</div>
	<PageTabs
		tabs={[
			{ value: 'sessions', label: `Sessions (${board.overview.log.length})` },
			{ value: 'weights', label: `Weights (${board.overview.weights.length})` },
		]}
		active={tab}
		onselect={select}
	/>

	<ul class="task-list fitness-history">
		{#if tab === 'sessions'}
			{#each board.overview.log.slice(0, limit) as w (w.id)}
				<li class="task-item fitness-row">
					<span class="fitness-routine-pill is-{w.routine}">{w.routine}</span>
					<div class="fitness-row-info">
						<span>{formatDay(w.done_on, true)}</span>
						<span class="money-tile-sub">{w.comment || ROUTINES[w.routine].focus}</span>
					</div>
					<button
						class="btn-icon-only"
						title="Remove"
						disabled={board.saving}
						onclick={() => board.deleteWorkout(w.id)}><Icon name="trash" /></button
					>
				</li>
			{:else}
				<li class="fitness-empty">No sessions yet.</li>
			{/each}
		{:else}
			{#each weightsDesc.slice(0, limit) as w, i (w.id)}
				{@const prev = weightsDesc[i + 1]}
				{@const diff = prev ? parseFloat(w.weight_kg) - parseFloat(prev.weight_kg) : null}
				<li class="task-item fitness-row">
					<div class="fitness-row-info">
						<span>{formatDay(w.measured_on, true)}</span>
					</div>
					<span class="fitness-row-kg">{formatKg(w.weight_kg, 2)}</span>
					<span
						class="fitness-row-diff"
						class:amount-positive={diff !== null && diff < 0}
						class:amount-negative={diff !== null && diff > 0}
						>{diff === null
							? ''
							: `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${Math.abs(diff).toFixed(1)}`}</span
					>
					<button
						class="btn-icon-only"
						title="Remove"
						disabled={board.saving}
						onclick={() => board.deleteWeight(w.id)}><Icon name="trash" /></button
					>
				</li>
			{:else}
				<li class="fitness-empty">No weights yet.</li>
			{/each}
		{/if}
	</ul>
	{#if rows > limit}
		<button class="show-more-btn" onclick={() => (limit += 10)}>
			<span class="show-more-line"></span>
			<span class="show-more-pill">
				<Icon name="chevron-down" />
				<span>{rows - limit} more</span>
			</span>
			<span class="show-more-line"></span>
		</button>
	{/if}
</section>
