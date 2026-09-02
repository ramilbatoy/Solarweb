# Project Development Memory

> **Primary knowledge base for SolarWeb (NeoStellar Solutions).**
> Before any implementation, refactoring, or feature work, read this entire file.
> If new conventions are discovered during development, append them here — do not remove existing content.

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 15 (App Router) |
| UI | React 19, TypeScript 5 (strict) |
| Styling | Tailwind CSS 3, shadcn/ui (Radix), CVA, `tailwindcss-animate` |
| Animation | Framer Motion 11 |
| Icons | lucide-react |
| Forms | react-hook-form + @hookform/resolvers (where used), Zod 3 |
| Server state | TanStack Query 5 |
| Client state | Zustand 5 (persist middleware for wizard) |
| Auth | Auth.js / next-auth v5 beta (JWT strategy, Google + Credentials) |
| ORM | Prisma 6 + PostgreSQL |
| PDF | @react-pdf/renderer |
| Charts | Recharts 2 |
| Testing | Vitest 2 (node environment, `lib/**/*.test.ts`) |
| Scripts | tsx for DB/seed/sync scripts |
| Deploy | Vercel + PostgreSQL (Neon/Vercel Postgres) |

**Path alias:** `@/*` → project root (see `tsconfig.json`).

**Locale / market:** Philippines — PHP currency (`en-PH`), MERALCO-centric defaults, PVGIS for production when city coords exist.

---

## Folder Structure

```
app/                          # Next.js App Router pages & API
  (marketing)/                # Public marketing pages (header/footer layout)
  (calculator)/               # Calculator wizard + results
  (dashboard)/                # Authenticated user dashboard
  (admin)/                    # Admin panel
  api/
    auth/[...nextauth]/       # Auth.js handlers
    v1/                       # Versioned REST API
      estimate/               # POST — run estimate (server-side)
      projects/               # CRUD saved estimates
      products/               # Catalog read
      regions/ utilities/     # Reference data
      reports/[projectId]/    # PDF generation
      admin/                  # Admin-only CRUD (panels, inverters, batteries, rates, import)
      pvgis/                  # PVGIS proxy

components/
  ui/                         # shadcn/ui primitives + project variants (metric-card, glass-card)
  layout/                     # MarketingHeader, MarketingFooter
  marketing/                  # Landing page sections
  providers.tsx               # Theme, Query, Auth, Tooltip providers
  seo/                        # JsonLd, metadata helpers

features/                     # Feature modules (domain UI + local logic)
  calculator/                 # 7-step wizard, Zustand store, Zod schemas, step components
  results/                    # Proposal dashboard, BOM, cost breakdown, configurator, hooks
  admin/                      # Admin portal components
  ai-recommendations/         # Rules engine for recommendations
  learning/                   # Learning center content

lib/                          # Shared business logic (no React unless PDF)
  solar/                      # Estimate engine, sizing, cost, consumption, inverter-types
  pdf/                        # Proposal PDF document + proposal-meta (BOM/cost helpers)
  db/                         # Prisma client singleton, estimate-context loader
  auth/                       # Auth config, password helpers
  admin/                      # requireAdmin gate
  catalog/                    # Catalog fallback when DB unavailable
  financial/                  # Financial calculations
  pvgis/                      # PVGIS API client
  utils.ts                    # cn() — clsx + tailwind-merge

types/index.ts                # Shared TypeScript interfaces (CalculatorInputs, EstimateResult, etc.)
utils/format.ts               # formatCurrency, formatKwh, formatKw, formatYears, formatPercent
config/                       # site.ts, constants.ts, utilities.ts
data/                         # Static seed data (catalog-price-list.ts, etc.)
prisma/                       # schema.prisma, seed.ts
scripts/                      # sync-catalog, audit-pdf-prices, dev/build clean
db/                           # PDF parser (parse-products.py), parsed.json
cursor/save.md                # This file — persistent project memory
```

**Architecture pattern:** Route groups `(marketing)`, `(calculator)`, etc. for layouts. Feature folders own UI + hooks; `lib/` owns pure/domain logic. API routes are thin handlers delegating to `lib/`.

---

## Coding Standards

### TypeScript

- **Strict mode** enabled. Prefer explicit interfaces in `types/index.ts` for cross-cutting domain types.
- Mirror Zod schemas (`features/calculator/schemas/`) with TS types where both exist; cast parsed Zod output to domain types when needed.
- Use `as const` for config objects (`config/constants.ts`).
- Prefer `interface` for object shapes; use union types for enums (`SystemType`, `RoofType`, etc.).
- Optional fields use `?:`; document with JSDoc when non-obvious (e.g. `estimateOrigin`, `tuned`, `clientName`).

### Naming Conventions

| Kind | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `ResultsDashboard`, `StepBillOrKwh` |
| Hooks | camelCase, `use` prefix | `useProposalConfig` |
| Files (components) | PascalCase.tsx | `BillOfMaterials.tsx` |
| Files (lib/utils) | kebab-case or camelCase.ts | `proposal-meta.ts`, `estimate-server.ts` |
| API routes | kebab-case folders | `app/api/v1/quick-estimate/` |
| DB models | PascalCase (Prisma) | `DistributionUtility`, `CalculatorConstant` |
| JSON fields in Project | camelCase keys | `inputs.clientName`, `results.tuned` |
| Constants | SCREAMING_SNAKE or camelCase object | `CALCULATOR_DEFAULTS`, `ROOF_INSTALL_FACTORS` |
| Enums (Prisma/TS) | SCREAMING_SNAKE | `GRID_TIE`, `HYBRID`, `OFF_GRID` |

### Imports

- Use `@/` path alias always (never deep relative paths like `../../../`).
- Order: external → `@/types` → `@/lib` → `@/features` → `@/components` → relative (rare).

### Client vs Server

- **`"use client"`** on interactive components, Zustand stores, hooks, providers.
- **Pure estimate logic** in `lib/solar/estimate.ts` — safe for client import.
- **Server-only** in `lib/solar/estimate-server.ts`, `lib/db/*`, Prisma — never import these in client components.
- Next.js 15 route handlers: `params` is a **Promise** — always `await params`.

---

## Component Patterns

### shadcn/ui + CVA

- Base primitives in `components/ui/` — built on Radix + `class-variance-authority`.
- Merge classes with `cn()` from `@/lib/utils`.
- Custom variants: `Button` has `variant="solar"`; `Badge` has `variant="solar"`.

### Feature Components

- Wizard steps: Card + CardHeader/CardContent, Label + Input, Button with lucide icons.
- Dashboard sections: `rounded-xl border p-6`, grid layouts (`grid gap-4 sm:grid-cols-2 lg:grid-cols-3`).
- Metric displays: `MetricCard` with icon, title, value, subtitle.
- Loading: `Skeleton` placeholders.
- Print-only blocks: `print-only` class; hide interactive UI with `no-print`.

### Props

- Prefer explicit prop interfaces at top of file.
- Pass domain objects (`result: EstimateResult`) rather than flattening many fields.

### Wizard Pattern (Calculator)

- `CalculatorWizard` maps step index → step component array.
- State in Zustand (`useCalculatorStore`) with `persist` to localStorage key `solarweb-calculator-v1`.
- Each step calls `updateFormData(partial)` then `nextStep()` / `prevStep()`.
- Final step validates with `calculatorInputSchema.parse(formData)`, runs estimate, saves project, redirects to results.

---

## Styling Rules

### Methodology

- **Tailwind utility-first** — no CSS modules, no styled-components.
- **CSS variables** for theming in `app/globals.css` (`:root` / `.dark`).
- **Design tokens:** `background`, `foreground`, `muted`, `solar`, `savings`, `--radius`.
- Dark mode: `class` strategy via `next-themes`.

### Common Patterns

```tsx
// Card section
<div className="rounded-xl border p-6 space-y-4">

// Muted label
<p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">

// Primary CTA
<Button variant="solar" className="w-full">

// Page container
<div className="container mx-auto px-4 py-8">

// Marketing hero background
<div className="min-h-screen bg-mesh-gradient">
```

### Custom Utilities (`globals.css`)

- `.glass` — frosted glass effect
- `.text-balance` — text-wrap balance
- `.print-only` / `.no-print` — print stylesheet helpers

### Do Not

- Add global CSS unless it's a reusable utility in `@layer utilities`.
- Hardcode hex colors — use Tailwind tokens (`text-solar`, `bg-muted`).

---

## Navigation Patterns

### Route Groups

| Group | Layout | Purpose |
|-------|--------|---------|
| `(marketing)` | MarketingHeader + Footer | Landing, learn, pricing, quick-estimate, specialized calculators |
| `(calculator)` | Minimal / none | `/calculator`, `/calculator/results/[id]` |
| `(dashboard)` | Dashboard shell | Saved projects |
| `(admin)` | Admin shell | Product/rate management |

### Key Routes

- `/calculator` — 7-step wizard
- `/calculator/results/[id]` — proposal page (loads from store → sessionStorage → API)
- `/quick-estimate` — fast estimate flow (`estimateOrigin: "quick"`)
- `/dashboard/projects` — user's saved projects
- `/admin` — admin portal

### Results Page Load Order

1. Zustand `result` (same session)
2. `sessionStorage` key `estimate-${id}`
3. `GET /api/v1/projects/${id}` (by id or shareToken)

---

## Data Fetching Patterns

### Client → API

- `fetch("/api/v1/...")` with JSON body/headers.
- TanStack Query for admin/dashboard lists where caching helps (staleTime 60s default).
- Proposal page uses local `fetch` + custom hooks (`useProposalConfig`) for live recompute.

### Server Estimate Flow

```
POST /api/v1/estimate
  → calculatorInputSchema.parse(body)
  → runEstimateAsync(inputs, context?, overrides?)
    → loadEstimateContext (DB rates, regions, catalog, constants)
    → optional PVGIS production override
    → runEstimate (pure)
  → EstimateResult JSON
```

### Project Persistence

```
POST /api/v1/projects  { title, inputs, results }
PATCH /api/v1/projects/[id]  { results?, inputs?, title? }
```

- `Project.inputs` = `CalculatorInputs` JSON (includes optional `clientName`)
- `Project.results` = `EstimateResult` JSON (includes `inputs`, `tuned`, `estimateOrigin`)
- No separate Estimate table — everything in Project JSON columns.
- DB failure fallback: UUID + sessionStorage (client-side resilience).

### Catalog / Reference Data

- Live: Prisma (`Panel`, `Inverter`, `Battery`, `Region`, `DistributionUtility`, `CalculatorConstant`)
- Fallback: `lib/catalog/fallback.ts` + `data/catalog-price-list.ts`
- Sync from PDF: `npm run db:sync-catalog` (scripts/sync-catalog.ts)
- Audit: `npm run db:audit-catalog`

---

## Error Handling

### API Routes

```ts
try {
  const body = schema.parse(await request.json());
  // ... logic
  return NextResponse.json(data);
} catch (error) {
  const message = error instanceof Error ? error.message : "Failed";
  return NextResponse.json({ error: message }, { status: 400 });
}
```

- **401/403** for auth/admin gates (`requireAdmin()`, project ownership checks).
- **404** when resource not found.
- Graceful degradation: estimate API falls back to client `runEstimate()` if server fails; project save falls back to sessionStorage.

### Client

- Empty catch blocks only for best-effort persistence (sessionStorage, PATCH save).
- Show user-facing messages for hard failures ("Results not found", loading skeletons).

### Defensive Data Access

- Always `(result.breakdown ?? [])` when reading cost breakdown arrays.
- `result.financial?.totalCost` with fallbacks in `summarizeProposalCosts`.

---

## Performance Optimizations

- **Estimate context caching** — 5-minute TTL in `lib/db/estimate-context.ts` for constants, utilities, regions.
- **Client/server split** — `estimate.ts` (pure, client-safe) vs `estimate-server.ts` (DB + PVGIS).
- **Proposal live recompute** — client-side instant feedback via `runEstimate()` + scaled PVGIS production; authoritative server refresh via `compute()` in `useProposalConfig`.
- **Query staleTime** — 60s, `refetchOnWindowFocus: false`.
- **Prisma singleton** — global cache in dev to avoid connection exhaustion.
- **Dynamic imports** — PDF document loaded server-side only in report route.

---

## Reusable Utilities

### Formatting (`utils/format.ts`)

- `formatCurrency(amount, compact?)` — PHP, en-PH
- `formatKwh`, `formatKw`, `formatPercent`, `formatYears`

### Class Names (`lib/utils.ts`)

- `cn(...inputs)` — clsx + tailwind-merge

### Proposal / BOM (`lib/pdf/proposal-meta.ts`)

- `buildBillOfMaterials(result)` — BOM lines with catalog SRP + quoted totals
- `summarizeProposalCosts(result)` — hardware/installation subtotals, budget-adjusted flag
- `consumptionLabel`, `batteryPreferenceLabel`, `roofTypeLabel`, `assumptionsLines`
- **Always import** `summarizeProposalCosts` where used (CostBreakdown, BillOfMaterials, PDF, print)

### Solar Domain (`lib/solar/`)

- `runEstimate` — pure estimate (client-safe)
- `runEstimateAsync` — server estimate with DB + PVGIS
- `proposalInverterPool`, `inverterFiltersForProposal`, `defaultInverterFilterForProposal` — proposal inverter filtering
- `resolveProposalConfig`, `needsBattery`, `withinBudget` — proposal optimizer

### Admin Gate (`lib/admin/require-admin.ts`)

```ts
const gate = await requireAdmin();
if (gate.error) return gate.error;
```

### Auth (`lib/auth/index.ts`)

- `auth()`, `signIn`, `signOut`, `handlers`
- Session includes `user.id`, `user.role` (`USER` | `ADMIN`)

---

## Common Commands

```bash
# Development
npm run dev              # Next.js dev server
npm run dev:clean        # Clean .next then dev

# Build
npm run build
npm run build:clean
npm run start

# Quality
npm run lint
npm test                 # vitest run (lib/**/*.test.ts)
npm run test:watch
npx tsc --noEmit

# Database
npm run db:generate      # prisma generate
npm run db:push          # push schema to PostgreSQL
npm run db:seed          # seed reference data
npm run db:studio        # Prisma Studio
npm run db:sync-catalog  # sync PDF catalog prices to DB
npm run db:audit-catalog # audit PDF vs DB prices
```

### Environment Variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL connection |
| `AUTH_SECRET` | Auth.js secret |
| `AUTH_URL` | App base URL |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Optional Google OAuth |

---

## Do's

- **Read this file first** before implementing features.
- **Reuse** existing `lib/solar`, `lib/pdf/proposal-meta`, and `components/ui` primitives.
- **Keep API routes thin** — validate with Zod, delegate to `lib/`.
- **Add optional fields** to `CalculatorInputs` + Zod schema + types together.
- **Use `@/` imports** consistently.
- **Write tests** in `lib/**/__tests__/*.test.ts` for business logic (Vitest, node env).
- **Match existing UI patterns** — Card sections, solar variant buttons, metric cards.
- **Persist proposal changes** via PATCH `/api/v1/projects/[id]` when user saves tuned config.
- **POST live `result`** to PDF endpoint so download reflects current proposal state.
- **Separate client-safe and server-only** estimate code.
- **Append new conventions** to this file when discovered.

---

## Don'ts

- **Don't import Prisma/PVGIS** in client components.
- **Don't add DB migrations** for data that fits in existing JSON columns (e.g. `clientName` in `inputs`) unless SQL querying is required.
- **Don't duplicate** BOM/cost logic — use `summarizeProposalCosts` / `buildBillOfMaterials`.
- **Don't over-engineer** — minimal diff, no unnecessary abstractions.
- **Don't commit** unless explicitly asked.
- **Don't remove content** from this memory file — only append.
- **Don't rely on conversation memory** for conventions — use this file.
- **Don't use interactive git flags** (`-i`) in automation.
- **Don't hardcode** product prices in UI — use catalog/estimate breakdown.

---

## Lessons Learned

### Estimate & Proposal

- `EstimateResult.estimateOrigin`: `"calculator"` | `"quick"` — drives inverter pool filtering on proposal page.
- `EstimateResult.tuned`: set when user saves customized hardware; used for PDF/print "Customized configuration" label.
- Calculator Step 5 inverter filter = system type category only; quick estimate = all suited types; "Manual solution" enables full catalog.
- `summarizeProposalCosts` must be imported wherever used — missing import caused runtime `is not defined` on proposal page.
- Hardware subtotal = sum of breakdown categories `panels`, `inverter`, `battery`; installation = `bos`, `labor`, `permits`, `roof`.
- BOM unit price = catalog SRP; line total = quoted amount from estimate breakdown.
- Budget shown on proposal **only** when `inputs.budgetMax` is set.

### Calculator Inputs

- `clientName?: string` — optional on Step 1, max 100 chars, saved in `Project.inputs` and echoed in `EstimateResult.inputs`. Included in project title when present.

### Catalog Sync

- PDF source: `db/1.pdf` → `db/parse-products.py` → `db/parsed.json`
- `scripts/sync-catalog.ts` upserts PDF products only; dedupes by brand+SRP; leaves non-PDF fallback rows intact.
- Prioritize batteries/inverters in catalog updates.

### Auth & Projects

- Anonymous projects editable by anyone with id/shareToken; owned projects require session owner for PATCH.
- JWT session strategy (not database sessions for API auth checks).

### Testing

- 60 tests in `lib/solar/__tests__`, `lib/pdf/__tests__` as of last run.
- Test missing breakdown edge case: `summarizeProposalCosts` falls back to catalog hardware subtotal.

---

## Future Prompt Guidelines

When starting any task in this repo:

1. **Check** if `/cursor/save.md` exists. If not, create it from codebase analysis.
2. **Read the entire file** before planning or coding.
3. **Follow** conventions here unless the user explicitly overrides.
4. **Prefer** extending existing architecture over new patterns.
5. **Minimize duplication** — search `lib/`, `features/`, `components/ui/` first.
6. **Maintain backward compatibility** for saved `Project.inputs` / `Project.results` JSON.
7. **Update this file** when adding:
   - New routes or API patterns
   - New types/fields on `CalculatorInputs` or `EstimateResult`
   - New scripts or env vars
   - New UI patterns or domain helpers
   - Bug fixes that reveal non-obvious constraints
8. **Run** `npm test` and `npx tsc --noEmit` after substantive changes.
9. **Scope** changes narrowly — match the author's style in surrounding files.

### Append Template (for agents)

When adding a new convention, append under the relevant section or under **Lessons Learned**:

```markdown
### YYYY-MM-DD — Short title
- What was added/changed
- Files involved
- Constraints or gotchas
```

---

## Changelog (Memory Updates)

### 2026-07-30 — Initial project memory created
- Full codebase analysis documented.
- Captured calculator, proposal, PDF, catalog sync, and API conventions.

### 2026-07-30 — Client name on calculator Step 1
- Added optional `clientName` to `CalculatorInputs`, Zod schema, Step 1 UI.
- Persists via `Project.inputs` JSON; reflected in project title on save.

### 2026-07-30 — Installation labor formula
- Labor = `systemKw × laborPerKw` (default ₱10,000/kW). Replaces prior 15% of hardware (`laborPct` deprecated for labor calc; `laborPerKw` overridable via `CalculatorConstant` DB row).

- Show `clientName` as "Prepared for {name}" when set on calculator Step 1.
- PDF/print use `proposalAssumptionsLines` (no utility, region, net metering) and `proposalInstallationLinesForDisplay` (no permits line, no +/- on roof labels or amounts).
- Removed from PDF/print: daily consumption, energy coverage, utility, region, net metering, permits line item.
- Financial snapshot shows bill after solar only (no before → after arrow).
- Print view: screen dashboard wrapped in `no-print`; only `ProposalPrintSummary` prints.
- Moved PDF financial snapshot to page 2 to reduce page 1 overlap; tightened table column widths.

### 2026-08-25 — No Battery Setup action button
- Added "No Battery Setup" button in `SystemConfigurator` beside "Manual solution".
- Clicking sets `config.batteryId = "none"`, `batteryCount = 1`, and `noBatteryMode = true`.
- Battery selector section hidden when `noBatteryMode` is active; replaced with a "Grid-Tied (No Battery)" info banner.
- Live stats bar shows "System type: Grid-Tied" instead of backup hours.
- Dashboard badge shows "Grid-Tied (No Battery)" when active.
- `noBatteryMode` auto-clears when user selects a real battery or clicks Reset.
- State managed in `useProposalConfig` hook (`noBatteryMode`, `enableNoBattery`).
- No changes needed to estimate engine, BOM, PDF, or print — they already handle `recommendedBattery === null` cleanly.
- Files changed: `useProposalConfig.ts`, `SystemConfigurator.tsx`, `ResultsDashboard.tsx`.

### 2026-08-29 — solarskill + no-battery lifecycle hardening
- Created reusable skill at `.cursor/skills/solarskill/SKILL.md` (analyze → trace → minimal change → validate).
- No-battery mode: restore path via “Add battery” select inside the banner (not Reset-only); copy matches controls.
- PDF/print/assumptions use `proposalSystemTypeLabel` / `proposalBatteryPreferenceLabel` from live `recommendedBattery` so exports match tuned no-battery proposals.
- Dashboard badge uses live result (not UI flag alone) for system-type label.

### 2026-08-29 — Proposal inverter matches calculator Step 5
- Root cause: `inverterTypeCategory` treated “Hybrid On-grid” as on-grid (string inverter), so Hybrid proposals hid those SKUs and Grid-Tie pools included battery hybrids. `pickInverter` also fell back to any type when no match at target kW. Proposal then locked that SKU via `inverterId` override.
- Classification: off-grid first, then hybrid (including Hybrid On-grid), then on-grid string, then grid-tie.
- `pickInverter` keeps matching architecture even if undersized; does not switch to the wrong system type.
- `runEstimate` ignores a forced inverter that is outside `inverterPool` (proposal Step 5 pool). Manual mode still passes the full catalog as the pool.
- Proposal hook clears `inverterId` when it is not in the pool so live recompute re-picks a compatible unit.
- Fallback catalog now includes grid-tie and off-grid SKUs so GRID_TIE/OFF_GRID work without DB.

### 2026-08-29 — Permits folded into installation labor
- Permits & fees is no longer a separate proposal line.
- Amount is included in labor: `labor = systemKw × laborPerKw + permitsFees`.
- Label: `Installation labor / transportation` (`LABOR_LINE_LABEL`).
- Shared via `summarizeProposalCosts` / `proposalInstallationLinesForDisplay` so screen, print, and PDF match. Legacy saved breakdowns with a permits row are merged into labor for display.

### 2026-08-29 — Brand logo (`asset/logoH.png`)
- Source: `asset/logoH.png`. Served at `/logoH.png` via `public/logoH.png`.
- `BrandLogo` is the shared web/print mark (`siteConfig.logo`).
- Upper-left: marketing header, calculator, proposal results page.
- Print: `ProposalPrintSummary`. PDF: `@react-pdf/renderer` `Image` from `asset/logoH.png` on both pages.

### 2026-08-29 — Compute Client (+20% client view)
- Proposal page button **Compute Client** adds 20% to Solar Panels, Inverter, Mounting/wiring/protection (BOS), and Installation labor / transportation (`CLIENT_VIEW_CATEGORIES`, `CLIENT_VIEW_MARKUP`).
- Battery and roof lines are unchanged. Production and bill savings stay the same; total, payback, and ROI are recomputed via `applyClientViewMarkup` / `runFinancialModelFromSavings`.
- Markup is applied once (`clientView` flag). Live proposal, print, PDF, and share all use the marked-up `EstimateResult`.
- PDF and print add a **Client Proposal Snapshot** (System Size, Daily Production, Monthly Savings, Annual Savings, Payback Period, Total Investment) when `result.clientView` is true.
- Clicking Compute Client persists to sessionStorage + `PATCH /api/v1/projects/:id` so share links load the client figures.
- While client view is on, **Back to regular calculation** appears beside Compute Client. It clears `clientView`, drops the 20% markup (live `rawResult`), and persists so print / PDF / share match the installer figures. Does not reset panel / inverter / battery.
- Client view shows an **Adjustment** number field under Installation labor / transportation. The value is added to the marked-up labor line and totals / payback / ROI recompute live. Stored as `EstimateResult.laborAdjustment` so print, PDF, and share include it (print/PDF show Adjustment as its own line). Cleared when returning to regular calculation.

### 2026-08-29 — PDF: no ± glyphs
- Helvetica cannot draw ₱; @react-pdf substituted a missing-glyph mark that appeared as ±.
- `sanitizePdfText` strips ₱ and the letters PHP (Helvetica cannot draw ₱; it was showing as ±). Amounts are plain figures. Also strips ± and maps em/en dashes and ×. Applied to every PDF text node and currency/year formatters.

### 2026-08-29 — Net metering off by default
- Export credits apply only when `inputs.netMetering === true` and the system is not OFF_GRID (`isNetMeteringEnabled` in `lib/solar/consumption.ts`). Omitted or `false` means no exported kWh and no export peso savings.
- Calculator Step 5 (Power) has an On/Off net metering control. Default is Off. Hidden/forced off for Off-Grid. Persist key bumped to `solarweb-calculator-v2` so old stored `true` does not stick.
- Zod `netMetering` defaults to `false`. Quick estimate and marketing preview send `false`.
- Proposal Annual Savings subtitle is “Self-consumed solar only” unless net metering is on. Lifetime-value export-credits bullet is hidden when off.
- `suitedSystemTypesForInputs` only adds GRID_TIE from net metering when it is explicitly `true` (or battery preference is none).
- Existing saved projects that already stored `netMetering: true` keep export until the user re-runs the calculator.

### 2026-09-02 — Dual pricing, Excel catalog, accounts
- Workbook `desktop/updated.xlsx` (copied to `data/updated.xlsx`) is the catalog source: sheets `Price-Inverters`, `Price-Solar_Panels`, `Price-Batteries`, `Price-Mounting_Kit`, `Price-Cables`.
- `Panel` / `Inverter` / `Battery.pricePhp` remains selling price. Added `supplierPrice` (admin-only). New `MountingKit` and `Cable` models with unique `sku`.
- Active price: `lib/pricing/active-price.ts` + `resolveRequestPricingMode`. Public `/api/v1/products` and estimate engine receive `pricePhp` already mapped to selling or (admin-only) supplier. Non-admins cannot force supplier via header/cookie.
- Admin header switch `Selling Price | Supplier Price` (`PricingModeSwitch`, cookie `solarweb-pricing-mode`). Default selling.
- Auth: `/login` credentials, middleware protects `/dashboard` and `/adminpage`. Roles `USER` and `ADMIN`. Admin CRUD + import require `requireAdmin()`.
- Idempotent import: `npx tsx scripts/import-updated-xlsx.ts` or admin Excel upload. Match order: sku → brand+model → fuzzy brand + major spec. Does not delete unmatched existing products.
- Assumptions: battery SIZE often empty (parse kWh/Ah from description, including `16. 07kWh`); inverter SIZE often watts; voltages ≥45 stored as 48V class; cables sheet also includes breakers/SPDs/MC4; BOS formula unchanged (kits/cables are catalog, not estimate line items).

### 2026-09-02 — Appliance Calculator
- New marketing tool at `/appliance-calculator` — build load from categorized appliances, usage profile (day/balanced/night), search, custom appliances, optional monthly bill.
- Data: `data/appliances.ts` (catalog + usage profiles). Logic: `lib/solar/appliance-calculator.ts` (peak load, daily kWh, recommendations).
- Reuses `loadFromAppliances`, `estimatePeakLoadKw`, `panelCount`, `selectInverterSize`, `pickInverter`, `pickBattery`, `pickPanel`, `estimateSavings`, `runEstimate` for full proposal CTA.
- Nav: `Appliance Calculator` in `navLinks` and `footerLinks.product`.
- UI: `features/appliance-calculator/components/ApplianceCalculator.tsx` — GlassCard, solar buttons, sticky load summary on desktop.
