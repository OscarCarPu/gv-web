<script lang="ts">
	import BottomSheet from '$shared/components/BottomSheet.svelte';
	import { toLocalDateString } from '$shared/utils/datetime';
	import type { FitnessBoard } from '../fitnessBoard.svelte';

	let { board }: { board: FitnessBoard } = $props();

	let date = $state('');
	let kg = $state<number | null>(null);
	const valid = $derived(!!date && kg !== null && kg > 20 && kg < 400);

	$effect(() => {
		if (board.weightSheetOpen) {
			date = toLocalDateString();
			const last = board.overview.weight.current_kg;
			kg = last === null ? null : parseFloat(last);
		}
	});

	function save() {
		if (valid) board.addWeight(date, kg!.toFixed(2));
	}
</script>

<BottomSheet
	open={board.weightSheetOpen}
	onclose={() => (board.weightSheetOpen = false)}
	constrained
>
	<h3 class="modal-title">Log weight</h3>
	<div class="detail-form">
		<div class="detail-field">
			<label for="fitness-weight-date">Date</label>
			<input id="fitness-weight-date" type="date" bind:value={date} max={toLocalDateString()} />
		</div>
		<div class="detail-field">
			<label for="fitness-weight-kg">Weight (kg)</label>
			<input
				id="fitness-weight-kg"
				type="number"
				inputmode="decimal"
				step="0.1"
				min="20"
				max="400"
				bind:value={kg}
				onkeydown={(e) => e.key === 'Enter' && save()}
			/>
			<span class="money-tile-sub">A second entry on the same day replaces the first.</span>
		</div>
		<div class="detail-actions">
			<button class="btn-primary" onclick={save} disabled={!valid || board.saving}>Save</button>
		</div>
	</div>
</BottomSheet>
