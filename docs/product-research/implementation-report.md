# Additional Components & Protection — implementation report

**Date:** 2026-12-29  
**Database writes:** none. Angel flyer products were not imported. No production catalog rows were created or updated.

## What was implemented

The proposal already had an itemized BOS engine (`lib/bos`). This work extended that single path instead of adding a second calculator.

1. **Reference research**
   - `docs/product-research/angel-reference-extracted-data.md`
   - Confirmed vs inferred vs missing flyer data
   - Import remains on hold

2. **Catalog planning**
   - `docs/product-research/catalog-expansion-proposal.md`
   - Existing `MountingKit` / `Cable` + `specs` JSON can hold the new attributes
   - No schema migration

3. **Recommendation engine**
   - Cold-temperature string Voc using module coefficient when present, otherwise a documented estimate
   - Missing panel / inverter specs now raise verification warnings
   - Portrait / landscape changes rail length
   - Roof type prefers hooks on tile/pitched roofs when those products exist
   - Structural wind/span/roof capacity flagged for engineering verification
   - AC isolator and RCD/RCBO recommended only if the catalog has them; otherwise warned
   - Compatibility service flags undersized or wrong-kind manual selections

4. **Proposal UI**
   - Section renamed **Additional Components & Protection**
   - Groups: Mounting System, Mounting Accessories, DC Protection, AC Protection, Electrical Accessories
   - Orientation and minimum ambient temperature inputs
   - Existing quantity / product / add / remove / AUTO-MANUAL behavior preserved
   - Customer totals still use selling price

5. **Admin**
   - Mounting and cable forms can edit subtype, description, and `specs` JSON
   - Supplier price remains admin-only

## Files created

- `docs/product-research/angel-reference-extracted-data.md`
- `docs/product-research/catalog-expansion-proposal.md`
- `docs/product-research/implementation-report.md`
- `lib/bos/compatibility.ts`
- `lib/bos/__tests__/compatibility.test.ts`

## Files modified

- `types/bos.ts`
- `lib/bos/config.ts`
- `lib/bos/parse.ts`
- `lib/bos/recommend.ts`
- `lib/bos/__tests__/recommend.test.ts`
- `lib/bos/__tests__/parse.test.ts`
- `features/results/components/BosRecommendationPanel.tsx`
- `features/results/hooks/useProposalConfig.ts`
- `features/admin/components/AdminPortal.tsx`
- `app/api/v1/estimate/route.ts`
- `app/api/v1/admin/mounting-kits/route.ts`
- `app/api/v1/admin/mounting-kits/[id]/route.ts`
- `app/api/v1/admin/cables/route.ts`
- `app/api/v1/admin/cables/[id]/route.ts`

## How recommendations work

```text
Proposal panel / inverter / roof / BOS inputs
  → calculatePVStrings (STC + cold Voc, MPPT, design currents)
  → mounting layout (orientation, rows, clamps, rails, attachments)
  → DC wiring and DC protection
  → AC wiring and AC protection
  → grounding
  → catalog match (smallest rating ≥ requirement)
  → merge AUTO / AUTO_MODIFIED / MANUAL lines
  → compatibility check
  → selling-price subtotal
```

## Fully supported calculations

- Panel count → row layout, mid clamps, end clamps
- Rail sections and splices from row length and catalog rail lengths
- Portrait vs landscape rail length
- DC cable length from strings × route × 2 × allowance
- DC design current = Isc × parallel strings × 1.25
- AC design current from inverter max AC current, or P/V (1-ph) / P/(√3·V·PF) (3-ph)
- Next catalog breaker / cable that meets ampacity and voltage drop
- Selling-price line totals and BOS subtotal
- Manual overrides preserved across recalc

## Still requires manufacturer data or engineering verification

- Panel Voc / Isc / Vmp / dimensions when catalog `specs` are empty
- Inverter max DC voltage, MPPT current, max AC current when specs are empty
- Site minimum temperature and module Voc temperature coefficient
- Wind load, rail span, roof structural capacity
- DC SPD voltage when the product name has no voltage
- AC isolator and RCD/RCBO until those products exist in the catalog
- Mid clamps, end clamps, L-feet: listed on the Angel flyer, still missing as installable catalog SKUs
- Combiner boxes and large AC cable sizes

## Future Angel import

After explicit approval:

1. Confirm flyer price basis and unreadable DC MCB labels.
2. Match existing Angel SKUs; do not duplicate.
3. Insert only missing verified products (clamps, L-feet, confirmed breakers).
4. Fill `specs` from datasheets, not from the flyer.
5. Re-run `npm test` against the live catalog.

## Test results

- Unit tests: 194 passed
- Type check: clean
- Lint: clean aside from pre-existing warnings
- Browser: proposal section expands, groups render, landscape orientation recalculates rail length from 7.00 m to 13.87 m
