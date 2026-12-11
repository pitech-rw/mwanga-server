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

Or register an independent **rider** account (no fleet owner needed; returns a token immediately):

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

The JWT guard reloads the user on every request, so `stationId` / role changes apply immediately.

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

Lifecycle: `assigned → completed`, or `assigned → failed | cancelled`. A completed swap can only move to `reversed` via refund. Any other transition returns `swaps.invalidTransition`.

1. `POST /swaps/nfc-tap` with `{ "nfcToken": "<card token>" }` (`swaps:operate`) — the rider taps their NFC card. Returns the same payload as `GET /batteries/serial/:serial` for the pack on the rider's bike (battery, `station`, `bike`, `rider` + `riderWallet`) plus the tapped `card`. Fails with `swaps.cardInactive`, `swaps.cardUnassigned`, `swaps.riderNoBike` or `swaps.bikeNoMountedPack`. `GET /batteries/serial/:serial` still works to confirm a pack by serial.
2. `GET /stations/:stationId/available-batteries` — list shelf packs (`swaps:operate`).
3. `POST /swaps/assign` — ids, serials, the tapped **`cardId`** (must be the rider's active card, else `swaps.cardUserMismatch` / `swaps.cardInactive`) and operator-read **`incomingSoc`** (0–100; not BMS). Incoming must be ≤ `SWAP_MAX_INCOMING_SOC` (default 20). The signed-in swapper is the operator and must be assigned to `stationId` (admins may pass `swapperId`). One open swap per bike/rider. The payer wallet must cover the worst-case fee (`SWAP_FULL_BATTERY_FEE × (100 − incomingSoc)/100`) or `swaps.insufficientBalanceForSwap`. Rate and incoming SOC are stored on the swap. **No wallet debit yet.**
4. After install: `POST /swaps/:id/battery-percentage` — multipart **`file`** + **`outgoingSoc`**. Finalizes `swap.fee`; locked afterwards (admin may redo).
5. `POST /swaps/:id/complete/completed` — blocked until step 4. In one transaction (row-locked, so parallel calls charge once): fee is debited from the payer wallet (rider wallet; owner accounts pay from the fleet wallet), `paymentReference = LTX-<ledger tx id>`, bikes/packs swap custody, pack SOC and `cycleCount` are updated. `failed` / `cancelled` release the reserved pack and charge nothing.
6. `POST /swaps/:id/refund` (`swaps:override`) — reverses the captured fee (`swap_refund` ledger tx) and marks the swap `reversed`.

`POST/PATCH /swaps` (admin) only create/edit open swap records and cannot set status or money fields; `DELETE /swaps/:id` cancels an open swap (no hard delete).

## Finance & ledger

All money moves through `LedgerService.postTransaction`: balanced lines (Σdebit = Σcredit, ≥ 2 lines, ≤ 2 decimals), integer-cent arithmetic, account rows locked (`FOR NO KEY UPDATE`) before the balance changes, DB CHECKs (no negative wallet/company balance, one holder per wallet, one account per line). Every cached balance is `Σcredit − Σdebit` of its lines (credit +, debit −).

| Flow | Ledger transaction |
|------|-------------------|
| Bank deposit → company | `adjustment`: `company_float_source` (kind `clearing`) → company account |
| Company → agent float | `float_topup` (agent wallets only) |
| Agent top-up (rider/owner) | `agent_topup`: agent float debit **cash collected** + `promo_expense` debit **discount** → target wallet credit **amount**. Numbered receipt for riders *and* owners. |
| Swap fee | `swap_fee` (`swap-fee:<swapId>` idempotency key): wallet → `swap_fees` (+ `tax_payable` for inclusive VAT when `SWAP_FEE_VAT_RATE_BPS` > 0) |
| Refund | `swap_refund`: reverses the capture |
| Erasure with forfeited balance | `forfeiture`: wallet → `forfeited_balances` |

System accounts (`swap_fees`, `tax_payable`, `promo_expense`, `forfeited_balances`, `company_float_source`) are created at boot (`RevenueAccount.kind`: revenue / expense / liability / clearing). Discounts (`TOPUP_DISCOUNT_JSON`) are company-paid: the rider pays `amount − discount`, the wallet gets `amount`. Top-up idempotency keys are scoped per agent and must repeat the same wallet + amount.

**Reconciliation** (`reconciliation:read`, granted to `office_manager`/admin): `GET /reconciliation/summary` (stored balance vs ledger per account, unbalanced transactions), `GET /reconciliation/agents/:id/statement` (float bought, cash collected vs receipts, float on hand), `GET /reconciliation/swap-revenue` (daily revenue/VAT/refunds, swaps paid without ledger entry). Re-seed role defaults (`npm run seed:permissions-dev -- --reset-defaults`) or add the permission via `PUT /roles/:id/permissions` on existing databases.

## Quick post-migrate check

npm run db:verify  
npm run migration:status