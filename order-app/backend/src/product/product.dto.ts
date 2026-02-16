import { z } from "../schema.js";
import type { Product } from "./product.js";

// --- Request ---

export const CreateProductSchema = z.object({
  name: z.string(),
  price: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
}).openapi("CreateProductRequest");

export const DecreaseStockSchema = z.object({
  amount: z.number().int().nonnegative(),
}).openapi("DecreaseStockRequest");

// --- Response ---

export const ProductResponse = z.object({
  id: z.string().uuid(),
  name: z.string(),
  price: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
}).openapi("Product");

export function toProductResponse(p: Product): z.infer<typeof ProductResponse> {
  return { id: p.id, name: p.name, price: p.price, stock: p.stock };
}
