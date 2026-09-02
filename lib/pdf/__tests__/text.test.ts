import { describe, expect, it } from "vitest";
import { sanitizePdfText } from "@/lib/pdf/text";
import { formatCurrency } from "@/utils/format";

describe("sanitizePdfText", () => {
  it("strips peso signs and PHP so Helvetica does not render ±", () => {
    expect(sanitizePdfText(formatCurrency(52500))).not.toMatch(/₱|±|PHP/i);
    expect(sanitizePdfText("₱5,500/month")).toBe("5,500/month");
    expect(sanitizePdfText("PHP 52,500")).toBe("52,500");
  });

  it("strips ± and maps dashes that Helvetica cannot draw", () => {
    expect(sanitizePdfText("tolerance ±5%")).toBe("tolerance 5%");
    expect(sanitizePdfText("Planning estimate only — not a quote")).toBe(
      "Planning estimate only - not a quote"
    );
    expect(sanitizePdfText("7× 550W")).toBe("7x 550W");
  });
});
