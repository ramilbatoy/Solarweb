-- Dual selling/supplier pricing, mounting kits, cables, and unique SKUs.
-- This repo typically applies schema via `prisma db push`. Keep this file as
-- a reproducible record of the catalog/pricing changes.

ALTER TABLE "Panel"
  ADD COLUMN IF NOT EXISTS "supplierPrice" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "sku" TEXT,
  ADD COLUMN IF NOT EXISTS "supplier" TEXT;

ALTER TABLE "Inverter"
  ADD COLUMN IF NOT EXISTS "supplierPrice" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "sku" TEXT,
  ADD COLUMN IF NOT EXISTS "supplier" TEXT;

ALTER TABLE "Battery"
  ADD COLUMN IF NOT EXISTS "supplierPrice" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "sku" TEXT,
  ADD COLUMN IF NOT EXISTS "supplier" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Panel_sku_key" ON "Panel"("sku");
CREATE UNIQUE INDEX IF NOT EXISTS "Inverter_sku_key" ON "Inverter"("sku");
CREATE UNIQUE INDEX IF NOT EXISTS "Battery_sku_key" ON "Battery"("sku");

CREATE TABLE IF NOT EXISTS "MountingKit" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "brand" TEXT,
  "description" TEXT NOT NULL,
  "uom" TEXT NOT NULL DEFAULT 'pcs',
  "kitType" TEXT,
  "sellingPrice" DECIMAL(12, 2) NOT NULL,
  "supplierPrice" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "supplier" TEXT,
  "priceDate" TEXT,
  "specs" JSONB NOT NULL DEFAULT '{}',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MountingKit_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "MountingKit_sku_key" ON "MountingKit"("sku");

CREATE TABLE IF NOT EXISTS "Cable" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "brand" TEXT,
  "description" TEXT NOT NULL,
  "uom" TEXT NOT NULL DEFAULT 'pcs',
  "cableType" TEXT,
  "sizeGauge" TEXT,
  "length" TEXT,
  "sellingPrice" DECIMAL(12, 2) NOT NULL,
  "supplierPrice" DECIMAL(12, 2) NOT NULL DEFAULT 0,
  "supplier" TEXT,
  "priceDate" TEXT,
  "specs" JSONB NOT NULL DEFAULT '{}',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Cable_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Cable_sku_key" ON "Cable"("sku");
