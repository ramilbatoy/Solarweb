export const LEARNING_ARTICLES = [
  {
    slug: "what-is-hybrid-inverter",
    title: "What is a Hybrid Inverter?",
    excerpt: "How hybrid inverters manage solar, grid, and battery power in Philippine homes.",
    category: "Components",
    readTime: 5,
    content: `A hybrid inverter is the brain of a modern solar system. Unlike a simple grid-tie inverter that only converts DC solar power to AC for your home, a hybrid inverter can also manage battery charging and discharging, and switch to backup mode during brownouts.

In the Philippines, where power outages are common, hybrid inverters are the most popular choice for residential solar. Brands like Deye, Growatt, and Solis dominate the market.

When the grid is available, solar power flows to your loads first, then charges the battery, then exports excess to the grid (if net metering is enabled). During a brownout, the inverter islanded mode keeps your essential circuits powered from the battery and any available solar production.

Key specs to check: rated AC output (kW), surge capacity for AC startup, battery voltage compatibility (24V or 48V), and number of MPPT channels for panel strings.`,
  },
  {
    slug: "12v-vs-24v-solar",
    title: "12V vs 24V vs 48V: Which System Voltage?",
    excerpt: "Why Philippine residential solar systems use 24V or 48V, and when 12V makes sense.",
    category: "Design",
    readTime: 6,
    content: `System voltage determines wire sizing, component compatibility, and scalability. In the Philippines residential market:

12V systems (up to ~2kW): Common for small DIY setups, camping, or single-room backup. Thicker wires needed for the same power. Limited scalability.

24V systems (2-5kW): Sweet spot for small to medium homes. Good balance of wire cost and component availability. Pylontech US3000C batteries are popular at this voltage.

48V systems (5kW+): Standard for larger residential and commercial installs. Thinner wires, less copper loss, better efficiency. Required for most 5kW+ hybrid inverters.

Our calculator automatically selects voltage based on your system size. Going higher voltage is almost always better for systems above 3kW.`,
  },
  {
    slug: "net-metering-philippines",
    title: "Net Metering in the Philippines",
    excerpt: "How Republic Act 9513 lets you sell excess solar back to your distribution utility.",
    category: "Policy",
    readTime: 7,
    content: `Net metering in the Philippines is governed by Republic Act 9513 (Renewable Energy Act) and DOE Department Circular 2012. Your distribution utility (Meralco, VECO, DLPC, etc.) is legally required to accept net metering applications for systems up to 100kW.

How it works: Solar generates during the day. What you use directly reduces your bill. Excess flows back to the grid and earns credits at the Weighted Average Cost of Power (WACP), approximately ₱5/kWh — lower than the retail rate of ₱13-14/kWh.

This means self-consumption is more valuable than export. Running AC during peak solar hours (10am-3pm) maximizes savings. Credits roll over month to month.

Registration is free but takes 1-3 months for meter replacement. We model both self-consumption savings and export credits in our calculator.`,
  },
  {
    slug: "why-lifepo4-battery",
    title: "Why LiFePO4 for Home Solar?",
    excerpt: "Lithium Iron Phosphate batteries are the safest and most durable choice for Philippine homes.",
    category: "Components",
    readTime: 4,
    content: `LiFePO4 (Lithium Iron Phosphate) is the standard chemistry for home solar batteries in 2026. Compared to older lead-acid or NMC lithium batteries:

Safety: No thermal runaway risk — critical in hot Philippine climates. Pylontech, BYD, and Deye batteries all use LiFePO4.

Cycle life: 6,000+ cycles at 80% depth of discharge. At one cycle per day, that's 16+ years of daily use.

Efficiency: 95%+ round-trip efficiency vs 70-80% for lead-acid.

Depth of discharge: Safely use 85-90% of rated capacity vs 50% for lead-acid.

Our calculator assumes 85% usable depth of discharge and sizes batteries for your chosen backup hours.`,
  },
  {
    slug: "system-losses-explained",
    title: "Solar System Losses Explained",
    excerpt: "Where your solar energy goes — and why we use an 80% performance ratio.",
    category: "Technical",
    readTime: 5,
    content: `No solar system converts 100% of sunlight into usable electricity. Typical losses in a Philippine residential install:

Inverter conversion: 3-5% (DC to AC). Temperature derating: 5-10% on hot roofs. Wiring losses: 1-3%. Soiling and dust: 2-5% in dry season. Mismatch between panels: 1-2%.

Combined, these reduce output to roughly 75-85% of theoretical maximum. We use an 80% performance ratio (20% loss buffer) — conservative but realistic for quality Tier 1 installs.

Dirt, shading, and poor installation can push losses higher. Regular panel cleaning and professional installation keep you near the 80% target.`,
  },
];
