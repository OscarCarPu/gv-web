import { describe, it, expect } from 'vitest';
import {
	eventTime,
	formatRange,
	startOn,
	isoToLocalInput,
	localInputToISO,
} from '$lib/domains/calendar/utils/datetime';
import { endHHmm, toISOString } from '$lib/shared/utils/datetime';

// The suite runs with TZ=Europe/Madrid (see package.json), so these assert real offsets.

describe('calendar datetime helpers', () => {
	it('sends a wall-clock time as the instant it actually is', () => {
		// 17:00 in Madrid in August is 15:00Z. This is why the calendar does not reuse the
		// shared toISOString.
		expect(localInputToISO('2026-08-20T17:00')).toBe('2026-08-20T15:00:00.000Z');
		expect(localInputToISO('2026-01-20T17:00')).toBe('2026-01-20T16:00:00.000Z');
		expect(localInputToISO('2026-08-20T17:00')).not.toBe(toISOString('2026-08-20T17:00'));
	});

	it('round-trips an instant through the local input format', () => {
		expect(isoToLocalInput('2026-08-20T15:00:00Z')).toBe('2026-08-20T17:00');
		expect(localInputToISO(isoToLocalInput('2026-08-20T15:00:00Z'))).toBe(
			'2026-08-20T15:00:00.000Z'
		);
	});

	it('shows the time in the viewer zone', () => {
		expect(eventTime('2026-08-20T15:00:00Z')).toBe('17:00');
	});

	it('formats a range with both days only when it crosses midnight', () => {
		expect(formatRange('2026-12-04T14:00:00Z', '2026-12-04T16:00:00Z')).toBe(
			'Fri, Dec 4 15:00 – 17:00'
		);
		expect(formatRange('2026-12-04T14:00:00Z', '2026-12-07T14:00:00Z')).toBe(
			'Fri, Dec 4 15:00 – Mon, Dec 7 15:00'
		);
	});

	it('marks an end that lands days after the start', () => {
		expect(endHHmm('2026-12-04T14:00:00Z', '2026-12-04T16:00:00Z')).toBe('17:00');
		expect(endHHmm('2026-12-04T14:00:00Z', '2026-12-07T14:00:00Z')).toBe('15:00 +3d');
		// Ending at the next midnight is still that day's block.
		expect(endHHmm('2026-12-04T14:00:00Z', '2026-12-04T23:00:00Z')).toBe('00:00');
		expect(endHHmm('2026-12-04T22:00:00Z', '2026-12-05T01:00:00Z')).toBe('02:00 +1d');
	});

	it('shows a multi-day item as carrying on, not starting, on its later days', () => {
		expect(startOn('2026-12-04T14:00:00Z', new Date(2026, 11, 4))).toBe('15:00');
		expect(startOn('2026-12-04T14:00:00Z', new Date(2026, 11, 5))).toBe('…');
	});
});
