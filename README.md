# Quill

An open-source planner for undergraduate, transfer, graduate and professional applications. Keep a separate record for every program, even when two share a university. [Open Quill](https://quill-applications.vercel.app/) for encrypted cross-device sync or use the [local-only backup](https://patrick948-stack.github.io/Uni-App-Tracker/).

![Quill dashboard with sample applications](docs/screenshots/quill-dashboard.png)

## Get started

1. Choose **Sign up**. Enter your email address and a unique password of at least 12 characters. Leave **Sync across devices** selected on the main site to work from a laptop and phone. Email is a sign-in identifier. There is no email verification or password reset.
2. Add a university or try the demo data in a separate workspace. For a master's, doctorate or professional degree, choose **Graduate / professional**. Enter the program, degree and term. Add another application for each program.
3. Open a university profile to edit its deadline. Graduate profiles also hold faculty contacts, funding terms and follow-up dates. Existing undergraduate entries can be converted in the profile. Customize suggested requirements in **Tracking** using the department's instructions.
4. **Guided Research** offers undergraduate or graduate questions. In **Essays**, start fresh or choose a prompt such as a statement of purpose. Save a snapshot before a major revision. **Print / PDF** prints the active title and text. Quill reopens the most recently edited essay.
5. **Planner** combines dated tasks, applications, letters, interviews, funding and decisions. Use the school selector for requests and interviews. Calendar exports reflect the current filters. CSV exports include all records. Both are unencrypted, so check the contents before sharing.
6. Compare annual costs in USD. Include tuition waivers in grant aid once. Stipends appear separately. Leave unknown amounts blank. Confirm every deadline, amount, timezone and requirement with the institution.
7. Check **History** for active days and recent changes. **Essays → Version history** filters the list to the selected essay. Expand an entry to compare changed fields and restore the whole item. Restoring records another change. Edits to the same item within a minute are grouped. Up to 100 versions fit within a shared 350,000 character limit. Work dates use the editing device’s local calendar and can outlast versions. Deleted content may remain in history. **Clear history** removes dates and versions, leaving snapshots and separate backups intact.
8. Wait for **Synced**, then **Sign out**. On your phone open the same main site, **Sign in** and choose **Essays**. **Saved** alone means the work is local. Use **Backup → Download encrypted backup** regularly. Restore a file from **Restore backup** with a fresh local email identifier and the original password.

## Existing profiles and conflicts

- To sync an older profile, close other tabs and choose **Sync an existing profile** on the original device and site. Enter the old profile name, your email and the existing password. Keep using the email afterward. A separately named original stays local.
- Work on one device at a time per account. Each sign-in fetches the latest encrypted copy. If another device saved first, sign out and back in. Write down the recovery name shown in the alert. Enter that name in the email field with the same password on the conflicting device to review its offline edits. Reconcile the changes manually. Keep an encrypted backup before clearing site data.
- If a connection fails mid-session, changes remain encrypted on that device. Retry sync or sign back in when online. Wait for **Synced** before switching devices. The server accepts up to 2,000,000 base64 characters per encrypted profile. Download a backup and reduce stored copies or history if you reach the limit.

## Privacy and recovery

Different accounts can be open concurrently. A browser lock prevents two tabs editing the same profile. Quill attempts to sign out after 15 minutes without keyboard or pointer input. Always sign out manually on shared devices and use separate browser or operating system profiles when possible.

- Contents and backup files use Web Crypto AES-256-GCM with fresh IVs. PBKDF2-SHA-256 derives the key from the password and a random salt with 600,000 iterations. Use a strong password and avoid saving it on shared devices.
- The sync API receives a SHA-256 identifier derived from normalized email, a separate password-derived authentication secret at sign-in or registration, and encrypted data. Email hashes are guessable. The server stores a hash of the secret, hashes of session tokens and short-lived request counters keyed by hashed IP and action. Hosting providers may see network metadata. Tokens stay in memory, expire after 12 hours and are revoked on successful sign-out. Older names and local recovery names remain visible in browser storage.
- Anyone with access to an unlocked session can read it. Browser extensions, compromised devices and other scripts on the same origin are outside the protection this app provides. Use a trusted, dedicated origin. Never enter portal passwords. The app has not had an independent security audit.
- Clearing site data, losing the password, changing browsers or closing private browsing can cost you access. The optional daily copies keep up to three days inside the same workspace and may include deleted drafts. Use an external encrypted backup for disaster recovery. If storage fills, use the emergency download before retrying or leaving.
- Owners of older unencrypted data should choose **Protect previous local data** on the original site before sharing that browser. The previous local copy is removed only after encrypted storage succeeds. Complete v2 JSON files can also be imported through **Backup** after adding a school. Import replaces the current workspace after confirmation.
- There is no email delivery or admissions submission. Calendars are one-time downloads. A fresh page load needs access to the host.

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
node scripts/benchmark.mjs
```

The browser suite builds the production bundle, starts a local preview and runs Chromium with synthetic data. The benchmark uses that build. See the [roadmap and scorecard](ROADMAP.md) for scope and results.

## Production hosting on Vercel

Use the free [Hobby plan](https://vercel.com/docs/plans/hobby) for this personal, noncommercial project. Import the repository at its root. Vercel builds `dist/` and serves `api/sync.ts`. Connect a dedicated [Neon Free](https://neon.com/docs/introduction/plans) database to production only. Set the server-only `DATABASE_URL` through the integration and redeploy. The first valid POST creates tables. Never prefix the database secret with VITE_. Sync defaults on for vercel.app addresses and requires the production database. For a custom domain set `VITE_SYNC=true` at build time. Avoid preview deployments for real data. Stay within the free allowances. Exceeding them can pause service.

Use the stable production address for student work. Browser storage is separate on preview deployments, localhost and GitHub Pages. Download an encrypted backup before switching addresses and restore it on the destination site.

## Backup hosting on GitHub Pages

GitHub Pages supports [public repositories on GitHub Free](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages). Use a dedicated GitHub account or organization if other projects sharing its Pages origin are untrusted. Stay within the hosting and Actions allowances.

1. Fork the repository publicly and enable Actions. In **Settings → Pages**, select **GitHub Actions** as the source.
2. Run **Actions → Publish Quill → Run workflow** from `main`. The workflow runs lint and browser tests and uploads only `dist/`. Take the published URL from the deploy job.
3. Re-run the workflow when ready to release an update. No paid domain or server is required. Other static HTTPS hosts can serve `dist/` after `npm run build`. Relative assets and hash routes support project subpaths.

## Development

Quill uses React, TypeScript, Vite, Tailwind, Zustand, Zod, DOMPurify and Playwright. The original JavaScript implementation is in `legacy-vanilla/`. For the author's transfer application story and the earlier design, see the [original project notes](https://github.com/Patrick948-stack/Uni-App-Tracker/blob/7c53bedd65aa976d05683358ce8fec569abe607b/README.md).

Contributions are welcome. Use fictional data in tests and screenshots. Never commit real applications, backups, credentials or test traces. Released under the [MIT License](LICENSE).
