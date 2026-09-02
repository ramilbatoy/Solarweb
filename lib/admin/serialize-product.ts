export function sellingFromBody(body: {
  sellingPrice?: number;
  pricePhp?: number;
}): number | undefined {
  return body.sellingPrice ?? body.pricePhp;
}

export function serializeCatalogItem<T extends { pricePhp: unknown; supplierPrice?: unknown }>(
  row: T
) {
  const sellingPrice = Number(row.pricePhp);
  const supplierPrice = Number(row.supplierPrice ?? 0);
  return {
    ...row,
    pricePhp: sellingPrice,
    sellingPrice,
    supplierPrice,
  };
}

export function serializeAccessory<T extends { sellingPrice: unknown; supplierPrice?: unknown }>(
  row: T
) {
  return {
    ...row,
    sellingPrice: Number(row.sellingPrice),
    supplierPrice: Number(row.supplierPrice ?? 0),
  };
}
