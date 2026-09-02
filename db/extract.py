import pdfplumber
import json

out = []
with pdfplumber.open("1.pdf") as pdf:
    for pi, page in enumerate(pdf.pages, 1):
        # Try lattice/table extraction first
        tables = page.extract_tables()
        page_rows = []
        for t in tables:
            for row in t:
                cells = [ (c or "").replace("\n", " ").strip() for c in row ]
                if any(cells):
                    page_rows.append(cells)
        out.append({"page": pi, "rows": page_rows})

print(json.dumps(out, ensure_ascii=False, indent=1))
