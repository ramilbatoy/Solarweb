# SolarWeb catalog expansion proposal

**Status:** Planning only. No schema migration was executed. No products were inserted.  
**Related research:** `docs/product-research/angel-reference-extracted-data.md`

## 1. Existing database compatibility

SolarWeb already stores BOS hardware in two flexible tables:

| Table | Used for today | Flexible attributes |
|-------|----------------|---------------------|
| `MountingKit` | Rails, splices, grounding, fasteners, conduit, THHN (some AC cable lives here) | `kitType`, `specs` JSON, `uom`, selling/supplier price, `isActive` |
| `Cable` | PV/AC/battery cable, MC4, breakers, SPDs, ATS, CT, distribution boxes | `cableType`, `sizeGauge`, `length`, `specs` JSON |

Panels, inverters, and batteries already have `specs` JSON plus selling (`pricePhp`) and `supplierPrice`.

**Assessment:** The current model can support the requested catalog **without a new product table**, if category-specific attributes live in `specs` and matching continues to use name + `kitType` / `cableType` + parsed ratings.

A dedicated `Product` table would duplicate `MountingKit` and `Cable` and is not recommended for this phase.

## 2. Recommended categories and subcategories

Reuse existing `kitType` / `cableType` values where they already exist. Proposed subcategory vocabulary:

### A. Mounting systems (`MountingKit.kitType`)

| Subcategory | `kitType` | Notes |
|-------------|-----------|--------|
| Aluminum rail | `railing` | Already used |
| Rail splice | `railing` | Already used |
| Mid clamp | `clamp` | Name-matched today |
| End clamp | `clamp` | Name-matched today |
| Roof hook | `bracket` | Parser already looks for hook/hanger |
| L-foot | `bracket` | Parser already looks for L-foot |
| Tile / metal / concrete accessories | `bracket` | Roof type in `specs.roofTypes` |
| Ground-mount / tilt | `structure` | New kitType value only when products exist |

### B. Mounting accessories

| Subcategory | `kitType` |
|-------------|-----------|
| Bolts / nuts / Tox | `fastener` |
| Grounding clip / lug | `grounding` |
| Cable clips / UV ties | `accessory` |
| Roof sealant | `accessory` |

### C. DC protection (`Cable.cableType`)

| Subcategory | `cableType` |
|-------------|-------------|
| DC MCB / MCCB | `breaker` |
| DC isolator | `connector` or `switch` |
| DC SPD | `spd` |
| Fuse / fused MC4 | `connector` |
| Combiner | `enclosure` |

### D. AC protection

| Subcategory | `cableType` |
|-------------|-------------|
| AC MCB / MCCB | `breaker` |
| AC SPD | `spd` |
| ATS | `switch` |
| Distribution box | `enclosure` |
| RCD / RCBO | `breaker` | Only when real products exist |

### E. Other electrical accessories

| Subcategory | Table |
|-------------|--------|
| PV / AC / earth / battery cable | `Cable` or `MountingKit` |
| MC4, glands | `Cable` |
| Conduit / moulding | `MountingKit` |
| Ground rod | `MountingKit` |

Do not create a second copy of a product that already exists under another supplier or UOM (meter vs roll).

## 3. Proposed technical attributes

Keep common commercial fields on the row. Put type-specific ratings in `specs`.

| Field | Storage | Required for |
|-------|---------|--------------|
| Product name | `name` | All |
| Brand | `brand` | All when known |
| Model | `specs.model` or name | When known |
| Category / subcategory | `kitType` or `cableType` | All accessories |
| Description | `description` | All |
| Voltage rating | `specs.voltageV` | Breakers, SPD, cable, MC4 |
| Current rating | `specs.currentRatingsA` | Breakers, isolators, MC4 |
| Breaking capacity | `specs.breakingCapacityKa` | Breakers |
| Poles | `specs.poles` | Breakers, SPD, ATS |
| Material | `specs.material` | Mounting |
| Dimensions | `specs.lengthM` / `widthM` / `heightM` | Rails, panels |
| Unit | `uom` | All |
| Supplier price | `supplierPrice` | Admin only |
| Selling price | `sellingPrice` | Proposal |
| Compatibility | `specs.compatibleWith` | Optional |
| Status | `isActive` | All |

Do **not** add nullable columns for every electrical attribute. Rails do not need breaking capacity; DC breakers do not need rail length.

## 4. Proposed schema changes

**None required for this implementation.**

Optional later migration, only after catalog approval:

```sql
-- NOT executed. Example only.
-- ALTER TABLE "MountingKit" ADD COLUMN IF NOT EXISTS ...
```

If reporting later needs indexed voltage/current filters, add generated columns or a search table. JSON `specs` is enough for the recommendation engine, which already parses ratings from product names when `specs` is empty.

## 5. Admin management

Current `/adminpage` mounting and cable forms expose name, UOM, selling price, and supplier price. They do not edit `kitType`, `cableType`, `sizeGauge`, or `specs`.

Recommended admin enhancement (no new tables):

- Edit `kitType` / `cableType` / `sizeGauge` / `description`
- Edit `specs` as JSON for category-specific attributes
- Keep supplier price admin-only
- Keep activate / deactivate

Image and datasheet upload can wait until object storage exists. Do not block recommendations on images.

## 6. Matching rules for the recommendation engine

1. Prefer manufacturer/catalog `specs` when present.
2. Else parse ratings from the product name (existing `lib/bos/parse.ts`).
3. Select the smallest device whose rating is **greater than or equal to** the design requirement.
4. If voltage is known on both sides, reject devices below system voltage.
5. If no suitable product exists, emit a warning and a ₱0 estimate line. Do not invent a SKU.
6. Never write Angel flyer rows into the database from this proposal.

## 7. Future import path for the Angel flyer

After explicit approval:

1. Confirm price basis and unreadable DC MCB labels.
2. Match existing SKUs (`sku` → name+uom+supplier).
3. Update overlapping Angel rows; insert only missing clamps / L-feet / verified breakers.
4. Fill `specs` from datasheets, not from the flyer.
5. Re-run BOS tests against the live catalog.

Until then, the flyer remains a research document only.
