# Edge cases: how TripSplit handles them and how each was verified

The hackathon's "Section 5" brief is not in the repo, so this list covers the edge cases named in the design spec
and plan (Review Focus) plus the ones found while testing. Money rules live in `src/lib/money/*` (pure, unit tested)
and are mirrored by the Postgres RPCs (`supabase/migrations/0003_rpc.sql`).

Verification keys: **TS** = Vitest (`npm test`), **SQL** = rolled-back script run on the hosted project
(`supabase/tests/rpc_test.sql`, `demo_test.sql`), **UI** = manual steps in the browser against hosted Supabase
(7 Dec 2026), **2B** = two separate browser contexts (`localhost:3100` and `127.0.0.1:3100` have separate storage,
so each gets its own anonymous user).

| # | Scenario | How the app handles it | Verified |
|---|---|---|---|
| 1 | **Late joiner** (joins Day 4, expense dated Day 2) | Eligibility is by trip-local (Asia/Kolkata) day: `joinedAt` day ≤ expense day. Not preselected in the expense sheet, shown greyed ("joined Day 4"). Non-admins cannot include them (`ineligible`); admins can. History is never rewritten when someone joins. | TS `eligibility.test.ts` "excludes late joiner…"; SQL `rpc_test` "ineligible", "admin override", IST day boundary; UI back-dated expense on a trip with a Day-6 joiner (Neha not preselected; admin ticks her → 50050/50050); non-admin via REST → `ineligible` |
| 2 | **Fixed/up-front cost entered after the joiner arrives** | `is_fixed` is only a label; same date rule as any expense, so a Day 1 hotel entered later does not default-include a Day 4 joiner. | TS "fixed cost entered later still excludes late joiner"; SQL "Hotel … ineligible" |
| 3 | **Early leaver** (marked left from a date) | `leftAt` day > expense day is required; excluded on and after the leave day. Their past shares stay; they still appear in balances and settlement until square. | TS "excludes leaver on leave day…", `settle includes departed member`; SQL "departed member keeps history", leaver `ineligible` |
| 4 | **Uneven rounding** (₹1.00 / 3, 1 paisa / 2) | Integer paise only. `equalSplit`: floor base, remainder +1 to the first r members sorted by member id (byte order). SQL uses `order by member_id::text collate "C"` and the same arithmetic. Shares always sum exactly to the total. | TS `equalSplit(100,[a,b,c]) = 34/33/33`, 500 random sums; SQL 100 over 3 = 34/33/33 in id order, 1 over 2 = 1/0 |
| 5 | **Exact split that doesn't add up** | Save disabled in the UI until remaining is 0; server rejects with `sum_mismatch`. | TS `validateExact`; SQL `sum_mismatch` |
| 6 | **Circular debts** (A→B→C→A) | Only net balances are settled, so cycles cancel; result has ≤ n−1 transfers, deterministic tie-break by id. | TS "circular debt → []", "200 random cases clear all balances with ≤ n−1 transfers" |
| 7 | **Payer not a participant / payer only / empty split** | Payer's own share is consumption, not debt to self; payer-only nets zero; empty participant list is rejected (`invalid`). | TS `netBalances payer-only nets zero`, `equalSplit throws on empty`; SQL "payer-only share", `[]` → `invalid` |
| 8 | **Two people edit the same expense/stop** | Every mutable row has a `version`; stale save → `conflict`, toast "Someone else just changed this — showing the latest.", the edit sheet closes and fresh data is shown. Never a silent overwrite. | SQL stale expense/stop/delete → `conflict`; UI+2B: Browser2 saved first, Tester's stale save showed the toast, sheet closed, list showed Browser2's title |
| 9 | **Stop inserted many times in the same gap** | Fractional positions via `positionBetween`; `renormalise_stops` rewrites to 1..n when the gap < 1e-6. | TS "positionBetween after 60 inserts stays ordered"; SQL `renormalise_stops`; UI insert "Kolhapur" between Pune and Goa → position 1.5, mode Train, 10:30 IST |
| 10 | **Mode per leg** | `mode_from_prev` on the destination stop of each leg (car, bus, train, flight, bike, walk); validated server-side. | SQL invalid mode → `invalid`; UI changed Kolhapur→Goa to Flight and the DB row changed (version bump) |
| 11 | **Closed trip** | Expenses/stops are read-only (`trip_closed`); summary is final; admin can reopen; marking settlements paid still works. | SQL `trip_closed`, `record_payment` on closed trip; E2E `settle.spec.ts` closes and reopens from the ⋯ menu |
| 12 | **Non-admin tries admin actions** | `not_admin` for close/reopen, role change, mark left, add guest. A trip must keep ≥ 1 admin. | SQL `not_admin` ×4, last-admin demotion → `invalid` |
| 13 | **Joining twice / bad code** | `join_trip` is idempotent per user; unknown code → `not_found`; closed trip → `trip_closed`. | SQL double join returns the same trip with one member row |
| 14 | **Outsider access** | RLS: rows readable only by trip members; no direct writes; anonymous (not signed in) role has no table or RPC access. | SQL outsider counts = 0 for every table, direct insert/update/delete → permission denied, `anon` denied |
| 15 | **Live collaboration** | Supabase Realtime on all trip tables; members refetch on any change and on window focus. | UI+2B: a second user joining (REST) and a second browser's expense edit both appeared in the other browser without a refresh |
| 16 | **Demo trip (Section 9 numbers)** | `clone_demo_trip` gives each visitor an isolated copy (Aman admin; Neha joins Day 4). Balances Aman +4,900 / Riya −1,700 / Karan −2,900 / Neha −300; settlement 3 payments. | SQL `demo_test.sql` (Neha consumed 30000, balances sum to 0); TS `scenario.test.ts`; UI demo button → home and summary pages |
| 17 | **Trip entered late by its creator** | Creator's join time is the earlier of now and the trip's first day, so they are eligible for back-dated expenses (migration 0008). Found during UI testing. | SQL "creator joined on trip day one" |
| 18 | **Payment marked by mistake** | Undo removes the record and the payment is due again. Allowed for the recorder, payer, payee or an admin (migration 0009), also on closed trips. | SQL `undo_payment_test.sql`; E2E `settle.spec.ts` |

## Not covered / known limits

- Anonymous identity is per browser: clearing site data loses access to a trip unless someone re-invites that person
  (an admin can add a guest or mark the old member left).
- Supabase advisors: the "signed-in users can execute SECURITY DEFINER function" and "anonymous access policies"
  warnings are by design (RPCs and member-only select policies use anonymous sign-in, and every function checks
  `auth.uid()` membership). "Leaked password protection" does not apply (no passwords).
