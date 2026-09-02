export function formatCurrency(amount: number, compact = false): string {
  if (compact && amount >= 1_000_000) {
    return `₱${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (compact && amount >= 1_000) {
    return `₱${(amount / 1_000).toFixed(0)}k`;
  }
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatKwh(kwh: number, decimals = 1): string {
  return `${kwh.toFixed(decimals)} kWh`;
}

export function formatKw(kw: number, decimals = 1): string {
  return `${kw.toFixed(decimals)} kW`;
}

export function formatPercent(value: number, decimals = 1): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

export function formatYears(years: number | null): string {
  if (years === null || !Number.isFinite(years)) return "—";
  return `${years.toFixed(1)} years`;
}
