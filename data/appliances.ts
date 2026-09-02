/** Predefined Philippine household appliances for the Appliance Calculator. */

export type ApplianceCategory =
  | "cooling"
  | "kitchen"
  | "water"
  | "electronics"
  | "lighting";

export interface ApplianceCatalogItem {
  id: string;
  name: string;
  category: ApplianceCategory;
  watts: number;
  defaultHours: number;
  /** lucide-react icon name */
  icon: string;
}

export const APPLIANCE_CATEGORIES: { id: ApplianceCategory; label: string }[] = [
  { id: "cooling", label: "Cooling" },
  { id: "kitchen", label: "Kitchen" },
  { id: "water", label: "Water / Utility" },
  { id: "electronics", label: "TV / Work / Electronics" },
  { id: "lighting", label: "Lighting" },
];

/** Realistic wattages for typical Philippine household appliances. */
export const APPLIANCE_CATALOG: ApplianceCatalogItem[] = [
  // Cooling
  { id: "ac-1hp", name: "Aircon 1 HP", category: "cooling", watts: 750, defaultHours: 8, icon: "Snowflake" },
  { id: "ac-1.5hp", name: "Aircon 1.5 HP", category: "cooling", watts: 1100, defaultHours: 8, icon: "Snowflake" },
  { id: "ac-2hp", name: "Aircon 2 HP", category: "cooling", watts: 1500, defaultHours: 8, icon: "Snowflake" },
  { id: "ac-3hp", name: "Aircon 3 HP", category: "cooling", watts: 2500, defaultHours: 6, icon: "Snowflake" },
  { id: "ac-4hp", name: "Aircon 4 HP", category: "cooling", watts: 3500, defaultHours: 6, icon: "Snowflake" },
  { id: "fan", name: "Electric Fan", category: "cooling", watts: 60, defaultHours: 10, icon: "Fan" },

  // Kitchen
  { id: "fridge", name: "Refrigerator", category: "kitchen", watts: 150, defaultHours: 24, icon: "Refrigerator" },
  { id: "freezer", name: "Chest / Double Freezer", category: "kitchen", watts: 200, defaultHours: 24, icon: "Refrigerator" },
  { id: "stove", name: "Electric / Induction Stove", category: "kitchen", watts: 2000, defaultHours: 1.5, icon: "Flame" },
  { id: "rice-cooker", name: "Rice Cooker", category: "kitchen", watts: 700, defaultHours: 1, icon: "CookingPot" },
  { id: "microwave", name: "Microwave / Oven Toaster", category: "kitchen", watts: 1200, defaultHours: 0.5, icon: "Microwave" },
  { id: "air-fryer", name: "Air Fryer", category: "kitchen", watts: 1500, defaultHours: 0.5, icon: "CookingPot" },

  // Water / Utility
  { id: "water-pump", name: "Water Pump", category: "water", watts: 750, defaultHours: 2, icon: "Droplets" },
  { id: "water-heater", name: "Water Heater", category: "water", watts: 1500, defaultHours: 1, icon: "Droplets" },
  { id: "washing-machine", name: "Washing Machine", category: "water", watts: 500, defaultHours: 1, icon: "WashingMachine" },

  // TV / Work / Electronics
  { id: "tv", name: "LED TV", category: "electronics", watts: 120, defaultHours: 5, icon: "Tv" },
  { id: "desktop", name: "Desktop Computer", category: "electronics", watts: 300, defaultHours: 6, icon: "Monitor" },
  { id: "laptop", name: "Laptop", category: "electronics", watts: 65, defaultHours: 6, icon: "Laptop" },
  { id: "monitor", name: "Monitor", category: "electronics", watts: 45, defaultHours: 6, icon: "Monitor" },
  { id: "router", name: "Router / Network Equipment", category: "electronics", watts: 15, defaultHours: 24, icon: "Wifi" },
  { id: "iron", name: "Electric Iron", category: "electronics", watts: 1000, defaultHours: 0.5, icon: "Shirt" },

  // Lighting
  { id: "led-bulb", name: "LED Bulb", category: "lighting", watts: 10, defaultHours: 6, icon: "Lightbulb" },
  { id: "cfl", name: "CFL / Fluorescent", category: "lighting", watts: 18, defaultHours: 6, icon: "Lightbulb" },
  { id: "incandescent", name: "Incandescent Bulb", category: "lighting", watts: 60, defaultHours: 4, icon: "Lightbulb" },
];

export const USAGE_PROFILES = {
  day: {
    id: "day" as const,
    label: "Day User",
    badge: undefined,
    description: "At home during the day — WFH, homemaker, kids. Minimal use at night.",
    nightFraction: 0.3,
    backupHours: 4,
  },
  balanced: {
    id: "balanced" as const,
    label: "Balanced User",
    badge: "Most common",
    description: "Aircon and appliances run through the day with evening use too.",
    nightFraction: 0.45,
    backupHours: 8,
  },
  night: {
    id: "night" as const,
    label: "Night User",
    badge: undefined,
    description: "Away during the day, heavy load after sunset — AC and appliances at night.",
    nightFraction: 0.65,
    backupHours: 12,
  },
} as const;

export type UsageProfileId = keyof typeof USAGE_PROFILES;
