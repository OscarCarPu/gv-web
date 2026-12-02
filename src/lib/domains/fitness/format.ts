export function formatKg(v: string | number | null | undefined, digits = 1): string {
	if (v === null || v === undefined || v === '') return '—';
	const n = typeof v === 'number' ? v : parseFloat(v);
	return `${n.toFixed(digits)} kg`;
}

export function formatDay(iso: string, withYear = false): string {
	return new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GB', {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		...(withYear ? { year: 'numeric' } : {}),
	});
}

export function shortDay(iso: string): string {
	return new Date(iso.slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GB', {
		day: 'numeric',
		month: 'short',
	});
}
