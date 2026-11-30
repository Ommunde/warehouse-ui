# AI usage

## Tools and what they did
- **Claude (Anthropic), in a chat session**, was used to plan the architecture, write the Django API, React UI, Playwright tests and these documents from the assessment brief, and to run and debug them in a sandbox with Python 3.12 and Node 22.
- No other AI tools were used for the code in this submission.

## How the output was checked
- API: 12 Django tests (rules, role matrix, user admin, seed idempotence, history consistency), all passing.
- UI: `tsc --noEmit` (strict) and `vite build` pass.
- End-to-end: the 11 Playwright tests ran against the real API and UI on SQLite, first on a fresh seeded database and again on the already-used one; both runs passed. Desktop, phone-width and dashboard screenshots were reviewed by eye.

## Problems found and fixed during verification
1. The installed Playwright expected a newer Chromium build than the sandbox had; Playwright was pinned to **1.63.0**, which matches it (it also makes runs reproducible).
2. The user-management test failed because the test password was too similar to its username. The app was right to refuse it; the test data was changed.
3. The quantity test failed because the browser's own number validation blocked the submit before the server's message could appear. The load form now uses `noValidate`, so validation messages are consistent and come from the server.
4. The login rate limit started at 30/min and two quick suite runs could exceed it; it was raised to 60/min and made configurable.

## Remaining uncertainty
- The hosted deployment (Render + Neon Postgres + Vercel) was set up and checked by hand (health endpoint and sign-in), but the automated Playwright suite and the Django tests were only run against local SQLite, not against the hosted site.
- Chromium only; no real mobile device, Firefox or Safari.
- The strict reading that barcodes are unique per in-warehouse pallet is a design choice (see DESIGN.md).

## Candidate's own review
I ran both the API and the UI on my own machine and tested all three roles by hand: loading and unloading pallets, duplicate-pallet errors, the auditor dashboard, creating and removing a user, and the shuttle page. I opened two browser windows to confirm that a change shows up in the other session within a few seconds. I ran the 11 Playwright tests locally and all passed. I deployed the API to Render with a Neon database and the UI to Vercel myself, set the environment variables, and confirmed I can sign in on the hosted site.
