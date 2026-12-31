# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun run dev              # Start dev server
bun run build            # Production build
bun run check            # Type-check (svelte-kit sync + svelte-check)
bun run lint             # Prettier + ESLint check
bun run format           # Auto-format with Prettier
bun run test:unit        # Unit tests (Vitest, watch mode)
bun run test:unit -- --run  # Unit tests (single run)
bun run test             # All tests (unit --run)
make up-dev              # Dev: clears .svelte-kit, syncs, starts dev server
```

## Testing in a browser

Always use **Librewolf** to manually test/verify this project in a browser (not Chromium/Chrome). UI behavior can differ in Librewolf (Firefox-based, `resistFingerprinting` on by default), and that is the target browser. The dev server runs at `localhost:5173`.

To drive Librewolf programmatically use **`scripts/librewolf_drive.py`** — a stdlib-only Marionette (WebDriver) client that controls the real Librewolf binary (no geckodriver/Selenium/Playwright needed; Librewolf ships Marionette built in). It auto-authenticates by minting a full JWT (same flow as `make auth` in `../gv-api`: password + TOTP, needs `pyotp`) and injecting it as the `session` httpOnly cookie, skipping the login UI.

```bash
python scripts/librewolf_drive.py /tasks         # smoke test: open path + screenshot
GV_HEADFUL=1 python scripts/librewolf_drive.py   # watch the browser (non-headless)
```

```python
from librewolf_drive import Session            # run from scripts/ (or add it to sys.path)
with Session() as m:                            # launches Librewolf, logs in via cookie
    m.goto("/tasks")
    m.wait("#dtp-task-due"); m.click(m.find("#dtp-task-due"))
    m.screenshot("/tmp/shot.png")
```

Requires `librewolf` on PATH, the dev server on :5173, and `gv-api` reachable.

## Architecture

SvelteKit 2 + Svelte 5 (runes API) personal productivity app with task/time management. SSR via adapter-node, deployed with Docker.

### Domain-Driven Structure

```
src/lib/domains/{auth,habits,tasks,money,report}/
  api/       — API methods + Zod response schemas
  types/     — TypeScript interfaces and request types
  components/ — Domain-specific Svelte components
  utils/     — Domain helpers (e.g. money/utils/categoryTree.ts)
src/lib/server/ — server-only helpers (e.g. failoverStatus.ts, used by the root layout)
src/lib/shared/
  api/client.ts   — fetchAPI<T>(endpoint, schema, options?) core HTTP client
  components/     — Reusable UI (BottomSheet, RightSheet, Modal, DatetimePicker, chart/*)
  stores/         — toast.svelte.ts (Svelte 5 runes store)
  utils/          — datetime helpers, date navigation runes
```

### API Layer

All API calls go through `fetchAPI<T>()` which validates responses against Zod schemas. Token management: `setClientToken()` on client, `event.locals.token` on server (from httpOnly cookie). The base URL resolves to `VITE_API_URL` in browser, `API_URL` on server.

### Auth Flow

Login (password) returns `{ token, kind: 'tmp' | 'semi' }` (`LoginResponseSchema`). `kind: 'tmp'` → continue to 2FA (TOTP) → full JWT stored as httpOnly cookie (`session`), exposed as `event.locals.token`. `kind: 'semi'` → token stored as httpOnly cookie (`semiprivate`), exposed as `event.locals.semiprivateToken`, redirect to `/domotics`.

`hooks.server.ts` validates both JWTs on every request and guards routes by tier:

- **Public** (`PUBLIC_ROUTES`): `/`, `/login`, `/login/2fa` — accessible without auth; redirect to `/tasks` if `session` valid, to `/domotics` if `semiprivate` valid. There is no landing page: `/` is a `+server.ts` that 303s anonymous visitors to `/login`.
- **Semiprivate** (`SEMIPRIVATE_ROUTES`): `/domotics`, `/printers`, `/rutas` — accessible with either `session` or `semiprivate`.
- **Auth-only** (`AUTH_ONLY_ROUTES`): `/logout` — passes through regardless of auth state; the action clears both cookies and redirects to `/login`.
- **Private** (everything else): requires valid `session`. That includes `/report`.

### Styling System

Tailwind CSS 4 via Vite plugin — config lives in `src/styles/app.css` using `@theme` directive (no tailwind.config.js). Single breakpoint: `desktop` at 1000px. Feature CSS files use `@reference "./app.css"` for theme tokens. Shared base utilities (`btn`, `status-badge`, `sheet-backdrop`, `sheet-close`, `sheet-base`) are defined via `@utility` in `components.css`. See [docs/styling.md](docs/styling.md) for tokens and class inventory.

### Path Aliases

- `$shared` → `src/lib/shared`
- `$habits` → `src/lib/domains/habits`
- `$auth` → `src/lib/domains/auth`
- `$styles` → `src/styles`

### Data Visualization

Charts use LayerCake + D3 scale. Components in `src/lib/shared/components/chart/` (Area, Line, Points, AxisX, AxisY).

## Key Patterns

- **Svelte 5 runes**: Use `$state`, `$derived`, `$effect` — not legacy `$:` or stores
- **Zod validation**: Every API response has a schema in `{domain}/api/*.schemas.ts` — always validate. Use `.nullable().transform(v => v ?? [])` for array fields the API may return as `null`
- **CSS convention**: Styles go in global CSS files (`src/styles/`), not scoped `<style>` blocks. Reuse existing classes before creating new ones. Never hardcode `rgba()` for borders — use `--color-border` / `--color-border-light`. See [docs/styling.md](docs/styling.md) for the class inventory
- **English UI**: All user-facing text is in English
- **No confirmation dialogs**: Destructive actions (delete task/project/todo) execute immediately — no modals
- **List folding**: Long lists fold at 15 items with a "show more" divider (`.show-more-btn`, line—pill—line pattern) that expands 10 at a time
- **Datetime convention**: `due_at` is a conceptual date, not a UTC moment. Use `toISOString()` from `$shared/utils/datetime.ts` (compensates tz offset to avoid day-shift), `toLocalDatetime()` to slice ISO for inputs, and `toLocalDateString()` to extract local `YYYY-MM-DD` from a `Date`. Time entries (`started_at` / `finished_at`) use native `new Date().toISOString()` for real UTC moments
- **Linkified descriptions**: Render task/project descriptions via `linkify()` from `$shared/utils/linkify.ts`; the root layout installs `installLinkifyHandler()` for `file://` clipboard-copy fallback
- **Env vars**: `VITE_API_URL` (browser), `API_URL` (server/Docker), `ORIGIN` (CSRF)

## Tasks domain — quick rules

Full detail in [docs/tasks.md](docs/tasks.md). Non-obvious rules to remember while coding:

- **Dependencies**: `depends_on` / `blocks` are `TaskDepRef[]` on responses; API only accepts `depends_on: number[]` on create/update (omit = unchanged, `[]` = clear). Editing `blocks` requires fetching + updating each affected task individually. `blocked: true` disables action buttons and shows `.blocked-icon`. Blocked tasks are hidden from Due Soon; the card of the task that unblocks them lists them with their own and cumulative remaining hours (`dependent_hours` from the API, see docs/tasks.md)
- **Task types**: `standard` / `continuous` / `recurring`. Recurring requires `recurrence: number` (days). In "Due Soon" + "Active Projects", recurring tasks show "Renew" (reschedules `due_at = today + recurrence`) instead of "Done". Everywhere else, Finish sets `finished_at` normally. Use `getStatusLabel()` for badges
- **Priority**: 1 (highest) to 5 (lowest), default `3`. Create omits when default (consistent with `task_type`); update always sends. Client-side priority filter on `/tasks` sections — projects in the tree are always kept regardless of children's priorities
- **Overdue**: `TaskItem` applies `.overdue` class (red) when `due_at < today` on "Due Soon"
- **Project parent**: editable on `/tasks/projects/[id]` via the "Parent project" select. Options come from `GET /tasks/projects/{id}/parent-candidates` (loaded in `+page.server.ts`; the API excludes the project, its whole subtree and finished projects — never recompute that client-side, and don't use `list-fast` for it). `ProjectDetail.save()` sends `parent_id` **only when it changed**; `null` = move to root, omitted = unchanged. The API rejects cycles with `409`

## Calendar domain — quick rules

Full detail in [docs/calendar.md](docs/calendar.md). The traps worth knowing before touching it:

- **Never use `toISOString` from `$shared/utils/datetime` for event times.** That helper keeps the
  wall clock and swaps the zone, which is right for a task's `due_at` and wrong for an
  appointment. Use `localInputToISO` from `$lib/domains/calendar/utils/datetime`
- **An event is a name and a time range** (`id`, `name`, `start_time`, `end_time`): no calendars,
  colours, all-day, recurrence or live stream. Plan blocks link to it by `event_ref` = the event id
- **The source toggle (Events / Plans / Both) lives in `CalendarView`**; `items` is the merged list
  the grids draw, and an event that has a plan block is drawn once, as the block

## Money domain — quick rules

Route: `/money` (private). API base: `/finance/*`. Visible label: "Money", URL, folder (`src/lib/domains/money/`), styles (`src/styles/money.css`), and `moneyApi` follow the English-URL convention used by `/tasks`, `/calendar`.

- **Money values are strings**: every monetary field (`total`, `amount`, `accounts_total`, `month.income/expense/balance`) is `NUMERIC(15,2)` serialized as a JSON string. Keep them as strings end-to-end and only `parseFloat` at format time. Use `formatMoney()` from `$shared/utils/money.ts` (`Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' })` → `1.234,56 €`). There is no per-account currency — the API removed it; everything is EUR
- **Transaction types**: `income` / `expense` / `transfer`. The transaction's category `type` MUST match the transaction's `type` (server enforces). The form filters category options client-side by selected type and resets `category_id` when the type changes
- **Transfers**: `to_account_id` is required iff `type === 'transfer'`, must differ from `account_id`, and must be `null` for income/expense. Hide the destination select unless the type is transfer
- **`occurred_at`**: optional on `POST` (server defaults to `now()`), but **required on `PUT`** — always send it from update flows. Use `toISOString()` / `toLocalDatetime()` from `$shared/utils/datetime.ts` exactly like task `due_at`
- **Account totals are server-maintained**: a Postgres trigger updates `accounts.total` on every transaction insert/update/delete. After any transaction mutation call `invalidateAll()` so the SSR loader refetches `/finance/overview` and account totals reflect the new state
- **Delete conflicts (409)**: `DELETE /finance/accounts/:id` and `DELETE /finance/categories/:id` return `409` when referenced by transactions or other categories. Catch the error message (`includes('transactions')` / `includes('referenced')`) and surface an English toast — don't show a confirmation dialog
- **Category tree**: categories are flat (`parent_id` self-FK). Use `buildCategoryOptions()` from `$lib/domains/money/utils/categoryTree.ts` to flatten into a depth-first list with NBSP-indented `label`s for `<select>` options. The category form's parent picker also walks descendants and excludes them to prevent cycles. The Categories card renders a real expandable tree via `CategoryTreeNode` using the existing `.tree-project-row` / `.tree-children` / `.tree-chevron-btn` classes from `tasks.css`
- **CSS reuse**: `/money` reuses `.tasks-section`, `.task-list`, `.task-item`, `.show-more-btn`, `.tree-*`, `.agenda-day-divider/line/label` from `tasks.css`. The `/money/+layout.svelte` imports both `tasks.css` and `money.css` — root layout does NOT import them. Money-specific additions in `money.css` only: `.money-content` (desktop:`grid-cols-[2fr_1fr]`, mobile single column), `.money-side` (right column with stacked accounts+categories), `.money-tiles` / `.money-tile` (single-row KPI tiles), `.money-tx-row` / `.money-tx-info` / `.money-tx-category` (single-line transaction rows), `.money-type-toggle` (income→success / expense→danger / transfer→primary color overrides on the segmented control), `.amount-positive` / `.amount-negative` / `.amount-neutral`. Also added `.status-badge.expense` modifier in `components.css`
- **Recent transactions**: `/finance/overview.recent_transactions` returns the last 30 days. The list folds at 15 with the standard show-more pattern and is grouped by day using `.agenda-day-divider` (today's group highlighted), reusing the tasks "Due Soon" pattern
- **Overview tiles & MoM change**: `/finance/overview` returns both `month` and `previous_month` (same shape: `income` / `expense` / `balance`). `OverviewCard` renders 6 tiles — Total accounts / Monthly income / Monthly expenses / Monthly balance / **Savings** (`balance / income * 100`) / **% vs prev month** (`(balance − prev.balance) / |prev.balance| * 100`, "—" when prev is `0`). All client-derived; no extra request
- **Tabs**: `/money` has Overview (`/money`) and Budgets (`/money/budgets`) tabs, rendered in `/money/+layout.svelte` with the shared `PageTabs` component (`$lib/shared/components/PageTabs.svelte`, also used by `/tasks` and `/domotics`). Tabs are either links (`href`) or in-page state (`onselect`)
- **Budgets** (`/money/budgets?month=YYYY-MM`, API `/finance/budgets`): a budget is per income/expense category, has a `period` (`monthly`, or `yearly` for once-a-year / irregular expenses like property tax or car maintenance) and is _effective from its period on_. Saving/removing sends `period` and `scope`: `forward` (this period and later) or `once` (this period only; the API restores the previous value in the next one). Yearly budgets come in `yearly` (compared with the whole calendar year, own `year_progress` pace) and render in their own section; `planned_balance` already includes a twelfth of them. Everything is computed server-side — roll-up of subcategories (a subtree budgeted with the other period is left out), nested `depth`, `status` (`ok`/`warning`/`over`, `pending`/`met`), `unbudgeted`, `overspent`, progress, suggestions (`averages` for monthly, `previous_year` for yearly) — never recompute it here. The month lives in the URL (`goto` with `?month=`), the loader falls back to the current month. Controllers: `budgets.svelte.ts` (view state) and `forms/budgetForm.svelte.ts` (sheet). Clicking a row expands the transactions its budget counted (`GET /finance/budgets/{id}/transactions`, read-only `TransactionRow`, folds at 15); the pencil opens the edit sheet. Removing a budget is immediate, no confirmation

### Stats sheets — four BottomSheets opened from the OverviewCard header

The Summary header has four `btn-icon` buttons left of "+ Transaction":

- `chart-line` → **NetWorthSheet** (Net worth evolution): line+area via LayerCake. Range toggle `3M / 6M / 1Y / YTD / All` shared with MonthlyTrendSheet (CSS class `.create-mode-toggle.sheet-range-toggle`). 4 KPI tiles: Current / Change / % Change / Maximum. **Hover** = vertical guide + dot + HTML tooltip with formatted date and value, implemented as `NetWorthHoverLayer.svelte` inside `<Svg>` reading `getContext('LayerCake')`. Granularity is derived: `3M`/`6M` → `week`, `1Y`/`YTD`/`All` → `month`
- `chart-pie` → **CategoryBreakdownSheet** (By category · this month): toggle Expenses / Income / Transfers (`.create-mode-toggle.money-type-toggle`). 2 KPI tiles: Total / Transactions. Tree rendered as a flat indented list with `--cat-depth` CSS variable; chevron expands children. Bar colors switch via `.cat-tree-income .cat-tree-fill` / `.cat-tree-transfer .cat-tree-fill` overrides on the parent `<ul>`
- `chart-column` → **MonthlyTrendSheet** (Income vs expenses per month): hand-rolled SVG (no LayerCake) with `bind:clientWidth` for crisp text — never use `viewBox` + `preserveAspectRatio="none"` for charts that contain text, it stretches glyphs. Two grouped bars per month (success / danger) plus tendency polylines connecting bar tops. Account selector uses a hidden `<span class="select-fit-mirror">` to size the native `<select>` to its selected option + arrow padding. Hover tooltip is positioned near the cursor (`tooltipLeft = clamp(centerX − 100, 4, containerWidth − 204)`), not pinned to a corner
- `arrow-trend-up` → **EstimationSheet** (Net worth estimation): LayerCake line+area like NetWorthSheet, but the path is split into a **solid actual segment** and a **dashed projected segment** sharing a bridge point, rendered by `EstimationPaths.svelte`. Controls (mode toggle + `<input type="month">` start/end) all live in one `.sheet-controls-row` that reuses `.sheet-range-toggle` and `.sheet-account-filter` (the latter's CSS now targets both `select` and `input`). Modes: `rate` (Rate %/mo — compound monthly rate `(last/first)^(1/n) − 1`) and `saving` (Saving €/mo — average monthly delta `(last − first)/n`). **The projection factor is derived server-side from the historical actuals; it is not a user input.** 4 KPI tiles: Last month end (the last actual point, i.e. net worth at the end of the last completed month, not today's total) / Monthly rate or Monthly saving / Final estimate / % Change. Backend response is the object `{ points, rate, saving }`, not a bare array — `EstimationResultSchema` reflects that

### Stats sheets — shared patterns

- **Date ranges**: `3M` / `6M` / `1Y` are inclusive month boundaries — `3M` from today _Apr 15_ means the **first day of `month − 2`** (so Feb 1), not 90 days ago. `YTD` = Jan 1 current year. `All` omits `from` so the backend defaults to the earliest transaction date. Build the start date as `new Date(y, m - (N - 1), 1)`
- **Anti-flicker on filter change**: each sheet uses `let initialLoading = $state(true)` (NOT `loading`). The spinner only shows on the very first fetch; subsequent refetches keep the previous chart rendered until the new data arrives. Reset `initialLoading = true` and `data = []` in the `else` branch of the open `$effect` so reopening starts from a clean slate
- **API fallbacks for SSR errors**: when extending `Overview` (or any other server-loaded shape) update _both_ the Zod schema in `api/money.schemas.ts` _and_ the catch fallback in `routes/money/+page.server.ts` — otherwise SSR breaks when the API is down

### Stats charts — implementation files

```
src/lib/domains/money/components/
  NetWorthSheet.svelte         CategoryBreakdownSheet.svelte    MonthlyTrendSheet.svelte
  charts/
    NetWorthChart.svelte       — LayerCake Area+Line with hover overlay
    NetWorthHoverLayer.svelte  — getContext('LayerCake'), emits hover info up
    EstimationChart.svelte     — LayerCake Area+Line for the projection
    EstimationPaths.svelte     — solid actual segment + dashed projected segment
    AxisYMoney.svelte          — money-aware Y axis (1k/10k/etc shorthand)
    IncomeExpenseBars.svelte   — pure SVG, bind:clientWidth, polylines + tooltip
```

Backend endpoints: `GET /finance/stats/networth`, `/by-category`, `/monthly`. Date ranges follow the rule "missing `from` → earliest transaction date" so omitting `from` is the canonical way to request "All time" data — don't send a sentinel like `2000-01-01`

## Domotics domain — quick rules

Route: `/domotics` (semiprivate), a shell with two tabs — `/domotics/printers` and `/domotics/lights`. `/domotics` itself redirects to the printers tab, and the old `/printers` 308s to `/domotics/printers` so existing bookmarks survive. Client code lives in `src/lib/domains/domotics/{printers,lights}/`; both tabs are interfaces over gv-api, so there is no server code. The shell and everything lights-related is styled in `domotics.css`; printer furniture stays in `printers.css`. Both are imported by `/domotics/+layout.svelte` — the root layout imports neither.

### Uptime tab

`/domotics/uptime`, code in `src/lib/domains/domotics/uptime/`, styled in `uptime.css` (imported by `/domotics/+layout.svelte`). One series, the service: gv-api keeps the history itself (a 30 s heartbeat plus the failover record, see `gv-api/docs/api/uptime.md`).

- **Three kinds of time**: up, down and failover. The percentage counts failover as uptime; the timeline draws it in a darker green (`.uptime-seg.is-failover`) and the legend (`KIND_LABELS`) names it.
- **Nothing polls**: Refresh reads again. `UptimeController.segments` positions the API's windows using its clipped `seconds`, so the bar and the percentage tell the same story.
- **On the backup server** the API answers 503 `unavailable_on_failover` (and `hooks.server.ts` blocks `/domotics` first); the tab shows the message.

### Printers tab

**The printers backend is in gv-api, not here** — PrusaLink, ffmpeg (camera and recordings), file staging and the credentials all live in `gv-api/internal/printers`; see `gv-api/docs/api/printers.md`. This tab is an interface over `/domotics/printers/*`; there is no `+server.ts` in front of it, and gv-web has no ffmpeg, volume or `BODY_SIZE_LIMIT` for it.

- **Controllers call the API through `apiFetch`/`apiUrl`/`authHeaders`** (`$shared/api/client`) because they need raw `Response`/XHR access (uploads, blobs), not schema-parsed JSON. Only the printer list goes through `printersApi` + `fetchAPI`
- **The camera is one MJPEG stream**: `PrinterPanel` asks `/camera/url` for a signed `/camera/stream` URL and points the `<img>` at it (`multipart/x-mixed-replace`, pushed from the API's warm ffmpeg). `<img>` cannot send `Authorization`, hence the signature; on error it backs off 3s and asks for a fresh URL
- **Recordings, posters and downloads use signed URLs** the API puts in the recordings list (`url`, `posterUrl`; relative to the API, so wrap with `apiUrl()`). `<video>` cannot send `Authorization` either. Download is `&download=1`, because the `download` attribute is ignored cross-origin. Bulk delete sends every selected name in one `DELETE ?name=…&name=…` and toasts the `failed` ones
- **The CSP must list the API origin** in `img-src` and `media-src` (`hooks.server.ts`), or the stream, posters and videos are silently blocked. And the root layout sets the client token in `$effect.pre`, not `$effect`: child effects fire their first requests on mount, and a plain parent `$effect` runs after them (first calls went out unauthenticated, the file list loaded once with a 401 and read as "PrusaLink unreachable")
- **Uploads go browser → gv-api**, PUT up to 25 MiB, ordered PATCH chunks above that (the tunnel rejects bodies over 100 MB). The API answers 202 once the bytes are staged and the controller polls `/files/progress` for the printer leg. Several dropped files upload one at a time (a promise chain in `PrinterFilesController.enqueue`), and gv-api queues the printer legs per printer, so rows go `queued` → `uploading` → `waiting` → `sending`
- **Rename is a transfer, not a call**: PrusaLink cannot rename, so `POST /files/rename` makes gv-api copy the file off the printer and back; the row shows `old → new` and goes through `reading` (slow USB read, ~70 KB/s while printing) before `sending`. Only the stem is editable, the extension is kept
- **Prusa Connect data loads after the rest**: print time/material/filament per file (`/files/meta`, merged by `metaOf`) and the chamber temperature (`/chamber`, polled every 15 s by `PrinterController`) come from Connect, so they arrive in their own requests and never hold up the file list or telemetry. Downloads are plain `<a>` links to the signed `downloadUrl` in the listing
- **Stopping a print is armed by a first click** (`.btn-stop-print.is-armed`) and stops on the second: the app has no confirmation dialogs, but a stray click must not throw away a six-hour print
- **The recording controller holds no recording state of its own**, only what the API reports, so a returning page just sees it still going
- **The print history is Prusa Connect's, not ours**: `PrinterHistory` and `PrinterHistoryController` read `GET /domotics/printers/{id}/history` (the last 10 prints, `{state, timePrinting, fileName, material, filamentGrams, filamentMeters}`; a stopped/failed job's amount is pro-rated and shown with `~`), poll every 60 s and show the Connect job states `PRINTING`, `FIN_OK`, `FIN_ERROR` and `FIN_STOPPED` (anything else reads Unknown). gv-api logs in to Prusa Connect for it (unofficial), so nothing is stored here or there. A job whose file is gone has an empty `fileName` and shows as "Deleted file"; when Prusa asks for an emailed code the endpoint answers 502 with a message pointing at `make prusa-login` in gv-api, and the list shows `History unavailable: …`

### Lights tab (BLE bulbs)

**The lights backend is in gv-api, not here** — including the Bluetooth itself, which now runs
on the API host over BlueZ. This tab is an interface over `/domotics/lights*`, reached through
the normal `fetchAPI` client like tasks or money; there is no `+server.ts` in front of it. It
briefly lived in `src/lib/server/`, which made this app a backend and forced gv-android to call
it; see `gv-api/docs/api/lights.md` for the real thing.

- **SSR must not wait on the radio**: the loader races the state read against 1.5s and falls
  back to an empty list, because a cold BLE connect measured ~11s and would otherwise hold the
  page blank for all of it. The client's first poll fills in what missed the cut
- **Writes are optimistic and throttled**: `LightsController` applies a change locally, then
  reconciles with the server's answer. Sliders keep one write in flight per (bulb, control)
  with a trailing send — without it a colour drag queues sixty writes and the bulb stops
  answering. Polling holds back for `POLL_GRACE_MS` after a local change so it can never walk
  the user's action back, though it always takes the server's word on reachability
- **Never infer power from brightness or colour.** Those are separate frames on the hardware;
  a dimmed bulb that is off stays off. Assuming otherwise made the card read "on" over a dark
  room and made "All on" a no-op, since every bulb already looked on
- **Which bulbs exist is editable from this tab**: `AddLightSheet` scans (`GET
/domotics/lights/discover`, which holds the request open for the length of the scan), you pick
  one off the list and name it. `EditLightSheet` renames or removes. Both go through
  `LightsController`, which reloads the registry and forces a state read afterwards — a bulb
  added a second ago has nothing in the API's cache, and a renamed one still has its old name
  there
- **`merge()` builds from the server's list, not the local one**, so a bulb added or removed
  anywhere shows up. Doing it the other way round left the page permanently empty whenever the
  SSR read timed out, because nothing could be added to an empty list
- **Polling pauses while a scan runs** — a scan owns the radio for its whole window, and reads
  fired into it just time out and slow the scan down

## Report domain — quick rules

After a failover gv-api restores the backup server's data on home and keeps a report of what home had besides. This app only reads it. The backend side is `gv-api/internal/{report,restore,failover}`; the whole design is in `aws-failover-plan/Restore.md`.

- **Route `/report`** (private: needs the full `session`; a semiprivate login cannot open it). `+page.server.ts` seeds the status, `ReportScreen` (`reportScreen.svelte.ts`) owns it from then on and polls every 3 s only while the app is held. `report.css` is imported by `/report/+layout.svelte`, not by the root layout.
- **API**: `GET /report` returns `{ mode, merge, error?, report }`; `DELETE /report` dismisses the report (204). `mode` is `normal | hold | merge`, `merge` is `'' | running | done | failed`. While `mode` is not `normal` gv-api answers every other route with 503 `merge_pending`.
- **Views** (`ReportScreen.view`): `waiting` (held, restore not started), `running`, `failed`, `report` (normal and the report has items or an `error`), `none`. `hasContent()` decides the last two. An empty report is not shown and gets no nav link.
- **Items are whole objects** (`base`, `home`, `ec2`, plus `related`, the row each single-column foreign key points at). `changedFields(item, all)` lists only the differing fields unless `all`; `rowTitle` and `relatedTitles` name the row and what it points at; `opLabel` says what home did and what the restored data holds. A new table needs no edit, but a friendly name goes in `LABELS` of `rowTitle.ts`.
- **Root layout**: `+layout.server.ts` calls `failoverStatus(token)` (`src/lib/server/failoverStatus.ts`), which returns `{ locked, report }`. Locked redirects every page except `/report` there; `showReport` puts the Report link in the nav while the app is held or a report is waiting. An unlocked answer is cached 5 s, a locked one never, and an unreachable answer counts as unlocked.
- **`merge_pending` in `fetchAPI`**: any call that answers 503 with `code: 'merge_pending'` sends the browser to `/report` (unless already there) and still throws an `ApiError`; `isMergePending(e)` tests for it.
- Dismissing goes to `/tasks` with `invalidateAll`, so the nav link goes away (the cache may keep it up to 5 s).

## Fitness domain — quick rules

Route `/fitness` (private), code in `src/lib/domains/fitness/`, styles in `fitness.css` (the layout also imports `tasks.css` and `money.css` for the shared section, tile and form classes). API: `gv-api/docs/api/fitness.md`.

- **Exercises come from the API, the rest of a routine is static**: `GET /fitness` returns `exercises` (name, free-text `reps`, `notes`, and the `lifts` logged on each with `last_kg`/`best_kg`); `ExerciseSheet` logs a lift, charts it with `WeightChart` (generic `{id, day, kg}` points, optional goal) and edits or deletes the exercise. `routines.ts` keeps only the day titles, session structure, cardio, stretches, the optional 4th day and progression (Spanish, as written by the user)
- **Every number comes from `GET /fitness`**: goal (65 kg), weekly target (3), weight stats, compliance, streak, and the 12-week series are computed in gv-api. Never recompute them; after any write `FitnessBoard` refetches the overview
- **Linked task**: one task (a continuous one in practice) chosen in `TaskLinkSheet` from `/tasks/tasks/list-fast`. A session is only its day; it stores the linked task as `task_id` and nothing is done to the task itself
- **Linked habits**: `HabitLinkCard`/`HabitLinkSheet` choose the habit that counts sessions and the one that counts weigh-ins (never the same). `PUT /fitness/settings` changes only the fields it is sent, so each link is saved on its own
- **Charts are hand-rolled SVG** with `bind:clientWidth` (`WeightChart`, `ComplianceChart`), like `IncomeExpenseBars`
- **Mobile order**: the two desktop columns use `display: contents` below 1000px and `.fitness-order-*` classes put the routine right after the tiles

## Habits domain — quick rules

Full detail in [docs/habits.md](docs/habits.md).

- **Streaks and period values come from gv-api**; the card only adjusts the period by the value being logged
- **Habits linked in `/fitness`** (`source` `weight` or `workouts`) share its data: logging on the card writes a weigh-in or sessions there. A weight is a metric (the last value, held against the target), not a sum
- **Writes are absolute and go one at a time** (`HabitCard.log`): do not send them in parallel

## Deployment

Push to `main` triggers Gitea Actions deploy (Docker). Active development on `develop` branch, merge to `main` to deploy.
