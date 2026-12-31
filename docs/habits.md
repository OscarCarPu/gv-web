# Habits

Route `/habits` (private), code in `src/lib/domains/habits/`, styles in `habits.css` (the layout also imports `tasks.css` for the form classes). A day's habits as cards, with a target per day, week or month and its streaks. The rules live in gv-api (`docs/business_logic/habits.md`).

## Page

- **Date header** (`DateNavigation`): one day back / forward, a calendar on the date, and "Go to today". `HabitsBoard` moves `currentDate` only when that day's habits arrive, and the list is `inert` meanwhile, so a value is never logged on another day's card.
- The loader asks for the server's day. Near midnight the browser may be on another one (Librewolf reports UTC), so `syncToday()` reloads on mount when they differ.
- **+ New habit** and the pen on each card open `HabitFormSheet`: name, description, frequency, min and max target. There is no delete here; Android has it.

## Card

`source` is `manual` until the habit is linked in `/fitness` (`HabitLinkCard`), as the one that counts gym sessions or the one that counts weigh-ins. Unlinked, it is `manual` again.

| `source`   | Shows                                                     | Logged                 |
| ---------- | --------------------------------------------------------- | ---------------------- |
| `manual`   | The day's value with − / + and a number input             | On the card            |
| `weight`   | The last weight and the goal; the target counts weigh-ins | In `/fitness` (linked) |
| `workouts` | Sessions in the period                                    | In `/fitness` (linked) |

- **Optimistic value**: `HabitCard` shows a new value at once and moves `period_value` by the difference. It sends one request at a time and ends on the last value entered: parallel writes could land out of order. On failure it goes back to what the server holds.
- **Progress bar**: against the minimum or the maximum; with both, the position within the range. A maximum of 0 ("never") is a full bar. Green when met, red over the maximum.
- **Streaks** (current, best) only with a target. They come from the API and are always as of today, also when viewing another day.
- **History** (chart button): `HabitHistoryModal`, by day, week or month. See [chart.md](chart.md).

## API

| Method | Endpoint                                            | Purpose                      |
| ------ | --------------------------------------------------- | ---------------------------- |
| `GET`  | `/habits?date=YYYY-MM-DD`                           | A day's habits               |
| `POST` | `/habits`                                           | Create                       |
| `PUT`  | `/habits/{id}`                                      | Replace                      |
| `POST` | `/habits/log`                                       | Set a day's value (absolute) |
| `GET`  | `/habits/{id}/history?frequency=&start_at=&end_at=` | Values per period            |
