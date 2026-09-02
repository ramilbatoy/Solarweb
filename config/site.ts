export const siteConfig = {
  name: "NeoStellar Solutions",
  tagline: "Philippines' smartest AI-powered Solar Planning Platform",
  description:
    "Estimate solar system size, panel requirements, battery capacity, hybrid inverter recommendations, daily production, savings, ROI, and more for Philippine homes.",
  url: process.env.AUTH_URL ?? "https://solarweb.ph",
  /** Served from `public/logoH.png` (source: `asset/logoH.png`). */
  logo: "/logoH.png",
  ogImage: "/og/default.png",
  links: {
    calculator: "/calculator",
    quickEstimate: "/quick-estimate",
    learn: "/learn",
    pricing: "/pricing",
  },
};

export const navLinks = [
  { title: "Calculator", href: "/calculator" },
  { title: "Appliance Calculator", href: "/appliance-calculator" },
  { title: "Quick Estimate", href: "/quick-estimate" },
  { title: "Packages", href: "/packages" },
  { title: "Learning", href: "/learn" },
  { title: "Pricing", href: "/pricing" },
];

export const footerLinks = {
  product: [
    { title: "Solar Calculator", href: "/calculator" },
    { title: "Appliance Calculator", href: "/appliance-calculator" },
    { title: "Panel Calculator", href: "/panels" },
    { title: "Battery Calculator", href: "/batteries" },
    { title: "Inverter Finder", href: "/inverters" },
    { title: "ROI Calculator", href: "/roi" },
  ],
  company: [
    { title: "Learning Center", href: "/learn" },
    { title: "Pricing", href: "/pricing" },
    { title: "Dashboard", href: "/dashboard" },
  ],
};
