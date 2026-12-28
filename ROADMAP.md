# Quill improvement plan

Keep the tracker useful offline and preserve existing saved data. Check boxes after verification. Ship each milestone independently.

## Protect existing work
- [x] Inspect storage, routes, test setup and the README backlog.
- [x] Reject incomplete or ambiguous backups. Preview replacement counts, allow cancellation and test restore after reload.
- [x] Sanitize rich text on import and paste. Verify formatting survives.
- [x] Add storage quota warnings and real recoverable daily backups with retention controls.

## Make deadlines actionable
- [x] Combine open tasks and active school deadlines into a searchable agenda with urgency filters and school links.
- [x] Download all-day calendar events and separate school and task spreadsheets without private notes or credentials.
- [x] Add recommendation requests with status, due date, follow-up and school association.
- [x] Add interview scheduling, preparation notes and decision dates to the agenda.

## Help applicants make decisions and write
- [x] Compare annual costs after grants, preserve missing values and link to calculators.
- [x] Offer optional essay starters without overwriting drafts.
- [x] Print or save a clean essay copy as PDF.
- [x] Show per-school task and checklist progress.
- [x] Add historical progress charts after collecting real history.

## Verify and release
- [ ] Check production build, lint, browser suite and phone layout. Document usage and limitations.
- [ ] Audit keyboard and screen reader flows on real devices.
- [x] Prepare opt-in demo hosting with sample data and route fallback.
- [ ] Design authenticated sync, revocable reviewer access, calendar subscriptions and email reminders with privacy controls before enabling network services.
- [ ] Evaluate native mobile support after testing the responsive workflows.

## Acceptance scorecard • target above 95%

Score the local application planner, not an admissions portal. Each of 25 checks earns 4 points only with evidence. Target all 25 in this pass, rerun failures, and block release on data loss or broken build regardless of points. No credit for plans. This is a project rubric, not a population crash probability.

- Usefulness (32) — add and focus a school, complete a task, save an essay, filter combined deadlines, track recommendations, compare net costs, calendar download, spreadsheet download.
- UI (20) — desktop navigation, 390px navigation without horizontal overflow, keyboard access to new tools, readable dark mode, helpful empty states.
- Speed (16) — production localhost median of five fresh visits to usable dashboard under 1.5s, warm agenda under 500ms, initial JS under 400 KiB gzip, filter 500 tasks under 500ms.
- Reliability (24) — reject malformed files, cancel restore safely, restore after reload, sanitize rich text, preserve rapid edits, no uncaught errors in stress run.
- Engineering (8) — production build and lint clean, complete Chromium suite green.

Compare planning workflows against [Common App requirements](https://recsupport.commonapp.org/recommendersupport/s/article/Where-can-I-find-the-Requirements-Grid) and [BigFuture cost planning](https://bigfuture.collegeboard.org/pay-for-college/get-started/college-costs-and-college-lists). Their strengths include published school requirements and cost research. Our opportunity is organizing personal work across platforms, tracking individual offers and exporting it privately. Manual data entry remains a disadvantage.

## Public release gates
- [x] Original name, scalable logo and consistent responsive layout.
- [x] MIT source and a zero-cost static hosting workflow.
- [x] Separate encrypted local workspaces, explicit lock, idle lock and encrypted backup transfer.
- [x] Verify independent concurrent users, incorrect passphrases, recovery and return to saved essays. Block release on failed isolation.

## Graduate applications
- [x] Separate degrees, programs and entry terms at the same institution across search, tasks, essays and exports.
- [x] Add faculty outreach, funding deadlines, stipend terms, graduate research guidance, writing starters and a customizable checklist.
- [x] Verify multiple programs survive locking, reopening and encrypted transfer.
