# TripSplit — Design

Status: approved by Harshita, 2026-12-07.
Event: GDG IIT Patna × Hack2Skill PromptWars. Solo. Deadline **8 Dec 2026, 18:00 IST**.

## Intent

A collaborative group-trip web app: plan a multi-stop route with travel modes, let people join/leave mid-trip, track shared expenses, and produce a fair, deterministic end-of-trip analysis with minimal settlement payments. Judges open a public URL and run the Section 5 edge cases on the live site, so **correctness of money logic and uptime matter more than breadth**.

## Goals (scored base — Section 4)
- Trip: name, origin, destination, dates, base currency. Invite via link + join code. Join time recorded. Mark member left from a date. Roles: Admin, Member. Shared data across users (realtime).
- Route: origin, destination, N intermediate stops; add/remove/edit/reorder/insert-in-middle; mode per leg (car/cab, bus, train, flight, bike/two-wheeler, walking); per-stop arrival/departure, stay duration, notes.
- Expenses: title, amount, category (stay, food, transport, activities, shopping, other), date, single payer, participants. Split: equal among selected, exact amounts. Late-joiner/early-leaver default exclusion with admin override. Fixed/up-front costs. Exact rounding.
- Live balances per person.
- Close trip → total + per-person spend, category chart, day-wise chart, paid vs consumed, minimised settlement.
- Light and dark mode (follows system, user toggle, persisted).
- Mobile-first responsive UI with consistent design system; loading/empty/error states; fast expense entry.
- Public deployment + GitHub + README (+ `.env.example`).

## Non-goals
- Native mobile app. Multi-currency conversion. Percentage/shares split types. Password accounts / email login. Receipts OCR.

## Anti-goals (fail even if it "works")
- Any money computed by an LLM.
- Shares that don't sum to the expense total.
- A sleeping / dead deployment link at judging time.
- Secrets in the repo.

## Constraints
- Code written within event window; OSS libs declared in README.
- Free tiers. External APIs (map tiles, Gemini) must fail gracefully.

## Approaches considered
| Approach | Trade-off | Verdict |
|---|---|---|
| **Next.js + Supabase on Vercel** | Never sleeps; Postgres transactions; built-in Realtime and anonymous auth. Less familiar than Angular. | **Chosen** |
| MEAN (Angular/Express/Mongo) | Candidate's strongest stack; but free Render/Railway cold starts (~50 s) risk a "dead link" penalty, and Socket.io layer must be hand-built. | Rejected |
| Firebase (Firestore) | Realtime + hosting; but no SQL transactions/joins for shares & balances, harder integrity. | Rejected |

## Architecture

```
Browser (Next.js App Router, React, Tailwind, shadcn/ui)
   │  supabase-js (anon key, RLS)        ▲ Realtime (postgres_changes per trip)
   ▼                                      │
Supabase Postgres ── RPC functions (create_expense, join_trip, reorder_stop, close_trip)
   │                   run in one transaction; integer paise; version checks
   └─ RLS: a user sees a trip only if they are a member of it
Next.js route handlers (server): /api/suggest (Gemini, optional), /api/cron/keepalive
Pure TS domain lib (src/lib/money/*): split, eligibility, balances, settlement — unit-tested with Vitest,
  mirrored by the RPC for writes; reads compute balances client-side from shares.
```

### Identity
Supabase anonymous sign-in. First visit asks for a display name. Join flow: `/join/[code]` → name → `join_trip(code, name)` RPC inserts `members` row with `joined_at = now()`, role `member`. Creator is `admin`. Admin may also add "guest" members (no device) by name.

### Data model (Postgres)
- `trips(id uuid, name, origin, destination, start_date, end_date, currency char(3), join_code text unique, status 'open'|'closed', created_by, created_at, closed_at)`
- `members(id, trip_id, user_id null, display_name, role 'admin'|'member', joined_at timestamptz, left_at timestamptz null, color)`
- `stops(id, trip_id, position double precision, name, lat, lng, arrive_at, depart_at, notes, mode_from_prev text null, version int, updated_at)` — origin is first stop, destination last; `mode_from_prev` is the leg mode from the preceding stop. Insert between A and B → position = (A+B)/2; new stop's leg defaults to `car`; B keeps its mode (now the new→B leg). Renormalise positions when gap < 1e-6.
- `expenses(id, trip_id, title, amount_minor bigint, category, spent_on date, paid_by member_id, split_type 'equal'|'exact', is_fixed bool, created_by, version int, created_at, updated_at, deleted_at)`
- `expense_shares(expense_id, member_id, amount_minor bigint, primary key(expense_id, member_id))`
- `settlements_paid(id, trip_id, from_member, to_member, amount_minor, paid_at)` (extra)
- `activity(id, trip_id, actor, kind, payload jsonb, at)` (extra)

### Money rules (deterministic)
- All amounts in integer minor units (paise).
- **Eligibility default** for an expense dated D: members with `joined_at::date ≤ D` and (`left_at` null or `left_at::date > D`). Fixed costs (`is_fixed`) use the same date rule as other expenses (the flag is only a label), so a Day 1 hotel entered later does not default-include a Day 4 joiner. UI preselects eligible; admin may tick ineligible people (explicit include). Non-admins cannot include ineligible people.
- **Equal split**: base = floor(total / n); remainder r distributed +1 to the first r participants sorted by member id (stable, deterministic).
- **Exact split**: sum(shares) must equal total; else reject.
- Shares are frozen at write time; later joins/leaves do not rewrite history. Editing an expense recomputes its shares.
- **Net balance** = paid − consumed. Payer's own share is consumption, not debt to self.
- **Settlement**: greedy largest-creditor vs largest-debtor until all zero → ≤ n−1 transfers; cycles collapse automatically because only net balances are used. Minus already-marked-paid settlements.

### Concurrency
- Every mutable row has `version`; updates go through RPC `... where id=$1 and version=$2` → on 0 rows return conflict; client shows "Someone else just changed this — refreshed" and reloads.
- Stop reorder via fractional positions (no mass rewrite → no clobbering).
- Realtime: subscribe to `trips/members/stops/expenses/expense_shares` filtered by `trip_id`; on change, refetch the affected query (TanStack Query invalidation). Refresh fallback always works.

### Screens (mobile-first)
1. Landing / Create trip
2. Join (`/join/[code]`)
3. Trip home — header, live balances, quick add
4. Route — stop timeline, leg mode chips, add/insert/reorder; map (extra)
5. Expenses — list grouped by day; Add expense sheet (amount → title/category → payer → split)
6. People — members, join/leave dates, roles, invite link/QR
7. Summary (closed trip) — totals, charts, paid vs consumed, settlement plan

### Extras (priority order; each must work live and be in README)
1. Seeded "Rajasthan Trip" demo matching Section 9
2. Route map (Leaflet + OpenStreetMap, no key)
3. Mark settlement paid + UPI deep links (`upi://pay?...`)
4. AI stop suggestions (Gemini, server-side key, cached, graceful fallback) — suggestions only
5. Activity feed
6. CSV export
7. PWA installable

### Operations
- Vercel hosting; Supabase free project. Daily Vercel cron hits `/api/cron/keepalive` (one cheap query) so the project is not paused before evaluation ends.
- Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only, seeding), `GEMINI_API_KEY` (optional), `CRON_SECRET`. Committed `.env.example` only.

## Left to the builder
- Exact component library composition, chart styling, copy text, icon set (lucide).
- Whether reads use a SQL view or client-side reduce for balances (either fine; must match the tested TS lib).
