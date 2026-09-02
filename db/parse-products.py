#!/usr/bin/env python3
"""Parse panels, inverters, batteries from db/1.pdf with SRP-aligned rows."""
import json
import re
import pdfplumber

ACCESSORY = re.compile(
    r"cable|mcb|mccb|spd|connector|clamp|railing|conduit|tape|nipple|hub|meter|gland|breaker|"
    r"tool kit|distribution box|mc4|prefab|setup \(no batt|t-branch|y cable|elastoseal|"
    r"moulding|hdpe|thhn|grounding rod|splicer|lug|bushing|elbow|adapter|locknut|coupling|"
    r"wrench|ezlogger|smart meter|gm\d|smart001",
    re.I,
)
BUNDLE = re.compile(
    r"all in one|split hybrid|prefab|no batt & pv|\d+\.?\d*kw\s*\+\s*\d+kwh",
    re.I,
)
PANEL = re.compile(r"\d{3}w|mono|bifacial|tier\s*1|back contact|gbc tech", re.I)
BATTERY = re.compile(r"powerwall|battery|\d+ah|wheel mounted|stackable|floor mount", re.I)
INVERTER = re.compile(
    r"inverter|grid\s*tie|gridtie|hybrid|on-grid|offgrid|off-grid|gw\d|deye|goodwe|\bgt\b",
    re.I,
)

def parse_price(s):
    m = re.search(r"([\d,]+(?:\.\d{2})?)", s.replace(" ", ""))
    return float(m.group(1).replace(",", "")) if m else None

def is_inverter(desc):
    d = desc.lower()
    return bool(
        INVERTER.search(d)
        or re.search(r"\bgw\d|f\d{4}\b", d, re.I)
        or re.search(r"\b\d+kw\s+1ph\s+gt\b", d, re.I)
    )

def classify(desc):
    d = desc.lower()
    if BUNDLE.search(d):
        return None
    # Inverters bundled with smart meters are still inverters (not accessories).
    if is_inverter(desc):
        return "inverter"
    if ACCESSORY.search(d):
        return None
    if PANEL.search(d) and not BATTERY.search(d):
        return "panel"
    if BATTERY.search(d) and "inverter" not in d and "prefab" not in d:
        return "battery"
    if re.search(r"\d{3}w", d, re.I):
        return "panel"
    return None

def extract_brand(desc):
    known = [
        "Phlsolar", "PHLSolar", "Powitt", "Gokin", "Longi", "Solax", "Foxess", "Hypontech",
        "Megarevo", "Luxpower", "Sunways", "Goodwe", "Deye", "Livoltek", "LVFU", "SRNE",
        "CST", "WIPUVO",
    ]
    for b in known:
        if b.lower() in desc.lower():
            return "PHLSolar" if b.upper() == "PHLSOLAR" else b
    return desc.split()[0]

products = []
seen = set()

with pdfplumber.open("1.pdf") as pdf:
    for page in pdf.pages:
        for table in page.extract_tables():
            for row in table:
                if len(row) < 4:
                    continue
                desc = (row[1] or "").replace("\n", " ").strip()
                srp_cell = (row[3] or "").replace("\n", " ").strip()
                if not desc or desc == "DESCRIPTION" or not srp_cell:
                    continue
                srp = parse_price(srp_cell)
                if not srp or srp < 100:
                    continue
                kind = classify(desc)
                if not kind:
                    continue
                brand = extract_brand(desc)
                model = re.sub(rf"^{re.escape(brand)}\s*", "", desc, flags=re.I).strip() or desc
                key = (kind, brand.lower(), model.lower())
                if key in seen:
                    continue
                seen.add(key)
                products.append({
                    "type": kind,
                    "brand": brand,
                    "model": model,
                    "srp": int(srp) if srp == int(srp) else srp,
                    "description": desc,
                })

print(json.dumps(products, ensure_ascii=False, indent=2))
print(f"\n# counts: panels={sum(1 for p in products if p['type']=='panel')} "
      f"inverters={sum(1 for p in products if p['type']=='inverter')} "
      f"batteries={sum(1 for p in products if p['type']=='battery')}", file=__import__('sys').stderr)
