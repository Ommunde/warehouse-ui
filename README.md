# Warehouse floor: React + TypeScript UI

Web app for a small shuttle warehouse (5×5 grid, A1 = transfer point). Technicians load and unload pallets, auditors inspect occupancy and history, admins manage users. Backed by a Django REST API.

| | |
| --- | --- |
| UI repository (this one) | `https://github.com/Ommunde/warehouse-ui` |
| API repository | `https://github.com/Ommunde/warehouse-api` (its README has the backend setup) |
| Hosted UI | `https://warehouse-ui-khaki.vercel.app/`|
(login page: `https://warehouse-ui-khaki.vercel.app/login`) |
| Hosted API | `https://warehouse-api-jmii.onrender.com` |
(`https://warehouse-api-jmii.onrender.com/health/` for status) |

Documents: [DESIGN.md](DESIGN.md) (decisions, data model, history definition) and [AI_USAGE.md](AI_USAGE.md).

**Demo usernames:** `demo_admin`, `demo_auditor`, `demo_technician`. Passwords are supplied separately and are not in this repository.

## Runtimes
- Node.js **20 or newer** (developed on 22; `.nvmrc` = 22), npm 10+.
- API: Python 3.10–3.12 (see the API README).
- Browser tests: Chromium through Playwright 1.63.0 (pinned).

## Run everything locally

1. **API** (in the API repo, with your own disposable passwords):
   ```bash
   pip install -r requirements.txt
   export EVAL_ADMIN_PASSWORD='...' EVAL_AUDITOR_PASSWORD='...' EVAL_TECHNICIAN_PASSWORD='...'
   python manage.py migrate --noinput
   python manage.py seed_demo
   python manage.py runserver 127.0.0.1:8000 --noreload
   ```
2. **UI** (this repo):
   ```bash
   npm install
   API_BASE_URL=http://127.0.0.1:8000 npm start      # http://127.0.0.1:5173
   ```
   `npm start` honours `HOST` and `PORT`. `npm run build` makes a static `dist/` (set `VITE_API_BASE_URL` first).

## Environment variables (UI)
| Variable | Used for |
| --- | --- |
| `API_BASE_URL`, `VITE_API_BASE_URL`, `REACT_APP_API_BASE_URL` | API address baked into the frontend (first one set wins; default `http://127.0.0.1:8000`) |
| `HOST`, `PORT` | dev/preview server (default `127.0.0.1:5173`) |
| `UI_BASE_URL` / `BASE_URL` | where Playwright finds the UI |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_{USERNAME,PASSWORD}` | demo credentials used by the tests; must match what the API was seeded with |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | JSON report path (default `test-results/results.json`) |

`.env.example` lists them with placeholders; a local `.env` is loaded by the Playwright config and is git-ignored.

## Tests
With the API running and seeded, and the UI running:

```bash
npx playwright install chromium     # once
UI_BASE_URL=http://127.0.0.1:5173 API_BASE_URL=http://127.0.0.1:8000 \
EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=... \
npm test
```

`npm test` is non-interactive, writes a full JSON report plus a list report, uses one worker and does not start any server. The suite never embeds credentials; it reads `EVAL_*`.

**What the 11 tests cover** (all drive the real UI against the real API and database):
load through the dialog then unload (map, counts, details, persistence); duplicate pallet and taken location errors; invalid quantity message; a change from another session appearing within 5 s; auditor and technician restrictions in UI **and** API (403); shuttle page; sign-in failure and redirect; dashboard counts and 7-bar history matching live state; admin creates a user, who signs in, then access is removed and the session ends; phone-width layout (no sideways scroll, 25 tappable cells).

Test data: each test picks a free location at run time, uses unique `PW-…` pallet numbers, and unloads what it loaded in `afterEach`, so runs repeat on the same database.

**Recorded result** (Chromium, Node 22, Python 3.12, SQLite, fresh seed, then again on the already-used database): **11 passed, 0 failed, 0 skipped** (~25 s). Machine-readable copy: [`docs/last-playwright-run.json`](docs/last-playwright-run.json). Also passing: API `manage.py test` (12 tests) and `npm run build` (TypeScript strict).

## Known limitations
- Hosted free tiers sleep when idle: the first sign-in after a pause can take up to a minute (the login page says so).
- Automated tests were run against local SQLite only. The hosted site (Render + Neon Postgres) was verified by hand (health check and sign-in).
- Tested in Chromium only (desktop and a 375 px emulated phone), not on real devices, Firefox or Safari.
- Updates use 3-second polling, not websockets. Shuttle values are static database values by design.
- No self-service password change; admin accounts are not editable through the app. See DESIGN.md → Deferred work.
- Session token lives in `localStorage` (simple, but readable by any script on the page).
