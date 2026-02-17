import { z } from "zod";
import type { Coupon } from "../../domain/coupon.js";

export const CreateCouponSchema = z.object({
  code: z.string(),
  userId: z.string(),
  percent: z.number().int().min(1).max(100),
  expiresAt: z.coerce.date(),
});

export const CouponResponse = z.object({
  id: z.string().uuid(),
  code: z.string(),
  userId: z.string(),
  percent: z.number().int().min(1).max(100),
  expiresAt: z.coerce.date(),
  used: z.boolean(),
});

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
