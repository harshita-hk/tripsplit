# TripSplit

[![CI](https://github.com/harshita-hk/tripsplit/actions/workflows/ci.yml/badge.svg)](https://github.com/harshita-hk/tripsplit/actions/workflows/ci.yml)

Plan a multi-stop group trip together, split the costs fairly (even when people join late or leave early), and settle up in as few payments as possible.

![Next.js 15](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Realtime-3ECF8E?logo=supabase&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)

## Live demo

**Live app: [tripsplit-nu-roan.vercel.app](https://tripsplit-nu-roan.vercel.app)** — click "Try the demo trip" for a pre-filled Rajasthan trip (your own private copy).

**Demo video (about 2 min):** [watch on Google Drive](https://drive.google.com/file/d/1MTRJeTYmcA5lR1g0zna_rHcUocTDzyEp/view?usp=sharing). It shows the multi-stop route, AI ideas, place search, a late joiner, an expense with exact rounding, and the final settlement on the live site.

Click **Try the demo trip** on the start page. You get your own private copy of the "Rajasthan Trip" (Delhi → Jaipur → Ajmer → Pushkar → Udaipur, with Neha joining on Day 4), and you are its admin. No sign-up is needed.

To see collaboration, open the invite link from the People tab in another browser or a private window.

## Chosen vertical

**Travel & group finance**: the TripSplit challenge from PromptWars × CodersOfIITP (GDG IIT Patna × Hack2Skill). The product is a collaborative trip planner plus a smart assistant for shared money: it plans multi-stop routes, tracks who spent what as the trip happens, and decides who should pay whom at the end.

## Approach and logic

1. **Correctness first for money.** All amounts are integer paise, never floats. Splitting, eligibility, balances and settlement live in one small, pure TypeScript library (`src/lib/money`) with unit tests, and the database repeats the split rule inside a transaction so the two always agree. An LLM never touches money.
2. **Decisions based on each person's context.** Who is charged for an expense depends on the expense date and each member's join/leave dates (Asia/Kolkata days). The Settle up screen is personalised to the viewer ("You pay Aman ₹1,700", "Karan pays you ₹2,900"). Only admins can override eligibility or close the trip.
3. **Fewest payments.** Net balances are settled greedily, largest creditor against largest debtor, so a group of n people needs at most n − 1 payments and circular debts cancel out.
4. **Collaboration without data loss.** Every write goes through a Postgres function that checks membership, role and a version number, so two people editing at once get a "someone else changed this" message instead of silently overwriting each other. Supabase Realtime pushes changes to everyone.
5. **AI as an assistant, never as the source of truth.** Gemini suggests places, local food and a tip for each stop. Answers are saved per stop, retried or switched to a backup model when Google is busy, and can be added to the route in one tap. If AI is unavailable, the rest of the app works unchanged.

## How the solution works

1. **Create or join.** Create a trip (name, origin, destination, dates, currency) or join with a link, QR code or 6-letter code. Sign-in is anonymous: type a name and you are in. The join time is recorded.
2. **Plan the route.** Add, edit, drag to reorder or insert stops anywhere. Each leg between two stops has a travel mode (car/cab, bus, train, flight, bike, walking). Stops show on a map and open in Google Maps.
3. **Track expenses.** Enter the amount, title, category, date, payer and who shares it (equal or exact split). People who were not on the trip that day are excluded by default; an admin can include them. Fixed costs booked in advance work the same way.
4. **Watch balances live.** Home shows each person's running balance (paid minus share) as expenses are added by anyone.
5. **Settle up.** The Settle up screen lists the minimum set of payments, yours first, with UPI pay links, confirm and undo, and a progress bar until everyone is square.
6. **Close the trip.** The admin closes the trip to lock expenses; Summary shows total and per-person spend, category and day-wise charts, and paid vs consumed.

## Assumptions

- **One currency per trip** (default INR). There is no currency conversion.
- **One payer per expense**, as the brief specifies. Two people paying one bill is entered as two expenses.
- **A "day" is a calendar day in India time (Asia/Kolkata).** Someone who joins on Day 4 is charged from Day 4 expenses onward; someone who leaves on a day is not charged for expenses dated after it.
- **Late joiners are excluded by default, not forbidden.** An admin may deliberately include them in an earlier expense (for example a shared booking).
- **Rounding:** when an amount does not divide evenly, the leftover paise go one each to members in a fixed order, so shares always add up exactly and the result is reproducible.
- **Payments are recorded, not moved.** "Mark paid" records that money changed hands outside the app (UPI links only open the payer's UPI app).
- **Identity is per browser** (anonymous sign-in). To use a trip on another device, open its invite link there.
- **AI suggestions may be imperfect** and are labelled "check before you go".

## Features

### Core

**Trip and group management**
- Create a trip with name, origin, destination, dates and base currency.
- Invite by link, join code or QR code. The join time is recorded, and the join page warns someone arriving mid-trip.
- **Your trips**: the start page lists every trip you belong to (dates, travellers, what you owe or are owed, open or closed) so you can jump between trips or start a new one. Trips are tied to this browser's anonymous identity, so to see one on another device, open its invite link there and join.
- Mark a member as left from a chosen date, and bring them back.
- Admin and Member roles. Only admins manage members and close or reopen the trip.
- Admins can add people who have no phone as guests.

**Route planning**
- Origin, destination and any number of stops in between.
- Add, edit, remove and drag to reorder stops, or insert one in the middle of the route.
- A travel mode for each leg: car/cab, bus, train, flight, bike/two-wheeler, walking.
- Arrival and departure times, length of stay and notes per stop.

**Expenses**
- Title, amount, category (Stay, Food, Transport, Activities, Shopping, Other), date, one payer and a chosen set of people.
- Equal split or exact amounts per person.
- Late joiners and early leavers are left out by default; an admin can include them.
- Costs booked in advance can be flagged as fixed.
- Shares always add up exactly to the total.

**Balances and settlement**
- Running net balance for every person.
- Summary with total and per-person spend, category chart, day-by-day chart and paid vs consumed.
- A **Settle up** screen with the "who pays whom" plan: your own payments first, progress ("1 of 3 settled"), and an all-square message with the total spend when everything is paid.
- An admin closes or reopens the trip from the ⋯ menu on Home or Summary. Closing makes the route and expenses read-only.

### Extras
- **Route map** (Leaflet and OpenStreetMap, no API key).
- **Place search**: the stop's Place field suggests places as you type (Photon on OpenStreetMap data, no API key, ranked near the previous stop). Picking one saves its exact coordinates for the map and Google Maps links; free text still works, and the lookup falls back to Nominatim.
- **Open the whole route or any leg in Google Maps (no API key)**, and view any stop there.
- **Mark a settlement as paid**, with a confirmation step. It updates balances and the remaining plan, and can be undone.
- **UPI pay links** on INR trips, once the person being paid has saved their UPI ID.
- **AI stop suggestions** (places to see, food to try, a travel tip) from Gemini: tap **✨ Ideas** on a stop. They are saved with the stop, so everyone sees them at once, and **Refresh ideas** asks again. From the ideas, **Add to route** puts a place in as the next stop (with Undo) and **Add to notes** saves a dish on the stop. The demo trip comes with them filled in. New ideas need `GEMINI_API_KEY`; if the model is busy the app retries and tries a fallback model, and otherwise says suggestions are unavailable while everything else keeps working. No AI is involved in any money calculation.
- **Activity feed** of who changed what.
- **CSV export** of all expenses with each person's share.
- **Installable web app** (PWA). Browsers that support it offer **Install app** in the theme menu. Offline you get a "You're offline" page; trip data is never cached.
- **Light and dark mode**, following the system or chosen by hand.
- **Realtime sync** between everyone on the trip.

## Screenshots

| Start page | Home | Route and map |
|---|---|---|
| <img src="docs/screenshots/landing-light.png" width="260" alt="Start page with the demo trip button"> | <img src="docs/screenshots/home-light.png" width="260" alt="Trip home with balances and Add expense"> | <img src="docs/screenshots/route-light.png" width="260" alt="Route with map and travel modes"> |

| Add expense (late joiner greyed out) | Summary: Stay, Food and Transport | Home, dark |
|---|---|---|
| <img src="docs/screenshots/add-expense-light.png" width="260" alt="Add expense sheet with Neha not selected"> | <img src="docs/screenshots/summary-light.png" width="260" alt="Settle up card and charts by category and day"> | <img src="docs/screenshots/home-dark.png" width="260" alt="Trip home in dark mode"> |

| Settle up | Summary, dark |
|---|---|
| <img src="docs/screenshots/settle-light.png" width="260" alt="Settle up screen with three payments to receive"> | <img src="docs/screenshots/summary-dark.png" width="260" alt="Summary in dark mode"> |

Desktop home:

<img src="docs/screenshots/home-desktop.png" width="820" alt="Trip home on a desktop screen">

Desktop route, with the timeline beside the map:

<img src="docs/screenshots/route-desktop.png" width="820" alt="Route timeline and map side by side on a desktop screen">

## Tech stack and open-source libraries

| Area | Used |
|---|---|
| Framework | [Next.js](https://nextjs.org) (App Router), [React](https://react.dev), TypeScript |
| Data and auth | [Supabase](https://supabase.com): Postgres, row-level security, anonymous auth, Realtime (`@supabase/supabase-js`, `@supabase/ssr`) |
| Data fetching | [TanStack Query](https://tanstack.com/query) |
| UI | [Tailwind CSS](https://tailwindcss.com), [shadcn/ui](https://ui.shadcn.com) (`shadcn`), [Base UI](https://base-ui.com), `class-variance-authority`, `cn`, `tw-animate-css`, [Lucide](https://lucide.dev) icons, [Sonner](https://sonner.emilkowal.ski), `next-themes` |
| Drag and drop | [dnd kit](https://dndkit.com) |
| Charts | [Recharts](https://recharts.org) |
| Map | [Leaflet](https://leafletjs.com), `react-leaflet`; tiles from [OpenStreetMap](https://www.openstreetmap.org/copyright), place search by [Photon](https://photon.komoot.io), lookup fallback by [Nominatim](https://nominatim.org) |
| Other | `qrcode.react`, `@google/genai` (optional suggestions), Plus Jakarta Sans font |
| Tests and tooling | [Vitest](https://vitest.dev), [Playwright](https://playwright.dev), ESLint |
| Hosting | [Vercel](https://vercel.com) |

## Architecture

```mermaid
flowchart LR
  UI["Next.js app in the browser<br/>React + TanStack Query"]
  MONEY["src/lib/money<br/>split, eligibility,<br/>balances, settlement"]
  subgraph Supabase
    RLS["Row-level security<br/>members read their own trips"]
    RPC["Postgres functions<br/>all writes, one transaction each"]
    DB[(Postgres)]
    RT["Realtime"]
  end
  API["Next.js route handlers<br/>/api/suggest, /api/cron/keepalive"]

  UI --- MONEY
  UI -- "reads (supabase-js)" --> RLS --> DB
  UI -- "writes (rpc)" --> RPC --> DB
  DB -- changes --> RT -- "refetch" --> UI
  UI --> API
```

The browser can only read tables, and row-level security limits it to trips it belongs to. Every change goes through a Postgres function that checks membership, role and the rules below, so they hold even if someone bypasses the UI.

## How splitting works

- **Integer paise.** Money is never a floating-point number.
- **Equal split.** Each person gets `floor(total / n)`. The leftover paise go one each to the first people in member-id order, so the result is always the same. 100 paise (₹1.00) among three is **34 / 33 / 33**.
- **Exact split.** The amounts must add up to the total. Save stays disabled until they do, and the database rejects a mismatch.
- **Late joiners and early leavers.** Dates are compared as India (IST) calendar days. A person is included by default if they joined on or before the expense date and had not left by it (the day someone is marked as left already excludes them). Only an admin can include someone outside that window. The same rule applies to fixed costs, so a Day 1 hotel typed in on Day 4 does not pick up a Day 4 joiner.
- **Frozen shares.** Shares are stored when the expense is saved. Someone joining or leaving later never rewrites history. Editing an expense recalculates it.

## How settlement works

1. Each person's **net balance** = what they paid − what they consumed (adjusted for payments marked as paid). Your own share of something you paid for is not a debt to yourself.
2. Repeatedly match the **largest creditor with the largest debtor** and transfer the smaller of the two amounts.
3. Each step clears at least one person, so there are **at most n − 1 payments**. Only net balances are used, so circular debts (A → B → C → A) cancel out.

This greedy method is deterministic and keeps the list short. It does not search every combination for the absolute minimum.

**Worked example** (the Rajasthan scenario, tested in [`scenario.test.ts`](src/lib/money/__tests__/scenario.test.ts)):

| Expense | Day | Paid by | Split among |
|---|---|---|---|
| Hotel ₹9,000 (fixed) | 1 | Aman | Aman, Riya, Karan |
| Dinner ₹2,400 | 2 | Riya | Aman, Riya, Karan |
| Scooter ₹1,200 | 4 | Karan | Aman, Riya, Karan, Neha (joined Day 4) |

| Person | Paid | Consumed | Net |
|---|---|---|---|
| Aman | ₹9,000 | ₹4,100 | **+₹4,900** |
| Riya | ₹2,400 | ₹4,100 | **−₹1,700** |
| Karan | ₹1,200 | ₹4,100 | **−₹2,900** |
| Neha | ₹0 | ₹300 | **−₹300** |

Settlement: Karan pays Aman ₹2,900, Riya pays Aman ₹1,700, Neha pays Aman ₹300.

**On the Settle up screen** (Home → *Settle up*, or the card at the top of Summary):

- Payments you send or receive come first, in your own words ("Karan pays you ₹2,900", "You pay Aman ₹1,700"). Other people's payments are listed underneath.
- You mark your own payments with *Mark received* or *I've paid*; an admin can mark anyone's. Each asks for confirmation. On INR trips, *Pay via UPI* appears if the payee saved a UPI ID.
- A paid row shows when it was marked, with *Undo* for the person who marked it or an admin.
- *How we worked this out* shows what each person paid against their share.

## When two people edit at once

- Expenses and stops carry a **version number**. Saving an out-of-date copy is rejected, the user is told someone else changed it, and the latest data is shown. Nothing is silently overwritten.
- Stops use **fractional positions**: inserting or moving one stop changes only that row. Positions are renumbered if a gap ever gets too small.
- **Realtime** updates refresh everyone's screen after a change, and the app also refetches when the window regains focus.

## Edge cases

See [docs/edge-cases.md](docs/edge-cases.md) for each scenario, how it is handled and how it was checked.

## Setup

You need Node.js 22.12 or newer and a Supabase project.

1. Clone this repository and open its folder.
2. Install dependencies:

   ```bash
   npm i
   ```

3. Create your environment file and fill it in:

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Needed | Purpose |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Public anon key (protected by row-level security) |
   | `GEMINI_API_KEY` | optional | AI stop suggestions |
   | `GEMINI_MODEL` | no | Model for suggestions (default `gemini-3.5-flash-lite`) |
   | `GEMINI_FALLBACK_MODELS` | no | Comma-separated models to try when it is busy (default `gemini-3.5-flash`) |
   | `CRON_SECRET` | on Vercel | Protects the daily keep-alive route |
   | `SUPABASE_SERVICE_ROLE_KEY` | no | Not used by the running app; keep it server-side only if you set it |

4. In Supabase, run every file in [`supabase/migrations`](supabase/migrations) in numeric order (SQL editor works).
5. In Supabase, turn on **Authentication → Allow anonymous sign-ins**.
6. Start the app at http://localhost:3000:

   ```bash
   npm run dev
   ```

7. Run the tests:

   ```bash
   npm test
   ```

   Browser tests run against the Supabase project in `.env.local` and create demo data there. Install the browser once with `npx playwright install chromium`, then:

   ```bash
   npm run e2e
   ```

Without the two `NEXT_PUBLIC_SUPABASE_*` values the app runs on sample data stored in your browser, which is handy for UI work.

## Deployment

1. Import the repository into Vercel.
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `CRON_SECRET` (any long random string). Add `GEMINI_API_KEY` if you want suggestions.
3. Deploy. [`vercel.json`](vercel.json) schedules a daily call to `/api/cron/keepalive` so the free Supabase project is not paused.

More detail is in [docs/deploy.md](docs/deploy.md).

## Known limits

- Your identity is tied to your browser. Clearing site data loses access to your trips.
- The app trusts people about payments: no money moves through it. The database lets any trip member record a payment, and the recorder, payer, payee or an admin undo it.
- Trip details (name, dates, currency) cannot be edited after creation.
- No currency conversion; each trip has one currency.

## Built with Claude Code

This project was built agentically with [Claude Code](https://claude.com/claude-code): a written [design](docs/superpowers/specs/2026-12-07-tripsplit-design.md) and [task plan](docs/superpowers/plans/2026-12-07-tripsplit.md) first, then parallel Claude Code sessions for the database and the front end, with unit tests on the money logic and checks in a real browser against the hosted database.
