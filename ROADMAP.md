# Quill improvement plan

Encrypt work on the device, offer optional sync and preserve existing saved data. Check boxes after verification. Ship each milestone independently.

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
- [x] Check production build, lint, browser suite and phone layout. Document usage and limitations.
- [ ] Audit keyboard and screen reader flows on real devices.
- [x] Prepare opt-in demo hosting with sample data and route fallback.
- [x] Add email and password sign-in, preserve old profiles and provide optional encrypted sync on Vercel with Neon Free.
- [x] Verify a live laptop-to-phone handoff in separate Chromium sessions, reject stale writes and recover both drafts.
- [x] Show a local-date work calendar and filterable before/after history with restoration and retention controls.
- [x] Test interrupted uploads, retry, wrong passwords, stale edits and version restoration.
- [ ] Test physical iOS and Android devices and complete an independent security review.
- [x] Test email verification, legacy enrollment, session revocation and password reset preserving essays and revisions with a simulated inbox and disposable PostgreSQL.
- [x] Provide an independent encrypted recovery file and code for local and synced profiles.
- [x] Activate Descope Free and confirm a live email arrives in the test inbox.
- [ ] Complete the live verification and password reset round trip.
- [ ] Evaluate reviewer permissions and calendar subscriptions within free hosting limits.
- [ ] Evaluate native mobile support after testing the responsive workflows.

## Acceptance scorecard • target above 95%

Score the local application planning workflows. Each of 25 checks earns 4 points only with evidence. Target all 25 in this pass, rerun failures, and block release on data loss or broken build regardless of points. No credit for plans. These checks do not estimate a real-world crash rate.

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

## Results for the sync and history release

**25 of 25 local checks passed (100 points).** This measures the checklist above. The score does not predict an individual student's satisfaction, establish security or rank Quill against other tools.

| Area | Passed | Points | Evidence |
| --- | ---: | ---: | --- |
| Usefulness | 8/8 | 32 | [Core flow](tests/e2e/core-flow.spec.ts), [planner](tests/e2e/planner.spec.ts), [essays](tests/e2e/essays.spec.ts) and [two programs at one university](tests/e2e/graduate.spec.ts) |
| UI | 5/5 | 20 | [Keyboard and automated accessibility](tests/e2e/accessibility.spec.ts), [desktop](docs/screenshots/quill-dashboard.png), [dark phone view](docs/screenshots/quill-planner.png) and empty-state tests. The original eight routes passed a 390px layout check. The [history test](tests/e2e/history.spec.ts) checks 360px. |
| Speed | 4/4 | 16 | [Local benchmark](scripts/benchmark.mjs) measured 284 ms median from navigation through scripted local sign-in to the dashboard, 50 ms warm planner, 194 KiB gzip for requested JS and 192 ms to filter 500 tasks. |
| Reliability | 6/6 | 24 | [Recovery and isolation tests](tests/e2e/restore.spec.ts), [rapid essay edits and paste](tests/e2e/essays.spec.ts) and zero uncaught page errors during the benchmark. |
| Engineering | 2/2 | 8 | Clean install, production build, lint and 19 Chromium tests passed, including [sync conflict recovery](tests/e2e/sync.spec.ts). |

The benchmark used five fresh local Chromium contexts with encrypted synthetic data. Dashboard times were 284, 276, 177, 293 and 292 ms. Automated typing excludes human time, and localhost excludes public network latency. Repeat with the commands in the [README](README.md). The UI review covers a subset of interactions and themes. Test on real devices and with assistive technology before making broader accessibility claims.

### When to use another tool

| Student need | Useful starting point | Where Quill helps |
| --- | --- | --- |
| Build a college list | [BigFuture's free planning guide](https://bigfuture.collegeboard.org/media/pdf/bigfuture-planforcollege-flyer.pdf) | Keep individualized notes and compare actual offers after shortlisting programs. |
| Check participating colleges' requirements | [Common App requirements grid](https://recsupport.commonapp.org/recommendersupport/s/article/Where-can-I-find-the-Requirements-Grid) | Bring manually verified deadlines together across portals, including graduate departments. |
| Submit a graduate application | The department's own application portal | Track separate faculty conversations, statements, funding, recommendations and interview prep. |
| Work across devices or collaborate live | A shared spreadsheet or document | Quill syncs encrypted drafts between sign-ins. Use a shared document for live co-editing. |
