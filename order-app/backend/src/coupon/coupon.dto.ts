import { z } from "../schema.js";
import type { Coupon } from "./coupon.js";

// --- Request ---

export const CreateCouponSchema = z.object({
  code: z.string(),
  userId: z.string(),
  percent: z.number().int().min(1).max(100),
  expiresAt: z.coerce.date(),
}).openapi("CreateCouponRequest");

// --- Response ---

export const CouponResponse = z.object({
  id: z.string().uuid(),
  code: z.string(),
  userId: z.string(),
  percent: z.number().int().min(1).max(100),
  expiresAt: z.coerce.date(),
  used: z.boolean(),
}).openapi("Coupon");

export function toCouponResponse(c: Coupon): z.infer<typeof CouponResponse> {
  return {
    id: c.id,
    code: c.code,
    userId: c.userId,
    percent: c.percent,
    expiresAt: c.expiresAt,
    used: c.used,
  };
}
