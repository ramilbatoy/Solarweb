import React, { type ReactNode } from "react";
import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
} from "@react-pdf/renderer";
import type { EstimateResult } from "@/types";
import {
  backupHoursEstimate,
  bosLinesByCategory,
  clientNameDisplay,
  consumptionLabel,
  proposalAssumptionsLines,
  proposalBatteryPreferenceLabel,
  proposalInstallationLinesForDisplay,
  proposalStatusLine,
  proposalSystemTypeLabel,
  summarizeProposalCosts,
  clientProposalSnapshot,
  type ProposalPdfMeta,
} from "@/lib/pdf/proposal-meta";
import { proposalLogoFilePath } from "@/lib/pdf/logo";
import { sanitizePdfText } from "@/lib/pdf/text";

const styles = StyleSheet.create({
  page: { padding: 32, fontFamily: "Helvetica", fontSize: 10, color: "#1a1a1a" },
  header: { marginBottom: 12 },
  logo: { width: 168, height: 60, objectFit: "contain", marginBottom: 8 },
  title: { fontSize: 20, fontWeight: "bold", marginBottom: 4 },
  clientName: { fontSize: 14, fontWeight: "bold", marginBottom: 6, color: "#1a1a1a" },
  subtitle: { fontSize: 10, color: "#555", marginBottom: 2 },
  badge: {
    fontSize: 9,
    color: "#b45309",
    backgroundColor: "#fff7ed",
    paddingVertical: 4,
    paddingHorizontal: 8,
    alignSelf: "flex-start",
    marginTop: 4,
  },
  badgeMuted: { fontSize: 9, color: "#555", marginTop: 4 },
  section: { marginBottom: 10 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "bold",
    marginBottom: 5,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e5e5",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
    gap: 12,
    alignItems: "flex-start",
  },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#ccc",
    paddingBottom: 4,
    marginBottom: 4,
    marginTop: 4,
  },
  tableRow: { flexDirection: "row", marginBottom: 5, gap: 4, alignItems: "flex-start" },
  colItem: { flex: 1, minWidth: 0, paddingRight: 4 },
  colQty: { width: 24, textAlign: "right", flexShrink: 0 },
  colUnit: { width: 58, textAlign: "right", flexShrink: 0 },
  colTotal: { width: 58, textAlign: "right", flexShrink: 0 },
  th: { fontSize: 8, color: "#666", fontWeight: "bold" },
  label: { color: "#666", flex: 1, paddingRight: 8 },
  value: { fontWeight: "bold", textAlign: "right", width: 120, flexShrink: 0 },
  product: { fontWeight: "bold", fontSize: 9 },
  specs: { fontSize: 8, color: "#555", marginTop: 1 },
  note: { fontSize: 8, color: "#666", lineHeight: 1.35, marginTop: 2 },
  subnote: { fontSize: 8, color: "#888", marginTop: 1 },
  disclaimer: { fontSize: 8, color: "#888", marginTop: 10, lineHeight: 1.35 },
  footer: { fontSize: 8, color: "#aaa", marginTop: 6 },
  bomFoot: {
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: "#e5e5e5",
    gap: 2,
  },
  bomFootRow: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  groupTitle: { fontSize: 9, color: "#666", fontWeight: "bold", marginTop: 5, marginBottom: 2 },
  snapshot: {
    backgroundColor: "#fff7ed",
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#fed7aa",
  },
  snapshotTitle: {
    fontSize: 11,
    fontWeight: "bold",
    marginBottom: 6,
    color: "#9a3412",
  },
});

interface ProposalDocumentProps {
  result: EstimateResult;
  meta: ProposalPdfMeta;
  formatCurrency: (n: number) => string;
  formatKw: (n: number) => string;
  formatKwh: (n: number) => string;
  formatYears: (years: number | null) => string;
}

function sanitizePdfChild(child: ReactNode): ReactNode {
  if (typeof child === "string" || typeof child === "number") {
    return sanitizePdfText(String(child));
  }
  return child;
}

function PdfText({ children, style }: { children?: ReactNode; style?: unknown }) {
  const content = Array.isArray(children)
    ? children.map(sanitizePdfChild)
    : sanitizePdfChild(children);
  return <Text style={style as never}>{content}</Text>;
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.row}>
      <PdfText style={styles.label}>{label}</PdfText>
      <PdfText style={bold ? [styles.value, { fontSize: 11 }] : styles.value}>{value}</PdfText>
    </View>
  );
}

function formatProposalAmount(amount: number, formatCurrency: (n: number) => string): string {
  return formatCurrency(Math.abs(amount));
}

export function ProposalDocument({
  result,
  meta,
  formatCurrency,
  formatKw,
  formatKwh,
  formatYears,
}: ProposalDocumentProps) {
  const generated = meta.generatedAt.toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const backupHrs = backupHoursEstimate(result);
  const costs = summarizeProposalCosts(result);
  const displayInstallLines = proposalInstallationLinesForDisplay(
    costs.installationLines,
    result.laborAdjustment ?? 0
  );
  const assumptions = proposalAssumptionsLines(result);
  const clientName = clientNameDisplay(result);
  const clientSnapshot = clientProposalSnapshot(result, {
    formatCurrency,
    formatKw,
    formatKwh,
    formatYears,
  });
  const isClientPdf = meta.variant === "client";

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Image src={proposalLogoFilePath()} style={styles.logo} />
          <PdfText style={styles.title}>Solar System Proposal</PdfText>
          {clientName ? <PdfText style={styles.clientName}>Prepared for {clientName}</PdfText> : null}
          <PdfText style={styles.subtitle}>NeoStellar Solutions · Philippines Solar Planning</PdfText>
          <PdfText style={styles.subtitle}>
            Generated {generated}
            {meta.projectId ? ` · Ref ${meta.projectId.slice(0, 8)}` : ""}
          </PdfText>
          {isClientPdf ? null : meta.isCustomized || result.tuned ? (
            <PdfText style={styles.badge}>CUSTOMIZED CONFIGURATION</PdfText>
          ) : (
            <PdfText style={styles.badgeMuted}>{proposalStatusLine(meta, result)}</PdfText>
          )}
        </View>

        {!isClientPdf && clientSnapshot ? (
          <View style={styles.snapshot} wrap={false}>
            <PdfText style={styles.snapshotTitle}>Client Proposal Snapshot</PdfText>
            {clientSnapshot.map((row) => (
              <Row key={row.label} label={row.label} value={row.value} />
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <PdfText style={styles.sectionTitle}>Your Requirements</PdfText>
          {isClientPdf ? null : <Row label="Consumption" value={consumptionLabel(result)} />}
          <Row label="System type" value={proposalSystemTypeLabel(result)} />
          {isClientPdf ? null : (
            <Row label="Battery preference" value={proposalBatteryPreferenceLabel(result)} />
          )}
          {!isClientPdf && result.inputs.budgetMax != null && (
            <Row label="Budget target" value={formatCurrency(result.inputs.budgetMax)} />
          )}
        </View>

        <View style={styles.section}>
          <PdfText style={styles.sectionTitle}>System Summary</PdfText>
          {isClientPdf ? null : <Row label="System size" value={formatKw(result.systemSizeKw)} />}
          <Row label="Panel count" value={`${result.panelCount} panels`} />
          <Row label="System voltage" value={`${result.systemVoltage}V`} />
          {isClientPdf ? null : (
            <Row label="Daily production" value={formatKwh(result.production.dailyKwh)} />
          )}
          {!isClientPdf && backupHrs != null && (
            <Row label="Est. backup" value={`~${backupHrs} hours at average load`} />
          )}
        </View>

        <View style={styles.section}>
          <PdfText style={styles.sectionTitle}>Bill of Materials</PdfText>
          {isClientPdf ? null : (
            <PdfText style={styles.note}>
              Unit prices are catalog SRP. Line totals match the hardware rows in the cost breakdown.
            </PdfText>
          )}
          <View style={styles.tableHeader}>
            <PdfText style={[styles.th, styles.colItem]}>Item</PdfText>
            <PdfText style={[styles.th, styles.colQty]}>Qty</PdfText>
            {isClientPdf ? null : <PdfText style={[styles.th, styles.colUnit]}>SRP</PdfText>}
            {isClientPdf ? null : <PdfText style={[styles.th, styles.colTotal]}>Total</PdfText>}
          </View>
          {costs.lines.map((line) => (
            <View key={line.id} style={styles.tableRow} wrap={false}>
              <View style={styles.colItem}>
                <PdfText style={styles.product}>{line.title}</PdfText>
                <PdfText style={styles.specs}>{line.product}</PdfText>
                <PdfText style={styles.specs}>{line.specs}</PdfText>
                {!isClientPdf && line.quotedLineTotal !== line.catalogLineTotal && (
                  <PdfText style={styles.subnote}>
                    List price {formatCurrency(line.catalogLineTotal)}
                  </PdfText>
                )}
              </View>
              <PdfText style={styles.colQty}>{line.quantity}</PdfText>
              {isClientPdf ? null : (
                <PdfText style={styles.colUnit}>{formatCurrency(line.unitPrice)}</PdfText>
              )}
              {isClientPdf ? null : (
                <PdfText style={[styles.colTotal, styles.product]}>
                  {formatCurrency(line.quotedLineTotal)}
                </PdfText>
              )}
            </View>
          ))}
          <View style={styles.bomFoot}>
            {isClientPdf ? null : (
              <View style={styles.bomFootRow}>
                <PdfText style={styles.label}>Hardware subtotal</PdfText>
                <PdfText style={styles.product}>{formatCurrency(costs.quotedHardwareSubtotal)}</PdfText>
              </View>
            )}
            {!isClientPdf && costs.isBudgetAdjusted && (
              <View style={styles.bomFootRow}>
                <PdfText style={styles.subnote}>Catalog SRP subtotal (reference)</PdfText>
                <PdfText style={styles.subnote}>{formatCurrency(costs.catalogHardwareSubtotal)}</PdfText>
              </View>
            )}
            {isClientPdf ? null : (
              <View style={styles.bomFootRow}>
                <PdfText style={styles.label}>Installation &amp; BOS</PdfText>
                <PdfText style={styles.value}>{formatCurrency(costs.installationSubtotal)}</PdfText>
              </View>
            )}
            <View style={styles.bomFootRow}>
              <PdfText style={styles.label}>Total installed cost</PdfText>
              <PdfText style={[styles.product, { fontSize: 11 }]}>
                {formatCurrency(costs.totalInstalled)}
              </PdfText>
            </View>
          </View>
        </View>

        <PdfText style={styles.footer}>{isClientPdf ? "Page 1 · solarweb.ph" : "Page 1 of 2"}</PdfText>
      </Page>

      {isClientPdf ? null : (
      <Page size="A4" style={styles.page}>
        <Image src={proposalLogoFilePath()} style={styles.logo} />
        <View style={styles.section}>
          <PdfText style={styles.sectionTitle}>Financial Snapshot</PdfText>
          <Row label="Total investment" value={formatCurrency(result.financial.totalCost)} bold />
          <Row label="Monthly savings" value={formatCurrency(result.savings.monthly)} />
          <Row label="Annual savings (Yr 1)" value={formatCurrency(result.savings.annual)} />
          <Row
            label="Electric bill (after solar)"
            value={formatCurrency(result.savings.billAfter)}
          />
          <Row label="Payback period" value={formatYears(result.financial.paybackYears)} />
          <Row
            label="25-year ROI"
            value={
              result.financial.roi25 != null
                ? `${(result.financial.roi25 * 100).toFixed(0)}%`
                : "—"
            }
          />
        </View>

        <View style={styles.section}>
          <PdfText style={styles.sectionTitle}>Mounting / Wiring / Protection</PdfText>
          <PdfText style={styles.note}>
            Itemized from this proposal&apos;s array and inverter. Selling prices; line totals are catalog SRP.
          </PdfText>
          {bosLinesByCategory(result).map((group) => (
            <View key={group.category}>
              <PdfText style={styles.groupTitle}>{group.label}</PdfText>
              {group.lines.map((line) => (
                <View key={line.id} style={styles.tableRow} wrap={false}>
                  <View style={styles.colItem}>
                    <PdfText style={styles.product}>{line.productName}</PdfText>
                    <PdfText style={styles.specs}>
                      {line.quantity} {line.uom}
                      {line.estimated ? " · estimated" : ""} · {line.origin}
                    </PdfText>
                    <PdfText style={styles.subnote}>{line.reason}</PdfText>
                  </View>
                  <PdfText style={[styles.colTotal, styles.product]}>
                    {formatCurrency(line.lineTotal)}
                  </PdfText>
                </View>
              ))}
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <PdfText style={styles.sectionTitle}>Cost Breakdown</PdfText>

          <PdfText style={styles.groupTitle}>Hardware</PdfText>
          {costs.hardwareLines.map((item) => (
            <Row
              key={item.label}
              label={item.label}
              value={formatProposalAmount(item.amount, formatCurrency)}
            />
          ))}
          <Row
            label="Hardware subtotal"
            value={formatCurrency(costs.quotedHardwareSubtotal)}
            bold
          />

          <PdfText style={styles.groupTitle}>Installation &amp; soft costs</PdfText>
          {displayInstallLines.map((item) => (
            <Row
              key={item.label}
              label={item.label}
              value={formatProposalAmount(item.amount, formatCurrency)}
            />
          ))}
          <Row
            label="Installation subtotal"
            value={formatCurrency(costs.installationSubtotal)}
            bold
          />

          <View style={{ marginTop: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: "#e5e5e5" }}>
            <Row label="Total installed cost" value={formatCurrency(costs.totalInstalled)} bold />
          </View>
        </View>

        <View style={styles.section}>
          <PdfText style={styles.sectionTitle}>Assumptions & Data Sources</PdfText>
          {assumptions.map((line) => (
            <PdfText key={line} style={styles.note}>
              · {line}
            </PdfText>
          ))}
        </View>

        <PdfText style={styles.disclaimer}>
          Planning estimate only — not a binding quote. Hardware line totals roll up to the hardware
          subtotal and cost breakdown above. Total investment includes installation, mounting, wiring,
          labor, and roof factors. A licensed solar engineer must perform site inspection and
          code-compliant design before installation.
        </PdfText>
        <PdfText style={styles.footer}>Page 2 of 2 · solarweb.ph</PdfText>
      </Page>
      )}
    </Document>
  );
}
