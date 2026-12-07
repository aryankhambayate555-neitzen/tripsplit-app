# TripSplit — Collaborative Group Trip Planner & Smart Settlement

TripSplit helps groups of friends plan multi-stop routes together, track shared expenses as people join late or leave early, and close the trip with interactive spending charts and the fewest possible settlement transfers.

---

## Core Features

- **Trip & Group Management:** Create trips (name, origin, destination, dates, base currency), invite friends via shareable link (`/join/[code]`) or 6-character code, and manage **Admin** and **Member** roles.
- **Mid-Trip Joiners & Early Exits:** Every member has a `joined_at` timestamp and an optional `left_at` timestamp.
- **Multi-Stop Shared Route:** Origin, destination, and unlimited intermediate stops. Add, edit, remove, reorder, or insert a stop directly between any two existing stops, with per-leg travel modes (`car`, `bus`, `train`, `flight`, `bike`, `walking`), arrival/departure times, stay durations, and notes.
- **Live Collaboration:** Changes sync across group members in real time via **Supabase Realtime**, backed by atomic Postgres RPCs so concurrent route or expense edits never corrupt data.
- **Expense Tracking & Fixed Costs:** Log expenses or upfront fixed bookings (`is_fixed_cost`) with Equal or Exact splits, single payer, category tags (`stay`, `food`, `transport`, `activities`, `shopping`, `other`), and live per-person running balances.
- **End-of-Trip Analysis & Minimized Settlement:** Closing a trip displays total & per-person spend, category breakdown chart, day-wise spending trend chart, paid vs. consumed comparison, and a minimized settlement plan.
- **Zero-Login Interactive Demo (`/demo`):** Pre-loaded with the Rajasthan Trip scenario so anyone can test multi-stop editing, late-joiner filtering, and settlement immediately.

---

## Tech Stack

- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui (Base UI), Lucide Icons, Recharts
- **Backend & Realtime:** Supabase (PostgreSQL, Row Level Security, Auth, Realtime)
- **Testing:** Vitest (`tests/money.test.ts`)
- **Deployment:** Vercel

---

## How the Deterministic Money & Late-Joiner Logic Works

1. **Integer Paise Storage (`src/lib/money/format.ts`):**  
   All currency values are parsed and stored as whole-number integers in paise (e.g. `₹100.50` → `10050`), eliminating floating-point rounding drift.
2. **Exact Equal Splits & Rounding (`src/lib/money/split.ts`):**  
   When dividing `totalPaise` among `n` selected people, each person receives `Math.floor(totalPaise / n)` and the remainder (`totalPaise % n`) is distributed `+1` paisa at a time in deterministic sorted `memberId` order. Splits always sum to `totalPaise` exactly.
3. **Late-Joiner & Early-Leaver Rule (`isMemberEligibleByDefault`):**  
   By default, a member is auto-included only when `joined_at <= expense_date <= left_at` (with same-day timestamp checks if someone leaves earlier the same day). Admins can toggle **Admin Override** to explicitly include someone outside their window.
4. **Minimized Settlement (`src/lib/money/settlement.ts`):**  
   Computes `netPaise = paidPaise - consumedPaise` per member (a payer's own split share is automatically offset). Exact matching debtor/creditor pairs are cancelled first, followed by deterministic greedy matching of the largest debtor with the largest creditor—eliminating circular debts (`A → B → C → A`) and minimizing total transfers.

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env.local` from `.env.example`:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in your Supabase project values from **Supabase Dashboard → Project Settings → API**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` locally)

3. **Run the database migration:**
   Open **Supabase Dashboard → SQL Editor**, paste the contents of `supabase/migrations/001_initial_schema.sql`, and click **Run**.

4. *(Recommended for instant sign-ups during demos)* In **Supabase Dashboard → Authentication → Providers → Email**, disable **Confirm email**.

5. **Run tests & start the dev server:**
   ```bash
   npm test
   npm run dev
   ```
   Visit `http://localhost:3000` (or `http://localhost:3000/demo` for the pre-filled Rajasthan Demo Trip).

---

## Deploying to Vercel

1. Push this repository to GitHub (`.env.local` is gitignored; `.env.example` is safe to commit).
2. Import the repository in **Vercel** (set **Root Directory** to `tripsplit-app` if `tripsplit-app` is a subfolder in your repo).
3. Add the environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`) in **Vercel → Settings → Environment Variables**.
4. Deploy!
