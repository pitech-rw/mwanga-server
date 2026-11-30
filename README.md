# Mwanga Server 

## API documentation

With the server running (`npm run start:dev`), open:

- Swagger UI: `http://localhost:3005/api/docs`
- OpenAPI JSON: `http://localhost:3005/api/docs-json`

## Authentication

All API routes require a **Bearer JWT** except `GET /health`, `POST /auth/login`, `POST /auth/signup`, `POST /auth/forgot-password`, and `POST /auth/reset-password`.

1. Set `JWT_SECRET` (and optionally `JWT_EXPIRES_IN`) in `.env` — see `.env.example`.
2. If the database has no users yet, create the first admin:

```bash
BOOTSTRAP_ADMIN_PASSWORD='your-password' npm run bootstrap:admin
```

3. Sign in:

```bash
curl -s -X POST http://localhost:3005/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"admin","password":"your-password"}'
```

Or register a **rider** account (returns a token immediately):

```bash
curl -s -X POST http://localhost:3005/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"username":"jane","firstName":"Jane","lastName":"Rider","email":"jane@example.com","password":"your-password"}'
```

Use the returned `accessToken` as `Authorization: Bearer <token>` on other requests.

`GET /auth/me` returns the current profile, permissions, and role. Query `view=persona` (default) or `view=full` controls field visibility. **`User.type` must equal `Role.name`** (same values as seeded roles); misconfigured accounts get **403** on `/auth/me` and login.

Creating users: set **`type` only** (e.g. `swapper`, `office`); `roleId` is resolved from the matching role. Valid types are listed in `USER_TYPE_NAMES` in `permission-catalog.ts`.

User passwords are stored as bcrypt hashes (`passwordHash`). New users must include a `password` on `POST /users`.

### GDPR-style account erasure

Self-service erasure scrubs direct PII on `User` (and linked `Owner` / `Agent` portal rows) while keeping `User.id` for swaps, violations, and ledger history.

| Endpoint | Who |
|----------|-----|
| `POST /auth/erasure-request` | Signed-in user starts a request (`admin` / `office` / `office_manager` / `swapper` → `pending_approval`) |
| `POST /auth/erasure-request/confirm` | `rider` / `owner` / `agent` / `viewer` confirm with password (immediate erasure; request row created if missing) |
| `GET /auth/erasure-request` | Latest request for the signed-in user |
| `GET /admin/erasure-requests` | `system:admin` — pending staff requests |
| `POST /admin/erasure-requests/:id/approve` \| `reject` | `system:admin` |

`DELETE /users/:id` remains operational **deactivation** (PII retained). Erasure is separate.

## Permissions

Permission strings use `{resource}:{action}` and are stored on each `Role` in the `Permission` table. The canonical list lives in `src/auth/permission-catalog.ts`.

| Resource | Permissions |
|----------|-------------|
| system | `system:admin` (bypasses all checks) |
| users, roles, bikes, cards, batteries, stations, wallets | `{resource}:read`, `:write`, `:delete` |
| swaps | `swaps:read`, `swaps:operate` (assign + complete), `swaps:write`, `swaps:delete`, `swaps:override` (manual assignment override) |
| incidents | `incidents:read`, `incidents:write` (swapper: open + reply), `incidents:review` (office_manager: Q&A + mark damaged / dismiss) |

Default roles (bootstrap on server start when a role has **zero** permissions):

| Role | Intended use |
|------|----------------|
| `admin` | Full access via `system:admin` |
| `office` | Back-office CRM + inventory; read-only on swaps |
| `office_manager` | Office + user admin + destructive CRM/swap admin |
| `swapper` | Station executive workflow + read-only context |
| `agent` | Field agent: own float wallet; tops up a rider or owner wallet (`POST /agents/top-ups`). Cannot operate swaps or credit a company account |
| `owner` | Fleet proprietor portal: own owner record, wallet, bikes, riders in fleet, swaps |
| `rider` | Rider self-service: own swaps; personal wallet (read); own user record; stations directory (full list for discovery) |
| `viewer` | Read-only across resources (same row visibility as `office` / back-office dashboards) |

Assign users a **`type`** matching their job; permissions come from the role with the same name.

**Role permission API** (for admin UI):

| Method | Path | Permission |
|--------|------|------------|
| `GET` | `/roles/permission-catalog` | `roles:read` |
| `GET` | `/roles`, `/roles/:id` | `roles:read` — includes `permissions: string[]` |
| `PUT` | `/roles/:id/permissions` | `roles:write` — body `{ "permissions": ["bikes:read", ...] }` full replace |

After changing a role’s permissions, users with that role must **re-login** so `/auth/me` and JWT reflect the new set.

**Seeding:** `npm run seed:permissions-dev` bootstraps missing default permissions only (does not change roles that already have permission rows). **`npm run seed:permissions-dev -- --reset-defaults`** force-replaces built-in roles from `DEFAULT_ROLE_PERMISSIONS` (destructive). To fix legacy rows where `type` ≠ `Role.name`, run `npm run align:user-types -- --sync-role-name`.

### Read scoping (row-level)

Coarse permissions (`*:read`) are enforced by `PermissionsGuard`. On top of that, **list and get-by-id handlers** apply row-level rules in `src/auth/read-scope.ts`:

| User type | Scope (summary) |
|-----------|------------------|
| `admin` (`system:admin`) | Full data; JWT includes `adminBypass` |
| `office`, `office_manager`, `viewer` | Full read on all resources below |
| `rider` | Own `User` row; own swaps (`userId`); personal wallet (`Wallet.userId`); full station list (read-only directory) |
| `swapper` | Assigned station only (JWT includes `stationId`): that station, batteries at that station, swaps at that station; bikes/cards tied to swaps at that station or `userId` on the asset |
| `agent` | Own agent record and float wallet; exact phone lookup of a rider or owner to top up. Station list is unrestricted. Bikes and cards assigned to them (`userId`); violations they reported or where they are offender |

**Re-login** after changing `stationId` or role permissions so the JWT picks up `stationId` and `adminBypass`.

How to make changes to the model
0. edit src/prisma/contract.prisma
1. npm run contract:emit
2. npm run migration:plan -- --name commit-message

   If you see `MIGRATION.PLAN_ORIGIN_UNKNOWN`, `migration plan` is offline and needs a starting contract. Either set the `db` ref to the tip of the migration graph (hash from `npx prisma migration list`, usually the `to` of the latest folder under `migrations/app/`), then plan again:

   ```bash
   npx prisma migration ref set db <hash-prefix>
   npm run migration:plan -- --name your-change
   ```

   Or pass `--from` once:

   ```bash
   npm run migration:plan -- --name your-change --from 6d58290
   ```

   Commit `migrations/app/refs/db.json` when the ref changes.

3. Review migrations/app/<timestamp>_<name> (DDL preview in plan output; check ops.json / migration.ts)
4. npm run db:migrate:show
5. npm run db:migrate
6. npm run db:verify and npm run migration:status



If the planner refuses (rename vs drop, type changes, required fields on existing rows), use flags from prisma migration plan --help: --rename, --delete, --convert, --backfill.

Do not use db update for production if you want versioned migrations; use plan + migrate.

## Battery incidents (swapper → office review)

Swappers report a faulty pack at their station. Office managers (or admin) review on the web console: ask follow-up questions, **mark damaged** (battery → `faulty`, returned to warehouse, not swappable), or dismiss.

```bash
# Open incident (swapper JWT)
curl -s -X POST http://localhost:3005/incidents \
  -H "Authorization: Bearer $SWAPPER_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"batteryId":1,"description":"Cracked casing and erratic voltage"}'

# Swapper reply when status is awaiting_swapper
curl -s -X POST http://localhost:3005/incidents/1/messages \
  -H "Authorization: Bearer $SWAPPER_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"body":"Photo attached at intake; pack was dropped."}'

# Office manager: ask a question, mark damaged, or dismiss
curl -s -X POST http://localhost:3005/incidents/1/messages \
  -H "Authorization: Bearer $MANAGER_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"body":"Can you confirm the serial matches the label?"}'

curl -s -X POST http://localhost:3005/incidents/1/mark-damaged \
  -H "Authorization: Bearer $MANAGER_TOKEN"
```

Optional photo: `POST /uploads/incident-photo` (multipart, `incidents:write`).

## Swap operator flow (app)

1. `GET /batteries/serial/:serial` — confirm incoming pack on the bike.
2. `GET /stations/:stationId/available-batteries` — list shelf packs (`swaps:operate`).
3. `POST /swaps/assign` — body: rider/bike/station/swapper ids plus `incomingBatterySerialNumber` and `outgoingBatterySerialNumber`. Server quotes a fee from `SWAP_FULL_BATTERY_FEE` and pack SOCs (incoming must be ≤ `SWAP_MAX_INCOMING_SOC`, default 20); response includes `assignment.feeQuote`. Fee is stored on the swap; **no wallet debit yet**.
4. After physical install: `POST /swaps/:id/battery-percentage` (multipart `file`, `swaps:operate`).
5. `POST /swaps/:id/complete/collected`, then `installed`, then `completed` — blocked until step 4; on **`completed`**, the quoted fee is debited from the **rider personal wallet** (`Wallet.userId`). `failed` / `cancelled` do not require a photo or capture payment.

## Quick post-migrate check

npm run db:verify  
npm run migration:status