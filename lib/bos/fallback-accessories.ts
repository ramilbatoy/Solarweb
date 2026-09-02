import type { BosAccessoryRef } from "@/types/bos";

/** Offline stand-ins matching live workbook names so matching still works without a DB. */
export const ACCESSORY_FALLBACK: BosAccessoryRef[] = [
  { id: "acc-rail-2.4", source: "mounting", name: "Aluminum Railing 2.4m", sku: "mounting|aluminum railing 2.4m|pcs", uom: "pcs", sellingPrice: 780, kitType: "railing" },
  { id: "acc-rail-3.5", source: "mounting", name: "Aluminum Railing 3.5m", sku: "mounting|aluminum railing 3.5m|pcs", uom: "pcs", sellingPrice: 1575, kitType: "railing" },
  { id: "acc-splice", source: "mounting", name: "Rail Splice", sku: "mounting|rail splice|pcs", uom: "pcs", sellingPrice: 96, kitType: "railing" },
  { id: "acc-gnd-clip", source: "mounting", name: "Grounding Clip", sku: "mounting|grounding clip|pcs", uom: "pcs", sellingPrice: 12, kitType: "grounding" },
  { id: "acc-gnd-lug", source: "mounting", name: "Grounding Lug", sku: "mounting|grounding lug|pcs", uom: "pcs", sellingPrice: 57, kitType: "grounding" },
  { id: "acc-gnd-rod", source: "mounting", name: "Grounding Rod 5/8 x 10ft cooper", sku: "mounting|grounding rod|pcs", uom: "pcs", sellingPrice: 1350, kitType: "grounding" },
  { id: "acc-thhn-5.5", source: "mounting", name: "5.5mm2 THHN Black or Red Per Meter", sku: "mounting|5.5mm2 thhn|meter", uom: "meter", sellingPrice: 128, kitType: "accessory" },
  { id: "acc-pv-6", source: "cable", name: "TUV approved 1*6mm2 solar cable 1500V", sku: "cable|tuv 6mm2|meter", uom: "meter", sellingPrice: 105, cableType: "cable", sizeGauge: "6mm2" },
  { id: "acc-pv-4", source: "cable", name: "TUV approved 1*4mm2 solar cable 1500V", sku: "cable|tuv 4mm2|meter", uom: "meter", sellingPrice: 90, cableType: "cable", sizeGauge: "4mm2" },
  { id: "acc-mc4", source: "cable", name: "MC4-1000V", sku: "cable|mc4-1000v|pcs", uom: "pcs", sellingPrice: 68, cableType: "connector" },
  { id: "acc-tbranch-2", source: "cable", name: "SY-BB21-A/B (2 to 1 T-branch connector)", sku: "cable|tbranch-2|pair", uom: "pair", sellingPrice: 413, cableType: "connector" },
  { id: "acc-isolator", source: "cable", name: "PV Isolation Switch YCISC8-32XPV E2 MC4", sku: "cable|pv isolator|pcs", uom: "pcs", sellingPrice: 2127, cableType: "connector" },
  { id: "acc-dc-mcb", source: "cable", name: "DC MCB YCB8-63PV 2P 16A/20A/25/32A/40A", sku: "cable|dc mcb 40a|pcs", uom: "pcs", sellingPrice: 552, cableType: "breaker" },
  { id: "acc-dc-mcb-63", source: "cable", name: "DC MCB YCB8-63PV 2P 63A", sku: "cable|dc mcb 63a|pcs", uom: "pcs", sellingPrice: 630, cableType: "breaker" },
  { id: "acc-dc-spd", source: "cable", name: "DC SPD 216KA 600V", sku: "cable|dc spd 600v|pcs", uom: "pcs", sellingPrice: 900, cableType: "spd" },
  { id: "acc-ac-mcb-32", source: "cable", name: "AC MCB 32A", sku: "cable|ac mcb 32a|pcs", uom: "pcs", sellingPrice: 630, cableType: "breaker" },
  { id: "acc-ac-mcb-40", source: "cable", name: "AC MCB 40a", sku: "cable|ac mcb 40a|pcs", uom: "pcs", sellingPrice: 645, cableType: "breaker" },
  { id: "acc-ac-mcb-63", source: "cable", name: "AC MCB 63A", sku: "cable|ac mcb 63a|pcs", uom: "pcs", sellingPrice: 675, cableType: "breaker" },
  { id: "acc-ac-mcb-2p", source: "cable", name: "AC MCB YCB7-63N 2P 16A/20A/25/32A/40A", sku: "cable|ac mcb 2p 40a|pcs", uom: "pcs", sellingPrice: 284, cableType: "breaker" },
  { id: "acc-ac-spd", source: "cable", name: "AC SPD YCS6-C 2P 20-40KA", sku: "cable|ac spd 2p|pcs", uom: "pcs", sellingPrice: 867, cableType: "spd" },
  { id: "acc-fuse", source: "cable", name: "SY-CF0-15/MNCF15A (1500V Solar inline Fused Connector 15A-30A)", sku: "cable|fused mc4|pair", uom: "pair", sellingPrice: 548, cableType: "connector" },
];
