# AI usage
//todo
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
- Never run against Postgres or on a hosted provider; only SQLite was exercised.
- Chromium only; no real mobile device, Firefox or Safari.
- The strict reading that barcodes are unique per in-warehouse pallet is a design choice (see DESIGN.md).

## Candidate's own review (complete before submitting)
Replace this paragraph with what you personally did: which files you read end to end, what you changed or re-ran yourself, and which parts you can explain without AI. The brief says interviews may be conducted without AI assistance.
