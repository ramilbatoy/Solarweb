import { z } from "zod";
import { sellingFromBody } from "@/lib/admin/serialize-product";

export const priceFields = {
  pricePhp: z.number().positive().optional(),
  sellingPrice: z.number().positive().optional(),
  supplierPrice: z.number().min(0).optional(),
};

export function pricedCreate(body: {
  sellingPrice?: number;
  pricePhp?: number;
  supplierPrice?: number;
}) {
  const selling = sellingFromBody(body);
  if (selling == null) throw new Error("Selling price is required");
  return { pricePhp: selling, supplierPrice: body.supplierPrice ?? 0 };
}

export function pricedUpdate(body: {
  sellingPrice?: number;
  pricePhp?: number;
  supplierPrice?: number;
}) {
  const selling = sellingFromBody(body);
  return {
    ...(selling != null ? { pricePhp: selling } : {}),
    ...(body.supplierPrice != null ? { supplierPrice: body.supplierPrice } : {}),
  };
}
