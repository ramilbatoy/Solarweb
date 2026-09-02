# SolarWeb — Computation & Project Improvement Notes

## Computation fixes (implemented)

### 1. Financial / savings alignment
- **Before:** `runFinancialModel` used only self-consumed kWh × retail rate; payback did not match the savings card.
- **After:** `runFinancialModelFromSavings` uses year-1 net metering savings (self + export credits), with degradation and rate escalation.

### 2. Net metering model
- Self-consumption capped at `min(production × ratio, annual consumption)`.
- Export credits only on excess production.
- `offsetPctOfBill` drives AI recommendations.

### 3. System-type aware sizing
| Type | Offset target | Battery |
|------|---------------|---------|
| GRID_TIE | 90% of load | Optional |
| HYBRID | 100% | Per preference |
| OFF_GRID | 110% headroom | Required (min 4–12h) |

### 4. Inverter sizing
- Uses **peak load** from appliances (1.5× surge) or 2.5× average demand heuristic.
- Prefers hybrid inverters for HYBRID/OFF_GRID systems.

### 5. Budget handling
- **Before:** `totalCost` was clamped to budget while breakdown showed full price.
- **After:** `applyBudgetCap` scales line items proportionally and flags `budgetExceeded` for AI phased-install tip.

### 6. Self-consumption by battery
- Overnight backup → 75%; 8h → 68%; grid-tie none → 60%.

## Run tests

```bash
npm test
```

## Remaining improvements (priority order)

### High — accuracy
- [x] Load DU rates / PSH from PostgreSQL in `runEstimate` (`loadReferenceData`, `runEstimateAsync`)
- [x] Load `CalculatorConstant` table into engine (`loadCalculatorConstants`)
- [ ] Integrate PVGIS when city lat/lng is available (lat/lng now loaded from DB)
- [ ] Enforce inverter–battery compatibility matrix from DB
- [ ] Model fixed Meralco charges (not all bill is kWh variable)

### High — product
- [x] Wire `CalculatorConstant` table into engine (admin edits via `/api/v1/admin/constants`)
- [x] Admin rate updates via `/api/v1/admin/rates` with cache invalidation
- [ ] Persist guest estimates to DB via share token reliably
- [ ] Compare two saved projects side-by-side UI

### Medium — engineering
- [ ] DC/AC ratio check (production vs inverter max)
- [ ] Roof area constraint (max panels by sqm)
- [ ] Inverter replacement cost at year 12 in cashflow
- [ ] Typhoon derating factor for coastal regions

### Medium — quality
- [ ] E2E tests (Playwright) for wizard → results
- [ ] Error boundaries on results/charts
- [ ] Validate `package.json` versions on CI (prevent Next 9 downgrade)

### Low — polish
- [ ] Filipino (TL) locale
- [ ] PWA offline shell
- [ ] Email magic link auth

## Key files

| File | Role |
|------|------|
| `lib/db/estimate-context.ts` | DB loaders: rates, regions, constants, catalog |
| `lib/solar/consumption.ts` | Bill/kWh profile, offset, peak load |
| `lib/solar/cost.ts` | Product selection + cost breakdown |
| `lib/solar/estimate.ts` | Orchestrator |
| `lib/financial/model.ts` | Savings + cashflow |
| `lib/solar/sizing.ts` | Pure sizing formulas |
| `lib/solar/__tests__/compute.test.ts` | Unit tests |
