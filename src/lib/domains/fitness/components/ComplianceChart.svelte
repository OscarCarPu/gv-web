<script lang="ts">
	import { shortDay } from '../format';
	import type { WeekCompliance } from '../types/Fitness.types';

	interface Props {
		weeks: WeekCompliance[];
		height?: number;
	}

	let { weeks, height = 200 }: Props = $props();

	const pad = { top: 14, right: 8, bottom: 26, left: 28 };
	let width = $state(0);
	let hovered = $state<number | null>(null);

	const target = $derived(weeks[0]?.target ?? 3);
	const max = $derived(Math.max(target + 1, ...weeks.map((w) => w.done)));
	const innerW = $derived(Math.max(0, width - pad.left - pad.right));
	const innerH = $derived(height - pad.top - pad.bottom);
	const slot = $derived(weeks.length ? innerW / weeks.length : 0);
	const barW = $derived(Math.max(4, Math.min(36, slot * 0.6)));
	const y = (v: number) => pad.top + innerH - (v / max) * innerH;
	const ticks = $derived(Array.from({ length: max + 1 }, (_, i) => i));

	function kind(w: WeekCompliance, i: number): string {
		if (w.done >= w.target) return 'is-met';
		if (i === weeks.length - 1) return 'is-current';
		return w.done === 0 ? 'is-missed' : 'is-partial';
	}

	const tip = $derived(hovered === null ? null : weeks[hovered]);
	const tipLeft = $derived(
		hovered === null
			? 0
			: Math.min(Math.max(pad.left + slot * (hovered + 0.5) - 70, 4), width - 144)
	);
</script>

<div class="fitness-chart" bind:clientWidth={width} style:height="{height}px">
	{#if width > 0}
		<svg {width} {height} role="img" aria-label="Workouts per week">
			{#each ticks as v (v)}
				<line class="fitness-grid" x1={pad.left} x2={pad.left + innerW} y1={y(v)} y2={y(v)} />
				<text class="fitness-axis" x={pad.left - 8} y={y(v)} text-anchor="end" dy="0.32em">{v}</text
				>
			{/each}
			<line
				class="fitness-goal-line"
				x1={pad.left}
				x2={pad.left + innerW}
				y1={y(target)}
				y2={y(target)}
			/>

			{#each weeks as w, i (w.week_start)}
				{@const cx = pad.left + slot * (i + 0.5)}
				<rect
					role="presentation"
					class="fitness-hit"
					x={pad.left + slot * i}
					y={pad.top}
					width={slot}
					height={innerH}
					onpointerenter={() => (hovered = i)}
					onpointerleave={() => (hovered = null)}
				/>
				{#if w.done > 0}
					<rect
						class="fitness-bar {kind(w, i)}"
						class:is-hovered={hovered === i}
						x={cx - barW / 2}
						y={y(w.done)}
						width={barW}
						height={y(0) - y(w.done)}
						rx="3"
					/>
				{:else}
					<rect
						class="fitness-bar is-missed"
						x={cx - barW / 2}
						y={y(0) - 2}
						width={barW}
						height="2"
						rx="1"
					/>
				{/if}
				{#if i % 2 === weeks.length % 2 || i === weeks.length - 1}
					<text class="fitness-axis" x={cx} y={height - 6} text-anchor="middle"
						>{i === weeks.length - 1 ? 'Now' : shortDay(w.week_start)}</text
					>
				{/if}
			{/each}
		</svg>
		{#if tip}
			<div class="fitness-tooltip" style:left="{tipLeft}px">
				<span class="fitness-tooltip-date">Week of {shortDay(tip.week_start)}</span>
				<span class="fitness-tooltip-value">{tip.done}/{tip.target} sessions</span>
			</div>
		{/if}
	{/if}
</div>
