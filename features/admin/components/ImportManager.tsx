"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { GlassCard } from "@/components/ui/glass-card";
import { Upload, Download, FileSpreadsheet, Loader2, Database } from "lucide-react";

interface ImportManagerProps {
  onImported: () => void;
}

export function ImportManager({ onImported }: ImportManagerProps) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const upload = async () => {
    if (!file) return;
    setUploading(true);
    setMessage("");
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/v1/admin/import", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Upload failed");
        return;
      }
      setMessage(data.message ?? `Created ${data.created}, updated ${data.updated}`);
      setFile(null);
      onImported();
    } catch {
      setError("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const seedPriceList = async () => {
    setSeeding(true);
    setMessage("");
    setError("");
    try {
      const res = await fetch("/api/v1/admin/import/price-list", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Seed failed");
        return;
      }
      setMessage(data.message ?? "Price list imported from db/1.pdf extract");
      onImported();
    } catch {
      setError("Seed failed");
    } finally {
      setSeeding(false);
    }
  };

  const downloadSample = (format: "csv" | "xlsx") => {
    window.open(`/api/v1/admin/import/sample?format=${format}`, "_blank");
  };

  return (
    <GlassCard className="p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Upload className="h-5 w-5 text-solar" /> Import Products
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Upload a price list (PDF, Excel, or CSV). The <code className="text-xs">updated.xlsx</code>{" "}
          workbook imports panels, inverters, batteries, mounting kits, and cables with separate{" "}
          <strong>Selling Price</strong> and <strong>Supplier Price</strong> columns. Matching rows
          are updated instead of duplicated. CSV/PDF imports still use SRP as selling price.
        </p>
      </div>

      <div className="rounded-lg border bg-background/50 p-4 space-y-3">
        <p className="text-sm font-medium">Download sample format</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => downloadSample("csv")}>
            <Download className="h-4 w-4" /> Sample CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => downloadSample("xlsx")}>
            <FileSpreadsheet className="h-4 w-4" /> Sample Excel
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Columns: type, brand, model, srp, wattage, efficiency, power_kw, voltage, capacity_kwh,
          chemistry, inverter_type
        </p>
      </div>

      <div className="space-y-3">
        <Label htmlFor="import-file">Upload file (.csv, .xlsx, .pdf)</Label>
        <InputFile
          id="import-file"
          accept=".csv,.xlsx,.xls,.pdf"
          onChange={(f) => setFile(f)}
        />
        {file && (
          <p className="text-xs text-muted-foreground">
            Selected: {file.name} ({(file.size / 1024).toFixed(1)} KB)
          </p>
        )}
        <Button variant="solar" onClick={upload} disabled={!file || uploading}>
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Importing…
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" /> Upload &amp; import
            </>
          )}
        </Button>
      </div>

      <div className="border-t pt-4 space-y-2">
        <p className="text-sm font-medium">Quick import from db/1.pdf extract</p>
        <p className="text-xs text-muted-foreground">
          Loads curated panels, inverters, and batteries with SRP prices from your db/1.pdf price
          list extract.
        </p>
        <Button variant="outline" onClick={seedPriceList} disabled={seeding}>
          {seeding ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Seeding…
            </>
          ) : (
            <>
              <Database className="h-4 w-4" /> Import db/1.pdf catalog
            </>
          )}
        </Button>
      </div>

      {message && <p className="text-sm text-solar">{message}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </GlassCard>
  );
}

function InputFile({
  id,
  accept,
  onChange,
}: {
  id: string;
  accept: string;
  onChange: (file: File | null) => void;
}) {
  return (
    <input
      id={id}
      type="file"
      accept={accept}
      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm file:border-0 file:bg-transparent file:text-sm file:font-medium"
      onChange={(e) => onChange(e.target.files?.[0] ?? null)}
    />
  );
}
