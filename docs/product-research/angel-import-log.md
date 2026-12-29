# Angel flyer catalog import log

**Date:** 2026-12-29  
**Source:** `/Users/ramilbatoy/Desktop/angel.jpeg`  
**Target:** local development database `solarweb`  
**Script:** `scripts/import-angel-flyer.ts`

Flyer amounts were treated as **supplier prices**. Existing Angel markup was kept:

- Mounting, cable, and protection: selling = supplier × 1.5
- Panels, inverters, batteries: selling = supplier × 1.2

No duplicate SKUs were created. A second run created 0 rows.

## Created

| Product | Supplier | Selling |
|---------|----------|---------|
| Mid Clamp | 45.00 | 67.50 |
| End Clamp | 45.00 | 67.50 |
| L-Foot | 68.00 | 102.00 |
| ATS Automatic Transfer Switch 100A | 1,800.00 | 2,700.00 |
| Distribution Box - 10 WAYS | 900.00 | 1,350.00 |
| Jinko Tiger Neo III 66QL6-BDV 650W | 6,150.00 | 7,380.00 |
| Trina Vertex N TSM-NEG19RC.20 625W | 5,800.00 | 6,960.00 |
| Trina Vertex N TSM-NEG19RC.20 635W | 6,050.00 | 7,260.00 |
| Sunpro Max Series 630W | 5,600.00 | 6,720.00 |
| Halo HL-2 16.07kWh 314Ah | 93,000.00 | 111,600.00 |

Existing Angel wrenches (`Mid Clamp Wrench`, `End Clamp Wrench`, `L-Foot Wrench`) were left unchanged. They remain tools, not installable hardware.

## Price updates on existing Angel rows

| Product | Previous supplier | Flyer supplier |
|---------|-------------------|----------------|
| MC4-1000V | 45 | 46 |
| DC SPD 20/40KA | 750 | 700 |
| Battery Cable 35mm | 500 | 550 |
| PV DC CABLE 1x4mm WIRE | 4,800 | 4,600 |
| PV DC CABLE 1x6mm WIRE | 7,000 | 6,600 |
| PV DC CABLE 2x4mm WIRE | 9,400 | 9,500 |
| PV DC CABLE 2x6mm WIRE | 14,200 | 14,800 |
| CABLE & CONNECTOR 1x4 / 1x6 / 2x4 / 2x6 | previous Angel prices | same flyer roll prices |
| ATS 160A | 6,500 | 2,500 |
| ATS 200A | 8,000 | 6,000 |
| ATS 250A | 8,500 | 9,500 |
| Solis 6 / 8 / 10 / 12 / 16 kW Hybrid 1PH | previous Angel prices | flyer prices |
| Solis 150kW LV Grid-tie 3ph | 250,000 | 255,000 |
| Oliter 10.24kWh 200AH | 75,000 | 72,000 |

Overlapping Angel rows whose flyer price already matched were left unchanged, including railing 2.4 m, rail splice, grounding clip/lug, GoodWe hybrids, and most Solis 3-phase units.

## Not imported

| Flyer item | Reason |
|------------|--------|
| DC MCB 2DA / 4DA / 6DA / 8DA | Amp rating is not readable. Existing DC MCBs were not remapped. |
| Jinko 635W | Flyer has brand and wattage only. Angel’s site does not list a 635W Jinko model, so Voc/Isc/dimensions were not assigned. |
| CT limiter rows | Flyer kW bands do not uniquely match existing CT names. |
| Fastener assortment photo | No readable SKUs or prices. |

## Spec sources used after the flyer

The flyer itself has almost no electrical data. Specs were added only when a public source identified the product:

- Jinko 650W: Angel Solar product page for Tiger Neo III 66QL6-BDV 650W
- Trina 625W / 635W: Trina Vertex N TSM-NEG19RC.20 datasheet; Angel lists this family
- Sunpro 630W: Angel page dimensions; SPDG630-N132R12 datasheet electricals
- Halo / Oliter: Angel battery pages for 51.2 V class packs

Clamp range, L-foot roof type, DC SPD voltage, and ATS poles remain unverified.

## Proposal quantity rules now used

Two-rail layout, from the proposal panel count, panels per row, orientation, and module size:

- Mid clamps = Σ (panels in row − 1) × 2
- End clamps = 4 × number of rows
- L-feet = Σ over rows of `[ceil(row length / roof spacing) + 1] × 2 rails`
- Rail sections follow each actual row length, including a shorter last row

These quantities were checked on a live proposal: 7 panels → 10 mid clamps, 8 end clamps, 20 L-feet; 8 panels → 12 mid clamps, 8 end clamps, 20 L-feet.
