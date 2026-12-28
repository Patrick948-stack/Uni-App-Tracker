# Quill

**Plan your applications, draft essays and track decisions in one place.** Quill is an open-source planner for college, transfer, graduate and professional programs.

[Open Quill](https://quill-applications.vercel.app/) · [Use the local-only version](https://patrick948-stack.github.io/Uni-App-Tracker/) · [Run it yourself](#run-locally) · [Roadmap](ROADMAP.md)

## A quick tour

### 1. See what needs attention

The dashboard puts upcoming deadlines beside your next tasks. In this example, the counselor recommendation is due the same day as the early application. **Focus mode** narrows the list to one school.

![Quill dashboard showing two schools, a recommendation request and upcoming deadlines](docs/screenshots/quill-dashboard.png)

Choose **Sign up** to start. Use a unique password of at least 12 characters. Keep **Sync across devices** checked on the main site if you want to continue on a phone. Try the sample data in a separate profile, or add your first university.

Applying to two departments at one university? Choose **Graduate / professional** and add each degree, program and entry term separately. Each application has its own essays, faculty contacts, funding dates and checklist. Confirm requirements and dates with each department.

### 2. Plan around more than deadlines

**Planner → Letters & interviews** lets you record a recommender, set a follow-up date and schedule interviews. **Agenda** brings those dates together with tasks, decisions and application deadlines. Export the filtered list as a calendar file or use **Compare costs** to weigh offers.

![Planner agenda with a recommendation follow-up, an interview, two deadlines and a decision date](docs/screenshots/quill-agenda.png)

### 3. Return to an unfinished essay

**Essays** opens the draft you edited most recently. Try a statement of purpose or paste a school’s prompt, set the word limit and write. Save a snapshot before a major rewrite. **Print / PDF** includes only the active essay.

![Essay editor with a fictional draft about Willow Creek, word count and snapshot controls](docs/screenshots/quill-essays.png)

### 4. Compare drafts and recover a paragraph

Select a highlighted work day in **History**, or open **Version history** from an essay. Expand an edit to compare the earlier and later text. Restoring a version also records the change, so you can go back again.

![History calendar highlighting four work days and comparing two versions of the same draft](docs/screenshots/quill-history.png)

The calendar uses the editing device’s local date. Consecutive changes to the same item within a minute are grouped. The shared history holds up to 100 versions within 350,000 characters. Work dates can outlast detailed entries. **Clear history** removes dates and revisions. Separate snapshots and downloaded files remain.

### 5. Pick up on your phone

<table>
<tr>
<td width="34%"><img src="docs/screenshots/quill-planner.png" alt="Quill in dark mode on a phone with a planner agenda and mobile navigation" width="260"></td>
<td valign="top">

Wait for **Synced** on your laptop. Open [the same site](https://quill-applications.vercel.app/) on your phone, sign in with the same email and password, and tap **Essays**. Your latest synced draft opens without a file transfer.

Use **More** for the planner, history and backups. Tap the moon or sun to switch themes.

**Saved** alone means the current copy is local. If sync pauses, keep that browser’s data and retry when online. Always sign out on shared devices.

</td>
</tr>
</table>

## Protect your essays before you need recovery

| What you have | How to get back in |
| --- | --- |
| Verified account on a site with recovery enabled | Choose **Forgot password?**, request a six-digit email code and set a new password. Sign in again to load your synced work. |
| Recovery file and its separate code | Choose **Forgot password? → Use recovery file**. Pick a fresh local email identifier, select the file and enter the recovery code as its password. |
| Regular encrypted backup | Choose **Restore backup** and use the password that protected that file when it was downloaded. |
| A device that is still signed in | Before signing out, choose **Backup → Create recovery backup**. Store the displayed code separately in a password manager and download the file. |

**Email recovery is available on [Quill’s main site](https://quill-applications.vercel.app/).** Look for “Passwordless login!” from quill-auth. Enter the six-digit code in Quill within three minutes. Check spam before requesting another code. The GitHub Pages version runs locally and supports offline recovery files.

On a configured site, new synced accounts verify during sign-up. Older accounts must sign in with their current password and select **Verify email** before they can recover by email. Never share verification codes. A reset re-encrypts the synced profile and revokes existing server sessions. It cannot unlock an old backup, an unsynced edit or a local-only profile.

A recovery file captures the work present at download time. Make a new one after major edits. Anyone with both the file and its code can read that copy. If you lose your password without a verified recovery method, an accessible session or a recovery file and code, Quill cannot reconstruct your essays.


## Existing profiles and conflicts

- To sync an older profile, close other tabs and choose **Sync an existing profile** on the original device and site. Enter the old profile name, your email and the existing password. Keep using the email afterward. A separately named original stays local.
- Work on one device at a time per account. Each sign-in fetches the latest encrypted copy. If another device saved first, sign out and back in. Write down the recovery name shown in the alert. Enter that name in the email field with the same password on the conflicting device to review its offline edits. Reconcile the changes manually. Keep an encrypted backup before clearing site data.
- If a connection fails mid-session, changes remain encrypted on that device. Retry sync or sign back in when online. Wait for **Synced** before switching devices. The server accepts up to 2,000,000 base64 characters per encrypted profile. Download a backup and reduce stored copies or history if you reach the limit.

## Privacy and security

Different accounts can be open concurrently. A browser lock prevents two tabs editing the same profile. Quill attempts to sign out after 15 minutes without keyboard or pointer input. Always sign out manually on shared devices and use separate browser or operating system profiles when possible.

- Contents and backup files use Web Crypto AES-256-GCM with fresh IVs. PBKDF2-SHA-256 derives the key from the password and a random salt with 600,000 iterations. Use a strong password and avoid saving it on shared devices.
- Email verification and reset send your email address to Descope. Quill receives the address, one-time code and a password-derived encryption key over HTTPS when setting up or resetting recovery. Quill wraps that key with a separate server secret and stores the encrypted result in PostgreSQL. **The recovery server can decrypt enrolled accounts.** Protect your email account with two-factor authentication.
- The sync API receives a SHA-256 identifier derived from normalized email, a separate password-derived authentication secret at sign-in or registration, and encrypted data. Email hashes are guessable. The server stores a hash of the secret, hashes of session tokens and short-lived request counters keyed by hashed IP and action. Hosting providers may see network metadata. Tokens stay in memory, expire after 12 hours and are revoked on successful sign-out. Older names and local recovery names remain visible in browser storage.
- Anyone with access to an unlocked session can read it. Browser extensions, compromised devices and other scripts on the same origin are outside the protection this app provides. Use a trusted, dedicated origin. Never enter portal passwords. The app has not had an independent security audit.
- Clearing site data, losing the password, changing browsers or closing private browsing can cost you access. The optional daily copies keep up to three days inside the same workspace and may include deleted drafts. Use an external encrypted backup for disaster recovery. If storage fills, use the emergency download before retrying or leaving.
- Owners of older unencrypted data should choose **Protect previous local data** on the original site before sharing that browser. The previous local copy is removed only after encrypted storage succeeds. Complete v2 JSON files can also be imported through **Backup** after adding a school. Import replaces the current workspace after confirmation.
- Quill does not submit applications. Calendar and spreadsheet downloads are unencrypted. Check their contents before sharing. A fresh page load needs access to the host.

## Run locally

Use Node.js 24, npm and a modern browser with Web Crypto and Web Locks. Use HTTPS or localhost.

```sh
git clone https://github.com/Patrick948-stack/Uni-App-Tracker.git
cd Uni-App-Tracker
npm ci
npm run dev
```

Open the local URL printed by Vite. To check a change, run the following commands in order. Close other preview servers first.

```sh
npx playwright install chromium
npm run lint
npm run test:e2e
npm run test:recovery
node scripts/benchmark.mjs
```

The browser suite builds the production bundle, starts a local preview and runs Chromium with synthetic data. The recovery test uses that build with disposable PostgreSQL and a simulated inbox. It checks wrong codes, password rotation, session revocation, old accounts and essay history. No provider credentials or real email are required. Run `node scripts/tour.mjs` to refresh the five screenshots with fictional data. See the [roadmap and scorecard](ROADMAP.md) for scope and results.

## Production hosting on Vercel

Use the free [Hobby plan](https://vercel.com/docs/plans/hobby) for this personal, noncommercial project. Import the repository at its root. Vercel builds `dist/` and serves `api/sync.ts`. Connect a dedicated [Neon Free](https://neon.com/docs/introduction/plans) database to production only. Set the server-only `DATABASE_URL` through the integration and redeploy. The first valid POST creates tables. Never prefix the database secret with VITE_. Sync defaults on for vercel.app addresses and requires the production database. For a custom domain set `VITE_SYNC=true` at build time. Avoid preview deployments for real data. Stay within the free allowances. Exceeding them can pause service.

For verified email and password reset, configure [Descope email OTP](https://docs.descope.com/api/otp) on the free plan. Under **Settings → Authentication Methods → One-time Password**, [enable API and SDK calls](https://docs.descope.com/auth-methods/otp/settings). Use a three-minute expiry and three retries. Supply the project ID as `DESCOPE_PROJECT_ID` or `NEXT_PUBLIC_DESCOPE_PROJECT_ID`. Generate a random 32-byte secret with `openssl rand -hex 32` and set it as the server-only `QUILL_RECOVERY_KEY` in production. Securely retain this value. Replacing or losing it breaks recovery for existing accounts. Keep secrets out of Git, client bundles and logs. Redeploy and confirm that `GET /api/sync` returns `recovery: true`, then verify delivery to a mailbox you control. The configuration flag alone cannot confirm delivery.

Use the stable production address for student work. Browser storage is separate on preview deployments, localhost and GitHub Pages. Download an encrypted backup before switching addresses and restore it on the destination site.

## Backup hosting on GitHub Pages

GitHub Pages supports [public repositories on GitHub Free](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). Use a dedicated GitHub account or organization if other projects sharing its Pages origin are untrusted. Stay within the hosting and Actions allowances.

1. Fork the repository publicly and enable Actions. In **Settings → Pages**, select **GitHub Actions** as the source.
2. Run **Actions → Publish Quill → Run workflow** from `main`. The workflow runs lint and browser tests and uploads only `dist/`. Take the published URL from the deploy job.
3. Re-run the workflow when ready to release an update. No paid domain or server is required. Other static HTTPS hosts can serve `dist/` after `npm run build`. Relative assets and hash routes support project subpaths.

## Development

Quill uses React, TypeScript, Vite, Tailwind, Zustand, Zod, DOMPurify and Playwright. The original JavaScript implementation is in `legacy-vanilla/`. For the author's transfer application story and the earlier design, see the [original project notes](https://github.com/Patrick948-stack/Uni-App-Tracker/blob/7c53bedd65aa976d05683358ce8fec569abe607b/README.md).

Contributions are welcome. Use fictional data in tests and screenshots. Never commit real applications, backups, credentials or test traces. Released under the [MIT License](LICENSE).
