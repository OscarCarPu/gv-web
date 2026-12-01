import type { CalendarItem } from '$lib/domains/calendar/types/Calendar.types';

/**
 * Calendar times are real instants, not conceptual dates.
 *
 * `$shared/utils/datetime`'s `toISOString` deliberately shifts a local wall time so it lands on
 * the same clock face in UTC — right for a task's `due_at`, which is a day rather than a moment.
 * An event at 17:00 in Madrid is 15:00Z, and sending 17:00Z would move every event by the
 * offset. Hence a separate pair of helpers here, and no reuse of that one.
 */
export function localInputToISO(local: string): string {
	return new Date(local).toISOString();
}

/** Local `YYYY-MM-DDTHH:MM` for a `datetime-local`-style input, from an instant. */
export function isoToLocalInput(iso: string): string {
	const d = new Date(iso);
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const timeFormatter = new Intl.DateTimeFormat('en', {
	hour: '2-digit',
	minute: '2-digit',
	hour12: false,
});

/** `HH:MM` in the viewer's zone. */
export function eventTime(iso: string): string {
	return timeFormatter.format(new Date(iso));
}

const dayFormatter = new Intl.DateTimeFormat('en', {
	weekday: 'short',
	day: 'numeric',
	month: 'short',
});

/** `Fri 4 Dec 15:00 – 16:00`, or with both days when the range crosses midnight. */
export function formatRange(startIso: string, endIso: string): string {
	const start = new Date(startIso);
	const end = new Date(endIso);
	const sameDay = start.toDateString() === end.toDateString();
	const from = `${dayFormatter.format(start)} ${eventTime(startIso)}`;
	return sameDay
		? `${from} – ${eventTime(endIso)}`
		: `${from} – ${dayFormatter.format(end)} ${eventTime(endIso)}`;
}

/** Hover text for a grid item: a linked plan block names its event, and says when their hours
 *  have drifted apart. */
export function itemTooltip(item: CalendarItem): string {
	if (item.kind !== 'plan' || !item.event) return item.title;
	const linked = `${item.title} · linked to “${item.event.name}”`;
	return item.drift ? `${linked} (different hours from the event)` : linked;
}

/** The start time a grid shows for an item on `day`: `…` on the days a multi-day item only
 *  carries on through, so it does not read as starting again each day. */
export function startOn(start: string, day: Date): string {
	const dayStart = new Date(day);
	dayStart.setHours(0, 0, 0, 0);
	return new Date(start) < dayStart ? '…' : eventTime(start);
}
