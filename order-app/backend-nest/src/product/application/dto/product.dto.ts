import { z } from "zod";
import type { Product } from "../../domain/product.js";

export const CreateProductSchema = z.object({
  name: z.string(),
  price: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
});

export const DecreaseStockSchema = z.object({
  amount: z.number().int().nonnegative(),
});

export const ProductResponse = z.object({
  id: z.string().uuid(),
  name: z.string(),
  price: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
});

export function toProductResponse(p: Product): z.infer<typeof ProductResponse> {
  return { id: p.id, name: p.name, price: p.price, stock: p.stock };
}
