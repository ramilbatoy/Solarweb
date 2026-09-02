/** Seed data for distribution utilities — used when DB unavailable.
 *  `fixedMonthlyCharge` = non-kWh portion of the bill (metering, fixed
 *  system/supply charges) that solar cannot offset. Planning estimates. */
export const UTILITY_SEED = [
  {
    shortCode: "MERALCO",
    name: "Manila Electric Company (Meralco)",
    region: "Metro Manila",
    ratePerKwh: 13.82,
    exportCredit: 5.0,
    fixedMonthlyCharge: 150,
  },
  {
    shortCode: "VECO",
    name: "Visayan Electric Company (VECO)",
    region: "Cebu",
    ratePerKwh: 12.88,
    exportCredit: 5.0,
    fixedMonthlyCharge: 130,
  },
  {
    shortCode: "DLPC",
    name: "Davao Light and Power (DLPC)",
    region: "Davao",
    ratePerKwh: 12.3,
    exportCredit: 5.0,
    fixedMonthlyCharge: 120,
  },
  {
    shortCode: "MORE",
    name: "MORE Electric and Power (Iloilo)",
    region: "Iloilo",
    ratePerKwh: 13.91,
    exportCredit: 5.0,
    fixedMonthlyCharge: 130,
  },
  {
    shortCode: "NEPC",
    name: "Negros Electric and Power (NEPC)",
    region: "Bacolod",
    ratePerKwh: 13.84,
    exportCredit: 5.0,
    fixedMonthlyCharge: 130,
  },
  {
    shortCode: "PENELCO",
    name: "Pampanga Electric Cooperative (PENELCO)",
    region: "Pampanga",
    ratePerKwh: 13.5,
    exportCredit: 5.0,
    fixedMonthlyCharge: 120,
  },
] as const;

/** Approximate coordinates for seed cities so PVGIS can be queried
 *  even when the database has no lat/lng stored. */
export const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Manila: { lat: 14.5995, lng: 120.9842 },
  "Quezon City": { lat: 14.676, lng: 121.0437 },
  Makati: { lat: 14.5547, lng: 121.0244 },
  Pasig: { lat: 14.5764, lng: 121.0851 },
  Taguig: { lat: 14.5176, lng: 121.0509 },
  "Cebu City": { lat: 10.3157, lng: 123.8854 },
  Mandaue: { lat: 10.3236, lng: 123.9223 },
  "Lapu-Lapu": { lat: 10.3103, lng: 123.9494 },
  "Davao City": { lat: 7.1907, lng: 125.4553 },
  Angeles: { lat: 15.145, lng: 120.5887 },
  "San Fernando": { lat: 15.0286, lng: 120.6898 },
  Clark: { lat: 15.1855, lng: 120.5433 },
  "Iloilo City": { lat: 10.7202, lng: 122.5621 },
  "Batangas City": { lat: 13.7565, lng: 121.0583 },
  Lipa: { lat: 13.9411, lng: 121.1624 },
  Calamba: { lat: 14.2117, lng: 121.1653 },
};

export const REGION_SEED = [
  { name: "Metro Manila", psh: 4.5, cities: ["Manila", "Quezon City", "Makati", "Pasig", "Taguig"] },
  { name: "Cebu", psh: 4.8, cities: ["Cebu City", "Mandaue", "Lapu-Lapu"] },
  { name: "Davao", psh: 4.6, cities: ["Davao City"] },
  { name: "Central Luzon", psh: 4.7, cities: ["Angeles", "San Fernando", "Clark"] },
  { name: "Iloilo", psh: 4.5, cities: ["Iloilo City"] },
  { name: "CALABARZON", psh: 4.6, cities: ["Batangas City", "Lipa", "Calamba"] },
] as const;
