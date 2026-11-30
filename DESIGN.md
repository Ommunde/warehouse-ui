# Design notes

## How I read the brief
A single shuttle moves pallets between the transfer point **A1** and 24 storage cells (A–E × 1–5). Operations are instant. The product is a small, trustworthy system of record: the map must never show something the database does not hold, and three roles must see different things, enforced on the server.

## Architecture
```
React + TS (Vite)  ──HTTPS/JSON, Bearer token──▶  Django REST API  ──▶  SQLite (local) / Postgres (hosted)
 polling every 3 s                                 services.py holds all stock rules
```
- **UI**: React 18, React Router, plain CSS, no component library. Pages: Map, Shuttle, Dashboard, Users. Operation responses carry the fresh map, so the screen updates instantly; polling (3 s, paused when the tab is hidden) shows other sessions' changes inside the 5 s requirement. A sequence counter stops an older poll from overwriting a newer operation result.
- **API**: Django 5.2 + DRF. Views are thin; `warehouse/services.py` implements load, unload, history and summary so rules live in one place.

### Data model
- `User` (custom, with `role`: admin | auditor | technician) and `AuthToken` (hashed token per login, so one user can hold several sessions).
- `Location` (code, column, row, `is_transfer_point`): 25 rows created by migration.
- `Pallet` (pallet_number, barcode, item_name, quantity, location, loaded_at/by, unloaded_at/by, is_sample). **A pallet is "in the warehouse" while `unloaded_at IS NULL`.** Unloaded pallets are kept, never deleted.
- `StockMovement`: append-only load/unload log (who, what, where, when).
- `Shuttle`: identifier, status, battery, stored values only.

Database constraints (partial unique indexes on in-warehouse pallets) guarantee one pallet per location and unique pallet numbers and barcodes even under races; the service code checks first so users get friendly messages.

## Roles and permissions (enforced in the API, mirrored in the UI)
| Capability | Admin | Auditor | Technician |
| --- | :-: | :-: | :-: |
| Sign in, map, pallet details, shuttle page | ✓ | ✓ | ✓ |
| Load / unload | ✓ | – | ✓ |
| Dashboard (counts, history, pallet list, activity) | ✓ | ✓ | – |
| User administration | ✓ | – | – |

Auditor is strictly read-only (load/unload return 403). The UI hides what a role cannot use, and direct URLs show a "No access" page, but the API is the real gate. Role and active status are re-read from the database on every request, so a role change or removal applies immediately.

## Workflows
- **Load**: validate → lock the destination row → reject A1/unknown/occupied destinations, duplicate pallet number, duplicate barcode → create pallet and a movement record in one transaction → return the pallet and the new map.
- **Unload**: lock the location → reject A1 and empty locations → optional `pallet_id` must match the pallet currently there (prevents unloading a different pallet than the one the user was looking at) → stamp `unloaded_at` and log it. The UI asks for confirmation first.
- **Users**: admin creates auditor/technician accounts, changes their role, resets passwords (ends their sessions), and removes access (deactivates and ends sessions; history keeps the name; access can be restored).

## Assumptions and validation decisions
- Pallet numbers and barcodes are normalised to upper case; both identify a physical pallet, so each must be unique **among pallets currently in the warehouse**. They may be reused after the pallet is unloaded (real pallets and labels are reused). If your barcode is a product code shared by many pallets this rule would need loosening; I chose the stricter reading.
- Quantity: whole number 1–1,000,000. Labels: letters, digits and `. _ / -`. Item name: 1–120 characters.
- Destination must be a free storage location; A1 is never a destination or an unload target.
- Admin accounts can be created only by seeding or the command line; the API cannot create, edit or remove admins. This removes the "last admin locks everyone out" failure and self-demotion.
- Passwords for admin-created users: 10–128 characters, no spaces, Django's common/similar/numeric checks.
- Sessions expire after 24 h; logout ends only that session; the login endpoint is rate limited (60/min per client IP).

## Failure handling
Every error is `{detail, code, fields?}` and the UI shows `detail` plus field-level messages. Conflicts return 409 and the UI refreshes the map so the user sees the current state (for example a location another session just filled). A network failure shows "Can't reach the server", and a failed background refresh keeps the last known map with a notice. A rejected session sends the user to sign in.

## Auditor history: what the chart means
Each bar is **the number of occupied storage locations at the end of that day** (day boundaries in `WAREHOUSE_TIME_ZONE`, default UTC); free = 24 minus occupied. A pallet counts for a day if it was loaded before that day ended and not unloaded before it ended. **Today's bar is the live count**, so the last bar always equals the current map. Values are computed from the pallet ledger, not stored snapshots, so they stay consistent with real operations with no background job.

**Sample history**: `seed_demo` simulates 7 days with a fixed random seed (2026) and target end-of-day counts 8, 11, 10, 14, 13, 16, 15, writing real pallet and movement rows flagged `is_sample`. Dates are relative to the day you seed, the shape is identical every time, and the sample ends in the state shown on the map. It is only written into a database that has no pallets.

## Trade-offs
- Polling over websockets: simpler, robust, well inside 5 s; costs one small request every 3 s per open map.
- Derived history over snapshots: always consistent; the cost is one count query per day (7).
- Bearer token in `localStorage` over cookies: no CSRF or cross-site cookie problems with separately hosted UI/API; weaker against XSS than an HttpOnly cookie. Tokens are hashed at rest and expire.
- Plain CSS and a small hand-written SVG chart: fewer dependencies to install and explain.
- One role per user: simple to reason about and test.

## Deferred work
Self-service password change and lockout after repeated failures; websockets or ETag-based polling; pagination and filtering for the pallet list and activity log; CSV export; admin management through the API with last-admin protection; Postgres in CI; Firefox/WebKit and real-device testing; accessibility audit with a screen reader.
