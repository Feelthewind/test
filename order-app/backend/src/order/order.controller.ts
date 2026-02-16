import { Router } from "express";
import { z } from "zod";
import { OrderService } from "./order.service.js";
import { wrap } from "../app.js";
import { PlaceOrderSchema, toOrderResponse } from "./order.dto.js";

export function createOrderController(service: OrderService) {
  const router = Router();

  router.post("/orders", wrap(async (req, res) => {
    const body = PlaceOrderSchema.parse(req.body);
    const order = await service.placeOrder(body.userId, body.items, body.couponCode);
    res.status(201).json(toOrderResponse(order));
  }));

  router.get("/orders/:id", wrap(async (req, res) => {
    const order = await service.getOrder(req.params.id);
    res.json(toOrderResponse(order));
  }));

  router.get("/orders", wrap(async (req, res) => {
    const userId = z.string().parse(req.query.userId);
    const orders = await service.getOrdersByUser(userId);
    res.json(orders.map(toOrderResponse));
  }));

  router.post("/orders/:id/cancel", wrap(async (req, res) => {
    await service.cancelOrder(req.params.id);
    res.status(204).end();
  }));

  return router;
}
