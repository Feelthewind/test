import { Router } from "express";
import { z } from "zod";
import { OrderService } from "./order.service.js";
import { wrap } from "../app.js";

const orderItemSchema = z.object({
  productId: z.string(),
  name: z.string(),
  price: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
});

const placeOrderSchema = z.object({
  userId: z.string(),
  items: z.array(orderItemSchema).min(1),
});

const placeOrderWithCouponSchema = z.object({
  userId: z.string(),
  items: z.array(orderItemSchema).min(1),
  couponCode: z.string(),
});

export function createOrderController(service: OrderService) {
  const router = Router();

  router.post("/orders", wrap(async (req, res) => {
    const body = placeOrderSchema.parse(req.body);
    const order = await service.placeOrder(body.userId, body.items);
    res.status(201).json(order);
  }));

  router.post("/orders/coupon", wrap(async (req, res) => {
    const body = placeOrderWithCouponSchema.parse(req.body);
    const order = await service.placeOrderWithCoupon(body.userId, body.items, body.couponCode);
    res.status(201).json(order);
  }));

  router.get("/orders/:id", wrap(async (req, res) => {
    const order = await service.getOrder(req.params.id);
    res.json(order);
  }));

  router.get("/orders", wrap(async (req, res) => {
    const userId = z.string().parse(req.query.userId);
    const orders = await service.getOrdersByUser(userId);
    res.json(orders);
  }));

  router.post("/orders/:id/cancel", wrap(async (req, res) => {
    await service.cancelOrder(req.params.id);
    res.status(204).end();
  }));

  return router;
}
