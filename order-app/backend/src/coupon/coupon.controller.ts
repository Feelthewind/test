import { Router } from "express";
import { z } from "zod";
import { CouponService } from "./coupon.service.js";
import { wrap } from "../app.js";

const createCouponSchema = z.object({
  code: z.string(),
  userId: z.string(),
  percent: z.number().int().min(1).max(100),
  expiresAt: z.coerce.date(),
});

export function createCouponController(service: CouponService) {
  const router = Router();

  router.post("/coupons", wrap(async (req, res) => {
    const body = createCouponSchema.parse(req.body);
    const coupon = await service.createCoupon(body.code, body.userId, body.percent, body.expiresAt);
    res.status(201).json(coupon);
  }));

  router.get("/coupons", wrap(async (req, res) => {
    const code = z.string().parse(req.query.code);
    const userId = z.string().parse(req.query.userId);
    const coupon = await service.getCoupon(code, userId);
    res.json(coupon);
  }));

  return router;
}
