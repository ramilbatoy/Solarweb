# SolarWeb — Project Context for AI Tools

Use this file as the source of truth when describing SolarWeb to ChatGPT, Claude, Gemini, Cursor, Grok, Copilot, or any other coding/writing assistant. Paste the **short blurb**, the **medium brief**, or the **full context** below depending on how much detail the tool needs.

Do **not** paste secrets, `.env` values, database passwords, or login credentials into AI tools.

---

## How to use this file

| Tool type | What to paste |
|-----------|----------------|
| ChatGPT / Claude / Gemini (one-shot) | Short blurb + medium brief |
| Cursor / Copilot / Grok coding session | Full context (or attach this file) |
| Product copy, landing page, pitch | Short blurb + product sections |
| Debugging / feature work | Full context + “Coding rules for AI assistants” |

---

## Short blurb (1 paragraph)

SolarWeb (branded **NeoStellar Solutions**) is a Next.js 15 solar planning platform for the Philippines. Homeowners and installers enter a bill or kWh usage, location, roof type, system type (grid-tie / hybrid / off-grid), and battery preference; the app sizes the array, picks catalog panels, inverters, and batteries, generates an itemized mounting / wiring / protection recommendation, and produces a customer proposal with savings, payback, ROI, charts, and a PDF. Pricing is PHP. Catalog data comes from PostgreSQL, imported from `data/updated.xlsx`. Customer-facing totals use **selling price**; supplier price is admin-only.

---

## Medium brief (paste into most AI chats)

```text
Project: SolarWeb / NeoStellar Solutions
Repo: https://github.com/ramilbatoy/Solarweb
Local path: /Users/ramilbatoy/Desktop/git/solarweb
Market: Philippines (PHP, en-PH, MERALCO-centric utility defaults, PVGIS when city coordinates exist)

What it is:
A solar estimation and proposal platform. It is not a generic calculator. It turns household consumption + site inputs into a sized PV system, a live-tunable proposal, and a downloadable PDF.

Who uses it:
- Homeowners: calculator, quick estimate, appliance calculator, learning center
- Logged-in users: save and reopen proposals
- Admins: catalog, rates, calculator constants, Excel import, users

Core flow:
1. 7-step wizard at /calculator (or /quick-estimate)
2. Server estimate at POST /api/v1/estimate
3. Results/proposal at /calculator/results/[id]
4. Optional save to dashboard, PDF export, share token

System types: GRID_TIE, HYBRID, OFF_GRID
Roof types: FLAT, PITCHED, METAL, TILE, CONCRETE
Battery: optional; "No Battery Setup" removes battery cost and recalculates totals
Net metering: off by default; export credits only when explicitly enabled and not off-grid

Tech:
Next.js 15 App Router, React 19, TypeScript, Tailwind, shadcn/ui, Prisma, PostgreSQL, Auth.js, Zustand, TanStack Query, Recharts, @react-pdf/renderer, Vitest

Pricing rules:
- Customer proposals use selling price
- Supplier price is admin-only
- Never double-count BOS + labor
- Itemized BOS replaced the old flat BOS formula
- "Compute Client" adds 20% to panels, inverter, BOS, and labor only

Engineering constraints:
- One authoritative calculation path in lib/solar and lib/bos
- Do not silently undersize electrical components
- Do not overwrite MANUAL / AUTO_MODIFIED proposal lines on recalc
- Manufacturer/catalog specs beat generic defaults
- Estimates are planning tools, not a substitute for a licensed engineer
```

---

## Full context

### 1. Identity

| Field | Value |
|-------|--------|
| Product name | SolarWeb |
| Brand | NeoStellar Solutions |
| Tagline | Philippines' smartest AI-powered Solar Planning Platform |
| Audience | Philippine homeowners and solar installers |
| Currency / locale | PHP, `en-PH` |
| Disclaimer | Estimates are for planning only. Consult a licensed solar engineer before installation. |
| GitHub | `git@github.com:ramilbatoy/Solarweb.git` |
| Local folder | `/Users/ramilbatoy/Desktop/git/solarweb` |
| Local URL | `http://localhost:3000` |
| Package name | `solarweb` (private, v0.1.0) |

“AI recommendations” in this app are a **rules engine** (`features/ai-recommendations/engine.ts`), not a live LLM call.

### 2. What the product does

SolarWeb helps a user answer:

- How large a solar system do I need?
- Which panel, inverter, and battery should I use?
- What mounting, DC/AC wiring, protection, and grounding hardware is required?
- What will it cost at **selling price**?
- What are monthly/annual savings, payback, and 25-year ROI?
- What does the customer proposal / PDF look like?

It covers grid-tie, hybrid, and off-grid designs, with or without batteries.

### 3. Main user journeys

1. **Landing** `/` — marketing homepage
2. **Full calculator** `/calculator` — 7-step wizard
3. **Quick estimate** `/quick-estimate`
4. **Appliance calculator** `/appliance-calculator` — load from appliances
5. **Specialized tools** — `/panels`, `/batteries`, `/inverters`, `/roi`
6. **Packages / pricing / learn** — `/packages`, `/pricing`, `/learn`
7. **Proposal** `/calculator/results/[id]` — tune panel count, inverter, battery, BOS
8. **Auth** `/login` — username/password or optional Google
9. **Dashboard** `/dashboard` — saved projects and reports
10. **Admin** `/adminpage` (main portal) and `/admin` — catalog, rates, constants, import, users

Wizard steps (typical): location → utility → bill or kWh → roof → power / net metering → battery preference → budget.

Results page load order:

1. Zustand result (same session)
2. `sessionStorage` key `estimate-${id}`
3. `GET /api/v1/projects/${id}` by id or share token

### 4. Tech stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 App Router |
| UI | React 19, TypeScript strict |
| Styling | Tailwind CSS 3, shadcn/ui (Radix), CVA, Framer Motion, lucide-react |
| Forms | react-hook-form, Zod |
| Client state | Zustand (calculator persist key `solarweb-calculator-v2`) |
| Server state | TanStack Query |
| Auth | Auth.js / next-auth v5, JWT, credentials + optional Google |
| Database | Prisma 6 + PostgreSQL |
| PDF | `@react-pdf/renderer` |
| Charts | Recharts |
| Spreadsheet | `xlsx` |
| Tests | Vitest (`lib/**/__tests__`) |
| Local DB | Docker Compose service `solarweb-db` (Postgres 16 on port 5432) |

Path alias: `@/*` → project root.

### 5. Architecture

```text
UI (features/, components/)
  → API routes (app/api/v1/*, thin Zod handlers)
    → lib/solar, lib/bos, lib/financial, lib/catalog, lib/pdf
      → Prisma / PostgreSQL
        → catalog + utilities + saved projects
```

Folder map:

- `app/(marketing)` — public pages
- `app/(calculator)` — wizard + proposal
- `app/(dashboard)` — authenticated user area
- `app/(admin)` and `app/adminpage` — admin
- `features/` — domain UI
- `lib/solar/` — sizing, cost, estimate, consumption
- `lib/bos/` — mounting / wiring / protection engine
- `lib/catalog/` — Excel/PDF import, normalize, fallback catalog
- `lib/pricing/` — selling vs supplier mode
- `data/updated.xlsx` — current price workbook
- `prisma/schema.prisma` — data model
- `cursor/save.md` — long-form development memory

Client-safe estimate logic lives in `lib/solar/estimate.ts`. Server-only DB/PVGIS loading lives in `lib/solar/estimate-server.ts` and `lib/db/`. Never import Prisma into client components.

### 6. Data model (high level)

- `User` — `USER` or `ADMIN`
- `Panel`, `Inverter`, `Battery` — `pricePhp` = selling price, `supplierPrice` = cost
- `MountingKit`, `Cable` — accessories, unique `sku` (cables sheet also holds breakers, SPDs, MC4, etc.)
- `DistributionUtility`, `Region`, `City` — rates, export credit, peak sun hours
- `CalculatorConstant` — admin-tunable engine defaults
- `Project` — saved proposal (`inputs` JSON + `results` JSON snapshot)
- `Report` — generated PDF metadata

Catalog identity: SKU, then brand+model. Imports update existing products; they should not create duplicates.

### 7. Calculation engine

Authoritative path:

```text
Database catalog
  → proposal inputs
    → solar sizing (lib/solar/sizing.ts, consumption.ts)
      → inverter / battery pick (lib/solar/cost.ts)
        → PV string / MPPT checks (lib/bos/recommend.ts)
          → BOS recommendation (lib/bos/*)
            → cost breakdown + labor + roof factor
              → savings / financial model (lib/financial/model.ts)
                → proposal UI / PDF
```

Important rules:

- Panel count uses ceiling, not rounding down: do not undersize the array.
- Displayed kW = `panelCount × wattage / 1000`.
- Inverter kW is AC rating, not maximum PV array size. DC oversizing is checked separately.
- Prefer a suitable **single-phase** inverter when one meets the target kW; otherwise 3-phase.
- Battery matching uses the inverter bus voltage class.
- `batteryId: "none"` means no battery: remove battery cost and do not leave a stale battery line.
- Labor = `systemKw × laborPerKw + permitsFees`, labeled **Installation labor / transportation**.
- Roof factor scales the whole job and appears as its own cost line when not 1.0.
- BOS total is itemized selling-price lines, not `panels × 2500 + 15000`.
- Customer totals must use selling price.
- Missing catalog hardware must be flagged, not silently replaced with an undersized part.

Default planning constants (overridable in DB):

- Performance ratio 0.80
- Peak sun hours default 4.5
- Analysis horizon 25 years
- Degradation 0.5%/year
- Rate escalation 5%/year
- Battery usable DoD 0.85
- Export credit default ₱5/kWh when net metering is on

Net metering is **off unless** `inputs.netMetering === true`. Off-grid never gets export credit.

### 8. Mounting / wiring / protection (BOS)

Implemented in `lib/bos/`. The proposal section **Mounting / Wiring / Protection** is an accordion, collapsed by default, with the BOS selling-price subtotal in the header.

The engine recommends:

- Mounting: rails, splices, mid clamps, end clamps, roof hooks / L-feet
- DC: PV cable, MC4, T-branch / Y connectors, combiners when needed
- DC protection: isolator (especially grid-tie), DC breaker, DC SPD, string fuses when reverse current requires them
- AC: cable, breaker, SPD
- Grounding: clips, lugs, earth rod, earth cable

Line origins:

- `AUTO` — recalc may update
- `AUTO_MODIFIED` — keep the user’s override unless they reset it
- `MANUAL` — never auto-delete or replace

Removed AUTO lines are stored in `bosInputs.suppressedRoles` so recalc does not restore them. Edits are proposal-level only; they must not change the master catalog.

If a required accessory is missing from the catalog, show a warning / estimate line. Do not invent a product or pick a cheaper undersized breaker/cable.

Known catalog gap: `data/updated.xlsx` currently has rails, splices, and grounding parts, but not mid clamps, end clamps, L-feet/roof hooks, or combiner boxes. The engine warns instead of pricing those as real products.

### 9. Pricing and proposal views

- Default mode: **selling price**
- Admin header can switch to **supplier price** (`solarweb-pricing-mode` cookie). Non-admins cannot force supplier mode.
- **Compute Client** adds 20% to panels, inverter, BOS, and labor. Battery and roof lines stay unchanged. Production and savings stay the same; total, payback, and ROI recompute.
- Client view can add a labor **Adjustment**.
- Print and PDF must match the live proposal, including client view.

### 10. Catalog source

Workbook: `data/updated.xlsx`

Sheets:

- `Price-Inverters`
- `Price-Solar_Panels`
- `Price-Batteries`
- `Price-Mounting_Kit`
- `Price-Cables`

Import:

```bash
npm run db:import-xlsx
```

or admin Excel upload. Selling price is customer-facing. If selling price is missing, import may derive it from supplier price; after import, proposal math still uses the stored selling price.

### 11. Auth and roles

- Login: `/login`
- Session role: `USER` or `ADMIN`
- Middleware protects `/dashboard`, `/admin`, `/adminpage`
- Admin APIs use `requireAdmin()`
- Guests can run estimates; saving/dashboard requires login

Do not put real passwords into prompts for third-party AI tools.

### 12. Local run

```bash
cp .env.example .env
docker compose up -d
npm install
npx prisma db push
npm run db:seed
npm run dev
```

Useful commands: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run db:studio`.

Env vars: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, optional `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`.

### 13. Coding rules for AI assistants

When asking an AI to change this repo, include these rules:

1. Read `PROJECT_CONTEXT.md` and `cursor/save.md` before editing.
2. Keep one calculation source of truth in `lib/solar` and `lib/bos`. Do not reimplement formulas in UI components.
3. Use `@/` imports. Keep API routes thin.
4. Customer-facing money uses selling price.
5. Do not create duplicate catalog products.
6. Do not overwrite `MANUAL` or `AUTO_MODIFIED` BOS lines on recalculation.
7. Do not recommend undersized electrical parts. Flag missing data.
8. Do not import Prisma or PVGIS into client components.
9. Match existing UI: Tailwind tokens, `Button variant="solar"`, Card sections, accordion for BOS.
10. Add/adjust Vitest tests in `lib/**/__tests__` for calculation changes.
11. Verify UI changes in the browser, not only with a screenshot.
12. Estimates are planning output, not stamped engineering.

### 14. Current product gaps (so AIs do not invent completeness)

- Inverter/panel electrical specs in the imported workbook are often incomplete (`maxDcVoltage`, MPPT current, max AC current). The BOS engine falls back to documented estimates and prefers specs when present.
- Catalog is missing some mounting hardware and combiners (see §8).
- AC cable catalog currently tops out at small THHN sizes; large 1-phase / 3-phase runs may warn instead of selecting a cable.
- No Playwright E2E suite in `package.json` yet.
- `docs/COMPUTATION.md` still lists some older improvement ideas; treat code as source of truth if docs lag.

### 15. Ready-made prompts

**Describe the product**

```text
Describe SolarWeb (NeoStellar Solutions) as a Philippines solar planning and proposal platform. Use PROJECT_CONTEXT.md. Cover who it is for, the calculator-to-proposal flow, grid-tie/hybrid/off-grid, battery vs no-battery, itemized BOS, selling vs supplier pricing, and the planning-only disclaimer. Do not invent LLM features; recommendations are a rules engine.
```

**Onboard a coding assistant**

```text
You are working in the SolarWeb repo at /Users/ramilbatoy/Desktop/git/solarweb. Read PROJECT_CONTEXT.md and cursor/save.md first. Preserve selling-price customer totals, itemized BOS, AUTO / AUTO_MODIFIED / MANUAL proposal lines, and the single estimate path in lib/solar + lib/bos. Do not add duplicate products or duplicate formulas. Flag missing electrical catalog data instead of undersizing.
```

**Write marketing copy**

```text
Write homepage copy for NeoStellar Solutions / SolarWeb. Audience: Philippine homeowners. Promise: estimate system size, savings, ROI, and a component proposal in minutes. Mention PHP pricing, Meralco-style bills, hybrid and battery options, and that a licensed engineer must confirm the design. Avoid claiming guaranteed savings or permit approval.
```

**Audit a calculation change**

```text
Audit this SolarWeb change against PROJECT_CONTEXT.md. Independently recompute panel count, array kW, inverter phase, string Voc/Vmp, BOS quantities, selling-price line totals, labor, roof factor, battery/no-battery totals, and payback. Check that recalc does not wipe manual proposal edits. Report bugs with root cause, impact, and the file that owns the formula.
```

---

## Files worth attaching with this brief

- `PROJECT_CONTEXT.md` (this file)
- `README.md`
- `cursor/save.md`
- `docs/COMPUTATION.md`
- `prisma/schema.prisma`
- `lib/solar/estimate.ts`
- `lib/bos/recommend.ts`
- `data/updated.xlsx` (catalog reference only)
