# TripSplit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a live, mobile-first collaborative trip planner with multi-stop routes, late-joiner-aware expense splitting and minimised settlement by 8 Dec 2026 18:00 IST.

**Architecture:** Next.js App Router frontend on Vercel talks to Supabase (Postgres + Realtime + anonymous auth) through supabase-js under RLS. All writes that touch money go through Postgres RPC functions in one transaction; a pure TypeScript domain library (`src/lib/money`) holds the canonical split/balance/settlement rules and is unit-tested; the RPC mirrors the split rule.

**Tech Stack:** Next.js 15 (TypeScript), Tailwind CSS 4, shadcn/ui, lucide-react, TanStack Query, @supabase/supabase-js + @supabase/ssr, Recharts, @dnd-kit, react-leaflet (extra), @google/genai (extra), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-07-tripsplit-design.md`

**Design frames:** `design/tripsplit.pen` (Pencil) — screens 1–7 of the spec.

## Global Constraints
- Money is integer minor units (`bigint` / `number` paise). Never floats in storage or split math.
- Expense and settlement logic is deterministic code. LLM output never computes or alters money.
- Categories exactly: `stay, food, transport, activities, shopping, other`.
- Travel modes exactly: `car, bus, train, flight, bike, walk` (UI labels: Car/Cab, Bus, Train, Flight, Bike/Two-wheeler, Walking).
- Roles exactly: `admin`, `member`.
- Shares for every expense sum exactly to `amount_minor`.
- No secrets committed; `.env.example` lists every variable.
- Every user-facing list has loading, empty and error states.
- Mobile-first: designed at 390 px width, must work up to desktop.
- Light and dark mode: every colour comes from CSS variables defined for `:root` (light) and `.dark`; `next-themes` with System / Light / Dark toggle in the header; charts and map read the same tokens.
- Every extra feature must work on the deployed site and be listed in README.

## Review Focus
1. **Two clients edit the same expense/stop** → second save gets a conflict message and fresh data, never silent overwrite. Test: Task 3 `update_expense rejects stale version`.
2. **Member joins today, expense back-dated to Day 1** → member not preselected; non-admin cannot add them; admin can. Test: Task 2 `eligibleMembers excludes late joiner`, Task 3 `create_expense rejects ineligible participant for non-admin`.
3. **Expense amount with 0 or 1 participants / payer not a participant** → zero participants rejected; payer-only expense yields zero net effect. Test: Task 2 `equalSplit throws on empty`, `netBalances payer-only expense nets zero`.
4. **Stop inserted many times in the same gap** → positions stay strictly ordered (renormalise). Test: Task 2 `positionBetween after 60 inserts stays ordered`.
5. **Member who leaves and has unsettled balance** → still appears in balances and settlement. Test: Task 2 `settle includes departed member`.

---

### Task 1: Scaffold, tooling, first deploy

**Files:**
- Create: Next.js app at repo root (`src/app`, `src/components/ui/*` via shadcn), `vitest.config.ts`, `.env.example`, `src/lib/supabase/{client.ts,server.ts}`, `src/app/providers.tsx` (QueryClientProvider)
- Test: `src/lib/money/__tests__/smoke.test.ts`

**Interfaces:**
- Produces: `createBrowserClient(): SupabaseClient`, `createServerClient(): Promise<SupabaseClient>`; design tokens in `src/app/globals.css` matching the Pencil file variables (`--primary`, `--accent`, `--bg`, `--card`, `--muted`, `--success`, `--danger`, radius 16px, font Plus Jakarta Sans).

- [ ] **Step 1:** `npx create-next-app@latest . --ts --tailwind --app --src-dir --eslint --use-npm`; `npx shadcn@latest init`; add components `button card input label sheet dialog tabs badge select checkbox toast avatar skeleton dropdown-menu`.
- [ ] **Step 2:** Install deps listed in Tech Stack; add `"test": "vitest run"`.
- [ ] **Step 3:** Smoke test `expect(1).toBe(1)`; run `npm test` → PASS.
- [ ] **Step 4:** `.env.example` with `NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=`, `SUPABASE_SERVICE_ROLE_KEY=`, `GEMINI_API_KEY=`, `CRON_SECRET=`. `.gitignore` includes `.env*` except `.env.example`.
- [ ] **Step 5:** Push to GitHub, import into Vercel, set env vars; deployed URL returns 200.
- [ ] **Step 6:** Commit `chore: scaffold next.js + supabase + vitest`.

### Task 2: Pure domain library (money + ordering)

**Files:**
- Create: `src/lib/money/types.ts`, `split.ts`, `eligibility.ts`, `balances.ts`, `settlement.ts`, `format.ts`, `src/lib/route/position.ts`
- Test: `src/lib/money/__tests__/{split,eligibility,balances,settlement,scenario}.test.ts`, `src/lib/route/__tests__/position.test.ts`

**Interfaces:**
- Produces:
  - `type Member = { id: string; name: string; joinedAt: string; leftAt: string | null; role: 'admin'|'member' }`
  - `type Share = { memberId: string; amount: number }`
  - `type Expense = { id: string; amount: number; paidBy: string; spentOn: string /* YYYY-MM-DD */; category: Category; isFixed: boolean; shares: Share[] }`
  - `equalSplit(total: number, memberIds: string[]): Share[]` — sorted by memberId; base floor, remainder +1 to first r. Throws on empty list or non-integer/negative total.
  - `validateExact(total: number, shares: Share[]): { ok: true } | { ok: false; diff: number }`
  - `isActiveOn(m: Member, day: string): boolean` — `joinedAt` date ≤ day and (`leftAt` null or `leftAt` date > day). Dates compared in trip-local `YYYY-MM-DD` (Asia/Kolkata).
  - `eligibleMembers(members: Member[], day: string, isFixed: boolean): Member[]` — fixed ⇒ members not left.
  - `netBalances(members: Member[], expenses: Expense[], paid?: Transfer[]): Map<string, number>` — paid − consumed, plus recorded transfers.
  - `type Transfer = { from: string; to: string; amount: number }`
  - `settle(balances: Map<string, number>): Transfer[]` — greedy max creditor vs max debtor, tie-break by id; result length ≤ nonzero count − 1.
  - `summary(members, expenses): { total; perPerson: {memberId; paid; consumed}[]; byCategory: Record<Category, number>; byDay: {day; amount}[] }`
  - `formatMoney(minor: number, currency: string): string` (Intl, `en-IN`)
  - `positionBetween(a: number | null, b: number | null): number` and `needsRenormalise(a: number, b: number): boolean` (gap < 1e-6).

- [ ] **Step 1: Failing tests** (key assertions):
  - `equalSplit(100, ['a','b','c'])` → `[34,33,33]`; sum = 100. `equalSplit(1, ['a','b'])` → `[1,0]`. `equalSplit(10, [])` throws.
  - `validateExact(1000, [{a,600},{b,399}])` → `{ok:false, diff:1}`.
  - `eligibleMembers` excludes late joiner: member joined `2026-12-04`, day `2026-12-02` → excluded; leaver with `leftAt 2026-12-05` excluded on `2026-12-05`, included on `2026-12-04`.
  - `netBalances` payer-only expense nets zero; payer's own share not owed to self.
  - `settle` circular A→B→C→A of 100 each → `[]`. 4-person random 200 cases: sum of transfers clears every balance, length ≤ n−1.
  - `settle includes departed member` with nonzero balance.
  - **scenario.test.ts (Section 9):** Aman/Riya/Karan from Day 1, Neha joins Day 4. Hotel ₹9,000 fixed split A/R/K paid by Aman; dinner ₹2,400 Day 2 paid by Riya split A/R/K; scooter ₹1,200 Day 4 paid by Karan split all four. Expect Neha consumed 30000 paise only; balances sum to 0; `settle` ≤ 3 transfers.
  - `positionBetween after 60 inserts stays ordered` (renormalise triggers when `needsRenormalise`).
- [ ] **Step 2:** `npm test` → FAIL (modules missing).
- [ ] **Step 3:** Implement the signatures above.
- [ ] **Step 4:** `npm test` → all PASS.
- [ ] **Step 5:** Commit `feat(money): deterministic split, eligibility, balances, settlement`.

### Task 3: Database schema, RLS, RPCs

**Files:**
- Create: `supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_rpc.sql`, `src/lib/db/types.ts` (generated: `npx supabase gen types typescript`), `src/lib/db/rpc.ts`
- Test: `supabase/tests/rpc.test.sql` (pgTAP via `supabase test db`) or `src/lib/db/__tests__/rpc.int.test.ts` against a local Supabase (`supabase start`).

**Interfaces:**
- Consumes: tables from spec §Data model.
- Produces RPCs (all `security definer`, check `auth.uid()` membership):
  - `create_trip(p_name, p_origin, p_destination, p_start date, p_end date, p_currency, p_display_name) returns uuid` — creates trip, admin member, origin stop (pos 1, mode null), destination stop (pos 2, mode `car`), 6-char join code.
  - `join_trip(p_code text, p_display_name text) returns uuid /*trip id*/` — idempotent per `auth.uid()`; `joined_at = now()`.
  - `set_member_left(p_member uuid, p_left_at timestamptz | null)` admin only; `set_member_role(p_member, p_role)` admin only; `add_guest_member(p_trip, p_name, p_joined_at)` admin only.
  - `upsert_stop(p_trip, p_id uuid|null, p_name, p_position, p_arrive, p_depart, p_notes, p_mode, p_lat, p_lng, p_version int|null) returns stops` — version check on update.
  - `delete_stop(p_id)`; `renormalise_stops(p_trip)` (positions → 1..n).
  - `save_expense(p_trip, p_id uuid|null, p_title, p_amount bigint, p_category, p_spent_on date, p_paid_by, p_split_type, p_is_fixed, p_shares jsonb /*[{member_id, amount}] for exact; [{member_id}] for equal*/, p_version int|null) returns uuid` — equal: computes shares with the same rule as `equalSplit` (order by member_id); exact: rejects if sum ≠ amount; rejects ineligible participants unless caller is admin; rejects when trip closed.
  - `delete_expense(p_id, p_version)` soft delete.
  - `close_trip(p_trip)` / `reopen_trip(p_trip)` admin only.
  - `record_payment(p_trip, p_from, p_to, p_amount)` (extra, used by Task 10).
- Errors raised with codes: `P0001 'conflict'`, `'not_admin'`, `'ineligible'`, `'sum_mismatch'`, `'trip_closed'`. `src/lib/db/rpc.ts` maps them to user messages.

- [ ] **Step 1:** Write tests: `update_expense rejects stale version` (raises `conflict`); `create_expense rejects ineligible participant for non-admin`; admin may include them; equal split of 100 over 3 stores 34/33/33; `join_trip` twice returns same member.
- [ ] **Step 2:** `supabase start && supabase test db` → FAIL.
- [ ] **Step 3:** Write migrations. RLS: select on every table if `exists(select 1 from members where trip_id = row.trip_id and user_id = auth.uid())`; no direct insert/update/delete — writes only through RPCs. Enable Realtime publication on `trips, members, stops, expenses, expense_shares, settlements_paid, activity`.
- [ ] **Step 4:** Tests PASS. `supabase db push` to hosted project; regenerate types.
- [ ] **Step 5:** Commit `feat(db): schema, rls, transactional rpcs`.

### Task 4: Identity, create trip, join trip, trip shell

**Files:**
- Create: `src/app/page.tsx` (landing + create), `src/app/join/[code]/page.tsx`, `src/app/t/[tripId]/layout.tsx` (header + bottom tab bar: Home, Route, Expenses, People, Summary), `src/hooks/useSession.ts`, `src/hooks/useTrip.ts`, `src/hooks/useRealtimeTrip.ts`, `src/components/trip/InviteCard.tsx`
- Test: `e2e` optional; manual verification steps below.

**Interfaces:**
- Consumes: `create_trip`, `join_trip`.
- Produces: `useSession(): { userId: string | null; ensureAnon(): Promise<string> }`; `useTrip(tripId) → { trip, members, me: Member, isAdmin }`; `useRealtimeTrip(tripId)` invalidates query keys `['trip',id]`, `['stops',id]`, `['expenses',id]`, `['members',id]` on any change.

- [ ] **Step 1:** Implement; anonymous sign-in on first action; display name stored in `localStorage` as default.
- [ ] **Step 2:** Verify in two browsers (normal + incognito): create trip in A, open invite link in B, B appears in A's People list within 2 s without refresh.
- [ ] **Step 3:** Commit `feat(trip): create/join with link and code, realtime shell`.

### Task 5: Route planner

**Files:**
- Create: `src/app/t/[tripId]/route/page.tsx`, `src/components/route/{StopCard.tsx,LegConnector.tsx,StopSheet.tsx,ModePicker.tsx}`

**Interfaces:**
- Consumes: `upsert_stop`, `delete_stop`, `renormalise_stops`, `positionBetween`, `needsRenormalise`.

- [ ] **Step 1:** Vertical timeline: StopCard (name, arrive/depart, stay duration computed, notes) separated by LegConnector showing mode chip; tapping chip opens ModePicker (6 modes) → `upsert_stop` on the next stop's `mode_from_prev`.
- [ ] **Step 2:** "+" between any two stops inserts at `positionBetween`; drag handle (dnd-kit) reorders; origin and destination can be edited but stay first/last.
- [ ] **Step 3:** Verify: insert Ajmer between Jaipur and Pushkar in browser A → order updates in B; change Jaipur→Pushkar mode → B shows new mode; concurrent edit of same stop in A and B → second gets conflict toast.
- [ ] **Step 4:** Commit `feat(route): multi-stop editor with modes, insert, reorder`.

### Task 6: Expenses

**Files:**
- Create: `src/app/t/[tripId]/expenses/page.tsx`, `src/components/expense/{ExpenseSheet.tsx,ParticipantPicker.tsx,ExactSplitEditor.tsx,ExpenseRow.tsx,CategoryIcon.tsx}`

**Interfaces:**
- Consumes: `save_expense`, `delete_expense`, `eligibleMembers`, `equalSplit` (preview), `validateExact`, `formatMoney`.

- [ ] **Step 1:** ExpenseSheet flow: amount keypad first → title + category chips → date (default today) → paid by (default me) → split tab Equal/Exact → participants preselected from `eligibleMembers`; ineligible members shown greyed with "joined Day 4" label; only admins can tick them. Toggle "Fixed / booked in advance".
- [ ] **Step 2:** Live preview of per-person shares; Exact tab shows remaining amount, Save disabled until 0.
- [ ] **Step 3:** List grouped by day with daily total; empty state CTA.
- [ ] **Step 4:** Verify Section 9 steps 3, 4, 7 by hand; Neha not preselected for Day 2 dinner.
- [ ] **Step 5:** Commit `feat(expenses): quick entry, equal/exact, late-joiner defaults`.

### Task 7: Live balances + People

**Files:**
- Create: `src/app/t/[tripId]/page.tsx` (home), `src/components/balance/{BalanceList.tsx,BalanceChip.tsx}`, `src/app/t/[tripId]/people/page.tsx`, `src/components/people/MemberRow.tsx`

**Interfaces:**
- Consumes: `netBalances`, `settle`, `set_member_left`, `set_member_role`, `add_guest_member`.

- [ ] **Step 1:** Home: trip header (dates, next stop), "You are owed / you owe" hero card, per-member balance list, recent expenses, floating Add expense button.
- [ ] **Step 2:** People: joined/left dates, role badge, admin actions (mark left from date, make admin, add guest), invite card with link + code + QR (`qrcode.react`).
- [ ] **Step 3:** Verify balances in two browsers update live after an expense is added.
- [ ] **Step 4:** Commit `feat(balances): live balances and member management`.

### Task 8: Close trip + Summary

**Files:**
- Create: `src/app/t/[tripId]/summary/page.tsx`, `src/components/summary/{StatTiles.tsx,CategoryChart.tsx,DailyChart.tsx,PaidVsConsumed.tsx,SettlementList.tsx}`

**Interfaces:**
- Consumes: `summary`, `netBalances`, `settle`, `close_trip`, `reopen_trip`.

- [ ] **Step 1:** Admin "Close trip" confirm dialog → `close_trip`. Summary visible to all; while open it shows a "live preview" badge.
- [ ] **Step 2:** Tiles (total, per-person avg, #expenses, days), donut by category, bar by day, grouped bars paid vs consumed, settlement list "Karan pays Aman ₹X".
- [ ] **Step 3:** Verify Section 9 numbers match `scenario.test.ts` expectations.
- [ ] **Step 4:** Commit `feat(summary): close trip, charts, minimised settlement`.

### Task 9: Demo seed + keepalive + hardening

**Files:**
- Create: `scripts/seed-demo.ts` (service role), `src/app/demo/page.tsx` (one-click "Open demo trip" joins caller as member of a fresh copy), `src/app/api/cron/keepalive/route.ts`, `vercel.json` (cron daily), `src/app/error.tsx`, `src/app/not-found.tsx`

- [ ] **Step 1:** `clone_demo_trip()` RPC or server action copies the Rajasthan template (Section 9 data incl. Ajmer, Neha joined Day 4) so each evaluator gets an isolated copy.
- [ ] **Step 2:** Keepalive route checks `Authorization: Bearer ${CRON_SECRET}`, runs `select 1`.
- [ ] **Step 3:** Run all Section 5 edge cases on the deployed URL; log results in `docs/edge-cases.md`.
- [ ] **Step 4:** Commit `feat(demo): seeded demo trip, keepalive, error pages`.

### Task 10: Extras (in priority order; stop when time runs out at 16:00 IST)

**Files:** `src/components/route/RouteMap.tsx` (react-leaflet, dynamic import, OSM tiles, Nominatim geocode on stop save with 1 req/s and silent failure); `src/components/summary/MarkPaidButton.tsx` + UPI link `upi://pay?pa=&pn=&am=&cu=INR` (only when payee set a UPI ID); `src/app/api/suggest/route.ts` (Gemini `gemini-2.5-flash`, input stop name + dates, output JSON `{places[], food[], travelTip}`, 8 s timeout, cached in `stops.suggestions jsonb`, fallback message); `src/components/activity/ActivityFeed.tsx`; `src/app/t/[tripId]/export/route.ts` (CSV); `public/manifest.webmanifest` + icons.

- [ ] **Step 1..n:** Each extra: implement, verify on deployed URL, add a README line, commit `feat(extra): <name>`.

### Task 11: README + submission

**Files:** `README.md`, `docs/screenshots/*.png`

- [ ] **Step 1:** README sections: Overview, Live URL, Demo trip, Features (core + extras), Tech stack & declared OSS libs, Architecture diagram, How late-joiner & settlement logic works (with Section 9 worked example), Setup (`supabase start`, migrations, `.env.example`), Tests (`npm test`), Screenshots.
- [ ] **Step 2:** Record 2-min demo video (multi-stop route, late joiner, expenses, settlement).
- [ ] **Step 3:** `git grep -nE "(sk-|eyJ|AIza)"` returns nothing; submit URL + repo before 17:30 IST.

## Schedule (IST)
| Until | Tasks |
|---|---|
| 7 Dec 20:00 | 1, 2 |
| 7 Dec 24:00 | 3, 4 |
| 8 Dec 10:00 | 5, 6 |
| 8 Dec 13:00 | 7, 8 |
| 8 Dec 14:30 | 9 |
| 8 Dec 16:00 | 10 |
| 8 Dec 17:30 | 11 + submit |
