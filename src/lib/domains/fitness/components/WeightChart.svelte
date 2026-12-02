<script lang="ts">
	import { formatDay, formatKg, shortDay } from '../format';
	import type { WeightEntry } from '../types/Fitness.types';

	interface Props {
		weights: WeightEntry[];
		goal: number;
		height?: number;
	}

	let { weights, goal, height = 240 }: Props = $props();

	const pad = { top: 14, right: 16, bottom: 26, left: 44 };
	let width = $state(0);
	let hovered = $state<number | null>(null);

	const points = $derived(
		weights.map((w) => ({
			t: new Date(w.measured_on + 'T00:00:00').getTime(),
			kg: parseFloat(w.weight_kg),
			entry: w,
		}))
	);

	const innerW = $derived(Math.max(0, width - pad.left - pad.right));
	const innerH = $derived(height - pad.top - pad.bottom);

	const tDomain = $derived.by((): [number, number] => {
		if (points.length === 0) return [0, 1];
		const a = points[0].t;
		const b = points.at(-1)!.t;
		return a === b ? [a - 86400000, b + 86400000] : [a, b];
	});

	const yDomain = $derived.by((): [number, number] => {
		const vals = [...points.map((p) => p.kg), goal];
		const lo = Math.floor(Math.min(...vals) - 1);
		const hi = Math.ceil(Math.max(...vals) + 1);
		return [lo, hi];
	});

	const x = (t: number) => pad.left + ((t - tDomain[0]) / (tDomain[1] - tDomain[0])) * innerW;
	const y = (kg: number) =>
		pad.top + innerH - ((kg - yDomain[0]) / (yDomain[1] - yDomain[0])) * innerH;

	const yTicks = $derived.by(() => {
		const [lo, hi] = yDomain;
		const step = hi - lo > 12 ? 4 : 2;
		const out: number[] = [];
		for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v);
		return out;
	});

	const xTicks = $derived.by(() => {
		if (points.length < 2 || innerW <= 0) return [];
		const n = Math.max(2, Math.min(6, Math.floor(innerW / 90)));
		return Array.from(
			{ length: n },
			(_, i) => tDomain[0] + ((tDomain[1] - tDomain[0]) * i) / (n - 1)
		);
	});

	const line = $derived(points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t)},${y(p.kg)}`).join(''));
	const area = $derived(
		points.length
			? `${line}L${x(points.at(-1)!.t)},${pad.top + innerH}L${x(points[0].t)},${pad.top + innerH}Z`
			: ''
	);

	function onMove(e: PointerEvent) {
		if (points.length === 0) return;
		const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
		const mx = e.clientX - rect.left;
		let best = 0;
		for (let i = 1; i < points.length; i++) {
			if (Math.abs(x(points[i].t) - mx) < Math.abs(x(points[best].t) - mx)) best = i;
		}
		hovered = best;
	}

	const tip = $derived(hovered === null ? null : points[hovered]);
	const tipLeft = $derived(tip ? Math.min(Math.max(x(tip.t) - 70, 4), width - 144) : 0);
</script>

<div class="fitness-chart" bind:clientWidth={width} style:height="{height}px">
	{#if points.length === 0}
		<p class="fitness-empty">No weight logged yet.</p>
	{:else if width > 0}
		<svg
			{width}
			{height}
			role="img"
			aria-label="Weight over time"
			onpointermove={onMove}
			onpointerleave={() => (hovered = null)}
		>
			<defs>
				<linearGradient id="fitness-weight-fill" x1="0" x2="0" y1="0" y2="1">
					<stop offset="0%" stop-color="var(--color-primary)" stop-opacity="0.25" />
					<stop offset="100%" stop-color="var(--color-primary)" stop-opacity="0" />
				</linearGradient>
			</defs>
			{#each yTicks as v (v)}
				<line class="fitness-grid" x1={pad.left} x2={pad.left + innerW} y1={y(v)} y2={y(v)} />
				<text class="fitness-axis" x={pad.left - 8} y={y(v)} text-anchor="end" dy="0.32em">{v}</text
				>
			{/each}
			{#each xTicks as t (t)}
				<text class="fitness-axis" x={x(t)} y={height - 6} text-anchor="middle"
					>{shortDay(new Date(t).toISOString())}</text
				>
			{/each}

			<line
				class="fitness-goal-line"
				x1={pad.left}
				x2={pad.left + innerW}
				y1={y(goal)}
				y2={y(goal)}
			/>
			<text class="fitness-goal-text" x={pad.left + innerW} y={y(goal) - 6} text-anchor="end"
				>Goal {goal} kg</text
			>

			<path d={area} fill="url(#fitness-weight-fill)" />
			<path d={line} class="fitness-weight-line" />
			{#each points as p, i (p.entry.id)}
				<circle cx={x(p.t)} cy={y(p.kg)} r={hovered === i ? 4.5 : 2.5} class="fitness-weight-dot" />
			{/each}

			{#if tip}
				<line
					class="fitness-guide"
					x1={x(tip.t)}
					x2={x(tip.t)}
					y1={pad.top}
					y2={pad.top + innerH}
				/>
			{/if}
		</svg>
		{#if tip}
			<div class="fitness-tooltip" style:left="{tipLeft}px">
				<span class="fitness-tooltip-date">{formatDay(tip.entry.measured_on, true)}</span>
				<span class="fitness-tooltip-value">{formatKg(tip.kg, 2)}</span>
			</div>
		{/if}
	{/if}
</div>
