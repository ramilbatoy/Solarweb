/**
 * Solar panels, inverters, and batteries extracted from db/1.pdf (SRP column).
 *
 * Prices are taken from the SRP column of the price list dated 4/30/2026.
 * The PDF was parsed with a layout-aware table extractor (see db/extract.py) so
 * each SRP is aligned to its correct product row.
 *
 * Excluded from this catalog (not panels/inverters/batteries):
 *  - Accessories: MC4 connectors, distribution boxes, smart meters, EzLogger,
 *    breakers/MCB/MCCB/SPD, cables, conduit, railings, clamps, tools, moulding.
 *  - Bundled kits: Livoltek "X+5kWh" all-in-one/split systems and all "Prefab"
 *    setups (these mix an inverter + battery in one SKU and are not a single
 *    atomic product).
 */
export type PriceListPanel = {
  brand: string;
  model: string;
  wattage: number;
  efficiency: number;
  srp: number;
};

export type PriceListInverter = {
  brand: string;
  model: string;
  type: "hybrid" | "grid-tie" | "off-grid";
  powerKw: number;
  voltage: number;
  srp: number;
};

export type PriceListBattery = {
  brand: string;
  model: string;
  capacityKwh: number;
  voltage: number;
  chemistry: string;
  srp: number;
};

// --- Panels (PDF page 1) ---
export const PRICE_LIST_PANELS: PriceListPanel[] = [
  { brand: "PHLSolar", model: "625W Mono Bifacial N-type Tier 1", wattage: 625, efficiency: 22.5, srp: 6500 },
  { brand: "Powitt", model: "610W Mono Bifacial N-type Tier 1", wattage: 610, efficiency: 22.5, srp: 6300 },
  { brand: "Gokin", model: "650W GBC Tech", wattage: 650, efficiency: 24.6, srp: 6600 },
  { brand: "Longi", model: "650W Mono Back Contact", wattage: 650, efficiency: 23.0, srp: 6700 },
];

// --- Inverters (PDF pages 1-5) ---
export const PRICE_LIST_INVERTERS: PriceListInverter[] = [
  // Solax / Foxess grid-tie (page 1)
  { brand: "Solax", model: "6kW Grid-tie", type: "grid-tie", powerKw: 6, voltage: 48, srp: 27000 },
  { brand: "Solax", model: "8kW Grid-tie", type: "grid-tie", powerKw: 8, voltage: 48, srp: 35000 },
  { brand: "Solax", model: "10kW Grid-tie", type: "grid-tie", powerKw: 10, voltage: 48, srp: 38000 },
  { brand: "Foxess", model: "F6000 Grid-tie", type: "grid-tie", powerKw: 6, voltage: 48, srp: 27500 },
  { brand: "Foxess", model: "F8000 Grid-tie", type: "grid-tie", powerKw: 8, voltage: 48, srp: 39000 },

  // Sunways grid-tie (page 2)
  { brand: "Sunways", model: "3.0kWp Grid Tie", type: "grid-tie", powerKw: 3, voltage: 48, srp: 20500 },
  { brand: "Sunways", model: "6.0kWp Grid Tie", type: "grid-tie", powerKw: 6, voltage: 48, srp: 30500 },
  { brand: "Sunways", model: "8.0kWp Grid Tie", type: "grid-tie", powerKw: 8, voltage: 48, srp: 40000 },
  { brand: "Sunways", model: "10.0kWp Grid Tie", type: "grid-tie", powerKw: 10, voltage: 48, srp: 45000 },

  // Hypontech (page 2)
  { brand: "Hypontech", model: "HPS-5000D On-grid 1ph", type: "grid-tie", powerKw: 5, voltage: 48, srp: 22000 },
  { brand: "Hypontech", model: "HPS-8000 On-grid 1ph", type: "grid-tie", powerKw: 8, voltage: 48, srp: 34000 },
  { brand: "Hypontech", model: "HPS-10500T On-grid 1ph", type: "grid-tie", powerKw: 10.5, voltage: 48, srp: 42000 },
  { brand: "Hypontech", model: "HES-6000 Hybrid 1ph", type: "hybrid", powerKw: 6, voltage: 48, srp: 56000 },
  { brand: "Hypontech", model: "HPT-25KL On-grid 3ph LV", type: "grid-tie", powerKw: 25, voltage: 48, srp: 127000 },
  { brand: "Hypontech", model: "HPT-50K On-grid 3ph HV", type: "grid-tie", powerKw: 50, voltage: 48, srp: 137000 },

  // Megarevo / Luxpower (page 2-3)
  { brand: "Megarevo", model: "6KW HOOG Inverter", type: "hybrid", powerKw: 6, voltage: 48, srp: 43000 },
  { brand: "Megarevo", model: "8KW HOOG Inverter", type: "hybrid", powerKw: 8, voltage: 48, srp: 78000 },
  { brand: "Luxpower", model: "6kW Smart Hybrid Parallel", type: "hybrid", powerKw: 6, voltage: 48, srp: 56000 },
  { brand: "Luxpower", model: "Sonar 6kW Off-grid", type: "off-grid", powerKw: 6, voltage: 48, srp: 26500 },
  { brand: "Luxpower", model: "SNA 12kW ECO Hybrid", type: "hybrid", powerKw: 12, voltage: 48, srp: 66000 },

  // Deye (page 3)
  { brand: "Deye", model: "Hybrid 3.6kW", type: "hybrid", powerKw: 3.6, voltage: 48, srp: 47000 },
  { brand: "Deye", model: "Hybrid 6kW", type: "hybrid", powerKw: 6, voltage: 48, srp: 59000 },
  { brand: "Deye", model: "Hybrid 8kW", type: "hybrid", powerKw: 8, voltage: 48, srp: 81000 },
  { brand: "Deye", model: "Hybrid 12kW 1ph", type: "hybrid", powerKw: 12, voltage: 48, srp: 96000 },
  { brand: "Deye", model: "Hybrid 12kW 3ph", type: "hybrid", powerKw: 12, voltage: 48, srp: 126000 },
  { brand: "Deye", model: "Hybrid 16kW 1ph", type: "hybrid", powerKw: 16, voltage: 48, srp: 137000 },
  { brand: "Deye", model: "Hybrid 18kW 1ph", type: "hybrid", powerKw: 18, voltage: 48, srp: 152000 },

  // Goodwe (page 3-4)
  { brand: "Goodwe", model: "GW1500-XS-30 GT 1ph 1.5kW", type: "grid-tie", powerKw: 1.5, voltage: 48, srp: 15000 },
  { brand: "Goodwe", model: "GW3000-XS-11 GT 1ph 3kW", type: "grid-tie", powerKw: 3, voltage: 48, srp: 18500 },
  { brand: "Goodwe", model: "GW6000-DSN-30 GT 1ph 6kW", type: "grid-tie", powerKw: 6, voltage: 48, srp: 26500 },
  { brand: "Goodwe", model: "GW10K-MS-30 GT 1ph 10kW", type: "grid-tie", powerKw: 10, voltage: 48, srp: 41500 },
  { brand: "Goodwe", model: "GW3000-ES-20 HYB 1ph 3kW", type: "hybrid", powerKw: 3, voltage: 48, srp: 45000 },
  { brand: "Goodwe", model: "GW6000-ES-20 HYB 1ph 6kW", type: "hybrid", powerKw: 6, voltage: 48, srp: 49000 },
  { brand: "Goodwe", model: "GW8000-ES-C10 Hybrid 8kW 1ph", type: "hybrid", powerKw: 8, voltage: 48, srp: 75000 },
  { brand: "Goodwe", model: "GW10K-ES-C10 Hybrid 10kW 1ph", type: "hybrid", powerKw: 10, voltage: 48, srp: 80000 },
  { brand: "Goodwe", model: "GW12K-ES-C10 Hybrid 12kW 1ph", type: "hybrid", powerKw: 12, voltage: 48, srp: 82000 },
  { brand: "Goodwe", model: "GW73KLV-HT 3PH", type: "grid-tie", powerKw: 73, voltage: 48, srp: 218000 },
  { brand: "Goodwe", model: "GW120K-HT 3PH", type: "grid-tie", powerKw: 120, voltage: 48, srp: 275000 },

  // Livoltek (page 4-5)
  { brand: "Livoltek", model: "5kW Grid-tied Zero Export", type: "grid-tie", powerKw: 5, voltage: 48, srp: 22000 },
  { brand: "Livoltek", model: "10kW Grid-tied Zero Export", type: "grid-tie", powerKw: 10, voltage: 48, srp: 29000 },
  { brand: "Livoltek", model: "6kW 1ph GT", type: "grid-tie", powerKw: 6, voltage: 48, srp: 23000 },
  { brand: "Livoltek", model: "10kW 1ph GT", type: "grid-tie", powerKw: 10, voltage: 48, srp: 31000 },
  { brand: "Livoltek", model: "6kW 1ph Hybrid On-grid", type: "hybrid", powerKw: 6, voltage: 48, srp: 41000 },
  { brand: "Livoltek", model: "6kW 1ph Hybrid Off-grid", type: "off-grid", powerKw: 6, voltage: 48, srp: 22000 },

  // SRNE (page 5)
  { brand: "SRNE", model: "Hybrid 6kW", type: "hybrid", powerKw: 6, voltage: 48, srp: 39000 },
  { brand: "SRNE", model: "Hybrid 8kW", type: "hybrid", powerKw: 8, voltage: 48, srp: 57000 },
  { brand: "SRNE", model: "Hybrid 12kW", type: "hybrid", powerKw: 12, voltage: 48, srp: 77000 },
  { brand: "SRNE", model: "Hybrid 18kW", type: "hybrid", powerKw: 18, voltage: 48, srp: 120000 },
];

// --- Batteries (PDF pages 4-7). Capacity = nominal voltage x Ah. ---
export const PRICE_LIST_BATTERIES: PriceListBattery[] = [
  // Livoltek (page 4)
  { brand: "Livoltek", model: "BLF51-5R32001 IP65 100AH", capacityKwh: 5.12, voltage: 51, chemistry: "LiFePO4", srp: 38000 },
  { brand: "Livoltek", model: "BLF-B51100R11001 IP21 100AH", capacityKwh: 5.12, voltage: 51, chemistry: "LiFePO4", srp: 33000 },

  // LVFU Powerwall (page 5)
  { brand: "LVFU", model: "Powerwall 51.2V 100AH", capacityKwh: 5.12, voltage: 51, chemistry: "LiFePO4", srp: 41000 },
  { brand: "LVFU", model: "Powerwall 51.2V 200AH", capacityKwh: 10.24, voltage: 51, chemistry: "LiFePO4", srp: 71000 },

  // LVFU wheel / stackable / low-voltage (page 6)
  { brand: "LVFU", model: "Wheel Mounted 51.2V 280AH", capacityKwh: 14.34, voltage: 51, chemistry: "LiFePO4", srp: 98000 },
  { brand: "LVFU", model: "Wheel Mounted 51.2V 314AH", capacityKwh: 16.08, voltage: 51, chemistry: "LiFePO4", srp: 107000 },
  { brand: "LVFU", model: "Stackable 51.2V 100AH", capacityKwh: 5.12, voltage: 51, chemistry: "LiFePO4", srp: 40000 },
  { brand: "LVFU", model: "Stackable 51.2V 200AH", capacityKwh: 10.24, voltage: 51, chemistry: "LiFePO4", srp: 80000 },
  { brand: "LVFU", model: "12.8V 100AH", capacityKwh: 1.28, voltage: 13, chemistry: "LiFePO4", srp: 11000 },
  { brand: "LVFU", model: "12.8V 200AH", capacityKwh: 2.56, voltage: 13, chemistry: "LiFePO4", srp: 25691 },
  { brand: "LVFU", model: "25.6V 100AH", capacityKwh: 2.56, voltage: 26, chemistry: "LiFePO4", srp: 22000 },
  { brand: "LVFU", model: "25.6V 200AH", capacityKwh: 5.12, voltage: 26, chemistry: "LiFePO4", srp: 51531 },

  // PHLSolar (page 6)
  { brand: "PHLSolar", model: "Powerwall 51.2V 100AH", capacityKwh: 5.12, voltage: 51, chemistry: "LiFePO4", srp: 42000 },
  { brand: "PHLSolar", model: "Powerwall 51.2V 200AH", capacityKwh: 10.24, voltage: 51, chemistry: "LiFePO4", srp: 74000 },
  { brand: "PHLSolar", model: "Wall/Wheel 51.2V 280AH", capacityKwh: 14.34, voltage: 51, chemistry: "LiFePO4", srp: 91000 },
  { brand: "PHLSolar", model: "Floor Mount 51.2V 314AH WiFi", capacityKwh: 16.08, voltage: 51, chemistry: "LiFePO4", srp: 108000 },
  { brand: "PHLSolar", model: "Floor Mount 51.2V 412AH WiFi", capacityKwh: 21.09, voltage: 51, chemistry: "LiFePO4", srp: 145000 },

  // Livoltek Powerwall (page 6)
  { brand: "Livoltek", model: "Powerwall 51.2V 100AH", capacityKwh: 5.12, voltage: 51, chemistry: "LiFePO4", srp: 31000 },

  // WIPUVO (page 7)
  { brand: "WIPUVO", model: "Powerwall 51.2V 100AH", capacityKwh: 5.12, voltage: 51, chemistry: "LiFePO4", srp: 43000 },
  { brand: "WIPUVO", model: "Powerwall 51.2V 200AH", capacityKwh: 10.24, voltage: 51, chemistry: "LiFePO4", srp: 75000 },
  { brand: "WIPUVO", model: "Powerwall 51.2V 300AH", capacityKwh: 15.36, voltage: 51, chemistry: "LiFePO4", srp: 93000 },

  // CST (page 7)
  { brand: "CST", model: "Wheel Mounted 51.2V 300AH", capacityKwh: 15.36, voltage: 51, chemistry: "LiFePO4", srp: 102000 },
  { brand: "CST", model: "Wheel Mounted 51.2V 314AH", capacityKwh: 16.08, voltage: 51, chemistry: "LiFePO4", srp: 105000 },
  { brand: "CST", model: "Wheel Mounted 51.2V 324AH", capacityKwh: 16.59, voltage: 51, chemistry: "LiFePO4", srp: 125000 },
];
