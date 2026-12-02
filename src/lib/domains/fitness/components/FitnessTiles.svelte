<script lang="ts">
	import { formatKg } from '../format';
	import type { FitnessOverview } from '../types/Fitness.types';

	let { overview }: { overview: FitnessOverview } = $props();

	const w = $derived(overview.weight);
	const wk = $derived(overview.workouts);
	const lost = $derived(w.lost_kg === null ? null : parseFloat(w.lost_kg));
</script>

<div class="fitness-tiles">
	<div class="money-tile">
		<span class="detail-info-label">Current</span>
		<span class="detail-info-value">{formatKg(w.current_kg)}</span>
		<span class="money-tile-sub">lowest {formatKg(w.lowest_kg)}</span>
	</div>
	<div class="money-tile">
		<span class="detail-info-label">To goal</span>
		<span class="detail-info-value">{formatKg(w.remaining_kg)}</span>
		<span class="money-tile-sub">goal {formatKg(w.goal_kg, 0)}</span>
	</div>
	<div class="money-tile">
		<span class="detail-info-label">Lost</span>
		<span
			class="detail-info-value"
			class:amount-positive={lost !== null && lost > 0}
			class:amount-negative={lost !== null && lost < 0}
			>{lost === null ? '—' : `${lost > 0 ? '−' : '+'}${formatKg(Math.abs(lost))}`}</span
		>
		<span class="money-tile-sub">since {formatKg(w.start_kg)}</span>
	</div>
	<div class="money-tile">
		<span class="detail-info-label">Workouts</span>
		<span class="detail-info-value">{wk.total}</span>
		<span class="money-tile-sub">
			A {wk.by_routine.A ?? 0} · B {wk.by_routine.B ?? 0} · C {wk.by_routine.C ?? 0}
		</span>
	</div>
	<div class="money-tile">
		<span class="detail-info-label">This week</span>
		<span class="detail-info-value" class:amount-positive={wk.this_week >= overview.weekly_target}
			>{wk.this_week}/{overview.weekly_target}</span
		>
		<span class="money-tile-sub">{wk.this_month} this month</span>
	</div>
	<div class="money-tile">
		<span class="detail-info-label">Compliance</span>
		<span class="detail-info-value">{parseFloat(wk.compliance_pct).toFixed(0)}%</span>
		<span class="money-tile-sub"
			>last 4 weeks · streak {wk.streak_weeks}
			{wk.streak_weeks === 1 ? 'week' : 'weeks'}</span
		>
	</div>
</div>

{#if w.progress_pct !== null}
	<div class="fitness-goal-bar" title="Progress from start to goal">
		<div class="fitness-goal-fill" style:width="{parseFloat(w.progress_pct)}%"></div>
		<span class="fitness-goal-label">
			{formatKg(w.start_kg)} → {formatKg(w.goal_kg, 0)} · {parseFloat(w.progress_pct).toFixed(0)}%
		</span>
	</div>
{/if}
