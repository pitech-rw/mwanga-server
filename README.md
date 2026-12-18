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
| dashboard | `dashboard:read` (Overview, Riders and Stations tabs; see [Dashboard](#dashboard) for Finance and Sales) |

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

## Pagination (list endpoints)

These list endpoints support opt-in, cursor-based pagination:

`GET /swaps`, `/users`, `/wallets`, `/batteries`, `/bikes`, `/cards`, `/incidents`, `/violations`

Pagination is **opt-in**. A request without `limit` or `cursor` returns the whole list, in the same order, exactly as before. Existing clients need no changes.

### Requesting pages

| Query parameter | Meaning |
|-----------------|---------|
| `limit` | Page size, 1–100. Sending it turns pagination on. Defaults to 50 when only `cursor` is sent. |
| `cursor` | The value of the previous page's `X-Next-Cursor` header. Send it back unchanged; it is opaque, so don't parse it or build it yourself. |

The response body is still a plain JSON array. When more rows follow, the response has an **`X-Next-Cursor`** header. On the last page the header is absent. That's the only end-of-list signal: a full page can be the last one, and a short page means the list is done.

```js
let cursor;
do {
  const qs = new URLSearchParams({ limit: '50', ...(cursor && { cursor }) });
  const res = await fetch(`${API}/swaps?${qs}`, { headers: { Authorization: `Bearer ${token}` } });
  render(await res.json());
  cursor = res.headers.get('X-Next-Cursor') ?? undefined;
} while (cursor);
```

`X-Next-Cursor` is listed in CORS `Access-Control-Expose-Headers`, so browser code can read it. Mobile apps don't use CORS.

Paging works alongside each endpoint's filters and read scope. For example, `GET /users?type=rider&activeOnly=true&limit=20` pages through active riders only. Keep the same filters on every page of one walk.

Errors (`400`): `limit` outside 1–100 or not a number; unknown query parameters; a malformed cursor (`code: pagination.invalidCursor`).

### Order

Pages are always **newest first** by `createdAt`. Rows created in the same millisecond are ordered by `id`, newest first, so every row appears exactly once across pages even while new rows are being added. New rows created after you fetched page 1 don't appear in later pages; fetch page 1 again to see them.

Unpaged responses keep their old order, which has no `id` tie-break. The two can therefore differ only between rows created in the same millisecond, with one exception below.

### Fleet owners: `GET /users` lists their own account in date order when paging

When a fleet owner calls `GET /users`, the list is their own account plus the riders in their fleet. Paging changes where the owner's own account appears:

| Request | Where the owner's own account appears |
|---------|----------------------------------------|
| Unpaged (no `limit` / `cursor`) | **First**, then the fleet's riders, newest first. This is unchanged. |
| Paged | **By its `createdAt`, like every other row.** Owner accounts are usually created before their riders, so it is usually on the **last** page, not the first. |

A cursor needs one consistent order across pages, so a paged list can't pin one row to the top. If a screen shows the owner at the top of their fleet list, don't rely on the first row of page 1. Load the owner from `GET /auth/me` and show it separately, and skip that `id` when it turns up in the pages. Filters still apply: with `activeOnly=true` a deactivated owner account is left out, as before.

### Implementation notes

- **Unrestricted lists** page in SQL (`ORDER BY "createdAt" DESC, id DESC LIMIT n + 1`, keyset cursor), so memory and response time stay flat as tables grow. This covers admin and office reads, and single-query scopes such as a rider's swaps or a station's batteries.
- **Small scoped lists** that are merged from several queries page in memory with the same cursor and order:
  - a swapper's bikes and cards;
  - non-admin incidents and violations;
  - a fleet owner's users;
  - a user's own record.

  Each of these is limited to one station or one user.
- **`GET /users?registered=true|false`** also pages in memory, because the registration check reads every wallet. Moving it into SQL is still to do.
- Helpers live in `src/pagination/`. To add paging to another list endpoint:
  1. Accept `PaginationQueryDto`. If the endpoint already has a query DTO, extend `PaginationQueryDto` instead: two `@Query()` DTOs reject each other's keys under `forbidNonWhitelisted`.
  2. In the service, return `listPage(filteredCollection, page)`, or `pageRows(rows, page)` for merged lists.
  3. In the controller, return `sendPage(res, …)` and decorate the handler with `@ApiPaginatedOkResponse(...)`.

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
5. `POST /swaps/:id/complete/completed` — blocked until step 4. In one transaction (row-locked, so parallel calls charge once): fee is debited from the payer wallet (rider wallet; owner accounts pay from the fleet wallet), `paymentReference` = the fee's ledger `reference` (`ltx_…`; `NOFEE-<swapId>` when the fee is 0), bikes/packs swap custody, pack SOC and `cycleCount` are updated. `failed` / `cancelled` release the reserved pack and charge nothing.
6. `POST /swaps/:id/refund` (`swaps:override`) — reverses the captured fee (`swap_refund` ledger tx) and marks the swap `reversed`.

`POST/PATCH /swaps` (admin) only create/edit open swap records and cannot set status or money fields; `DELETE /swaps/:id` cancels an open swap (no hard delete).

## Finance & ledger

All money moves through `LedgerService.postTransaction`: balanced lines (Σdebit = Σcredit, ≥ 2 lines, ≤ 2 decimals), integer-cent arithmetic, account rows locked (`FOR NO KEY UPDATE`) before the balance changes, DB CHECKs (no negative wallet/company balance, one holder per wallet, one account per line). Every cached balance is `Σcredit − Σdebit` of its lines (credit +, debit −).

| Flow | Ledger transaction |
|------|-------------------|
| Bank deposit → company | `adjustment`: `company_float_source` (kind `clearing`) → company account |
| Company → agent float | `float_topup` (agent wallets only) |
| Agent top-up (rider/owner) | `agent_topup`: agent float debit **cash collected** + `promo_expense` debit **discount** → target wallet credit **amount**. Numbered receipt for riders *and* owners. |
| Agent commission | `agent_commission` (`agent-commission:<top-up tx id>` idempotency key, so at most one per top-up): `agent_commissions` (expense) → agent float. Posted in the same DB transaction as the top-up. Amount = `AGENT_COMMISSION_RATE_BPS` of the **cash collected** (default 200 = 2%; a company-funded discount earns nothing), rounded down to the cent, capped by `AGENT_COMMISSION_MAX` when set. Rate and amount are stored on the receipt row; the printed receipt does not show them. |
| Swap fee | `swap_fee` (`swap-fee:<swapId>` idempotency key): wallet → `swap_fees` (+ `tax_payable` for inclusive VAT when `SWAP_FEE_VAT_RATE_BPS` > 0) |
| Refund | `swap_refund`: reverses the capture (`reversesTransactionId` = the capture) |
| Erasure with forfeited balance | `forfeiture`: wallet → `forfeited_balances` |

**References.** Three different identifiers, never mixed:

| Field | Example | What it is |
|-------|---------|------------|
| `AgentTopUpReceipt.receiptNumber`, `Sale.saleNumber` | `TU-2026-000042`, `SL-2026-000007` | Our numbered documents: one gapless counter per series (`ReceiptSequence`, row-locked in the issuing transaction) that restarts at 1 every year. The year is the calendar year in `RECEIPT_TIMEZONE`. |
| `LedgerTransaction.reference` | `ltx_01KCPZ6E8Q7W3N5V2R4T6Y8B0D` | Every ledger entry's own id: `ltx_` + ULID. Opaque (says nothing about volume), sorts by time, never null. Printed on top-up receipts as the transaction ref and stored in a swap's `paymentReference`. |
| `LedgerTransaction.externalReference` | `TU-2026-000042`, a MoMo or bank transaction id | The counterparty's reference: the receipt number for cash, else the payment's reference. Unique, so the same proof of payment is recorded once. Empty for entries with no counterparty (swap fees, commissions, refunds, forfeitures). |

Refunds point at the entry they reverse with `reversesTransactionId` (unique, so an entry is reversed once).

**Support lookup** (`receipts:read`): `GET /transactions/lookup?q=` finds one transaction from a top-up receipt number (`TU-…`), sale number (`SL-…`), ledger reference (`ltx_…`) or a recorded payment reference (MoMo, bank, cash receipt). Case does not matter for `TU`/`SL`/`ltx_`. `kind` is `topUp` (receipt, agent, customer, balances, and the next wallet entries), `sale` (open with `GET /sales/:id`) or `ledger` (any other entry, with wallet holders and its swap); unknown numbers answer 404 `lookup.notFound`.

System accounts (`swap_fees`, `tax_payable`, `promo_expense`, `agent_commissions`, `forfeited_balances`, `company_float_source`) are created at boot (`RevenueAccount.kind`: revenue / expense / liability / clearing). Discounts (`TOPUP_DISCOUNT_JSON`) are company-paid: the rider pays `amount − discount`, the wallet gets `amount`. Top-up idempotency keys are scoped per agent and must repeat the same wallet + amount.

**Reconciliation** (`reconciliation:read`, granted to `office_manager`/admin): `GET /reconciliation/summary` (stored balance vs ledger per account, unbalanced transactions), `GET /reconciliation/agents/:id/statement` (float bought, cash collected vs receipts, commission earned vs receipts, float on hand), `GET /reconciliation/agent-commissions` (commission, top-ups and cash collected per agent for `[from, to)`), `GET /reconciliation/swap-revenue` (daily revenue/VAT/refunds, swaps paid without ledger entry; days are counted in `tz`, an IANA zone such as `Africa/Kigali`, default UTC). Agents see their own commission with `GET /agents/me/commissions?from&to` (totals plus one row per top-up). Re-seed role defaults (`npm run seed:permissions-dev -- --reset-defaults`) or add the permission via `PUT /roles/:id/permissions` on existing databases.

## Dashboard

Product performance in one place, for back office and leadership. The North Star is **completed swaps per day**: every unit of revenue comes from one, and it moves only when demand (riders with balance), supply (charged packs) and operations (a staffed station) all work. Each tab covers one branch of that tree.

Every endpoint takes the Revenue page's query (`from` and `to`, ISO dates or datetimes for `[from, to)`, left out for all time; `tz`, an IANA zone such as `Africa/Kigali`, default UTC). Days are counted in `tz` and stop at now for a period still running. Sums run in Postgres; only totals and per-day rows cross the wire. A `live` block adds the state now, with follow-up lists capped at 50 rows (most recent first) beside uncapped counts. Pass `live=false` to skip it, for example when fetching the previous period for a comparison.

| Endpoint | Permission | Answers |
|----------|------------|---------|
| `GET /dashboard/overview` | `dashboard:read`; `revenue` is `null` without `reconciliation:read` | Completed swaps per day, completion rate, active riders, SOC (and kWh) delivered, minutes from assign to complete, revenue per swap; daily and hour-of-day series. Now: ready packs, stations short of stock, stale charging, swaps open too long, open incidents |
| `GET /dashboard/riders` | `dashboard:read` | Active riders over 1, 7 and 30 days, stickiness, sign-ups and activation, swap frequency, segments (independent, fleet, owner-rider), top-ups. Now: lapsed riders, wallets that cannot pay for a swap, idle bikes, riders without a usable card |
| `GET /dashboard/stations` | `dashboard:read`; station revenue needs `reconciliation:read` | Per station: swaps, share, completion, p50/p90 minutes, swappers, refunds, SOC in and out, stock. Incidents per 1,000 swaps by pack model. Now: packs by status and location, SOH and cycle distribution, replacement watchlist, battery turns |
| `GET /dashboard/finance` | `reconciliation:read` | Net revenue, VAT, refunds, revenue per active rider; top-ups with promo and commission; agent activity and receipt/ledger mismatches; bike-sale collections. Now: balances, agents short of float, ledger health, prepaid days of cover |
| `GET /dashboard/sales` | `sales:read` and back-office read (owners get 403) | Sales booked, discount, plan mix, handovers, paid off, collections by method. Now: pipeline, PAR1/7/30 and aging, collection rate, expected collections, buyers on credit whose bike stopped swapping |

**Definitions** (`src/dashboard/`):

- **Completed swaps**: `completedAt` in range, including swaps refunded since (a refund keeps `completedAt`). Failed and cancelled swaps count by `failedAt` and `cancelledAt`. Completion rate = completed ÷ (completed + failed + cancelled).
- **Active riders**: distinct riders with a completed swap. Stickiness = 1-day ÷ 30-day active riders.
- **Revenue** comes from the Revenue page's own report (`ReconciliationService.swapRevenueDaily`), so the two always agree: fees net of VAT, minus refunds.
- **Minimum balance**: `(100 − SWAP_MAX_INCOMING_SOC)/100 × SWAP_FULL_BATTERY_FEE`. Below it, assign turns the rider away whatever SOC their pack comes in at; `null` when the fee is not configured. The wallet checked is the one that pays: the fleet wallet for an owner-operator, else the rider's own.
- **Battery turns**: completed swaps ÷ packs in service at stations or on bikes ÷ days. kWh figures cover only packs with `capacity` set; `kwhCoverage` gives the share.
- **PAR N**: balance outstanding on delivered sales more than N days overdue ÷ all outstanding. Collection rate = paid ÷ due to date, from the instalment schedule in `src/sales/sale-schedule.ts`.
- **Ledger health** (unbalanced transactions, accounts whose cached balance drifted from their lines, swaps whose payment status and fee entry disagree) reads the whole ledger, so it is on Finance only. `healthy` does not include drift: read `accountsWithDrift` beside it.

Cut-offs for the follow-up lists (fewer than 2 ready packs, charging untouched for 4 h, swap open 30 min, lapsed after 7 quiet days, and so on) are in `src/dashboard/dashboard-thresholds.ts`. Every response echoes them as `thresholds`, so the web labels match what the server counted.

**Rollout.** Migration `20261218T1159_dashboard_indexes` adds the indexes these queries use (swap outcome timestamps, status, rider by completion, ledger transactions by kind and date, top-up receipts by date); the `migrate` service applies it. `dashboard:read` is a default for `office`, `office_manager` and `viewer`, but bootstrap only fills roles with no permissions, so add it to those roles on existing databases with the Roles screen or `PUT /roles/:id/permissions`. That call replaces the whole list, so send the role's current permissions plus `dashboard:read`. Users then sign in again. Leaders on `viewer` accounts see money only if their role also gets `reconciliation:read`.

## Quick post-migrate check

npm run db:verify  
npm run migration:status