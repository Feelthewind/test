import { Router, Request, Response } from 'express';
import { OrderService } from '../service/order.service.js';
import { z } from 'zod';
import { ProductError } from '../domain/product.js';
import { CouponError } from '../domain/coupon.js';
import { DomainError } from '../domain/order.js';

const CreateOrderSchema = z.object({
  userId: z.string().min(1),
  couponCode: z.string().optional(),
  items: z.array(z.object({
    productId: z.string().min(1),
    quantity: z.number().int().positive(),
  })).min(1),
});

export function createOrderController(service: OrderService): Router {
  const router = Router();

  router.post('/orders', async (req: Request, res: Response) => {
    const parsed = CreateOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    try {
      const result = await service.createOrder(parsed.data);
      res.status(201).json(result);
    } catch (err) {
      handleError(res, err);
    }
  });

  router.get('/orders/:id', async (req: Request, res: Response) => {
    try {
      const order = await service.getOrder(req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }
      res.json(order);
    } catch (err) {
      handleError(res, err);
    }
  });

  router.post('/orders/:id/cancel', async (req: Request, res: Response) => {
    try {
      await service.cancelOrder(req.params.id);
      res.json({ message: 'Order cancelled' });
    } catch (err) {
      handleError(res, err);
    }
  });

  router.get('/orders', async (req: Request, res: Response) => {
    const userId = req.query.userId as string;
    if (!userId) {
      res.status(400).json({ error: 'userId query parameter is required' });
      return;
    }

    try {
      const orders = await service.getOrdersByUserId(userId);
      res.json(orders);
    } catch (err) {
      handleError(res, err);
    }
  });

  return router;
}

function handleError(res: Response, err: unknown) {
  if (err instanceof ProductError) {
    if (err.code === 'PRODUCT_NOT_FOUND') {
      res.status(404).json({ error: err.message });
      return;
    }
    if (err.code === 'OUT_OF_STOCK') {
      res.status(409).json({ error: err.message });
      return;
    }
  }

  if (err instanceof DomainError) {
    if (err.code === 'ORDER_NOT_FOUND') {
      res.status(404).json({ error: err.message });
      return;
    }
    res.status(400).json({ error: err.message });
    return;
  }

  if (err instanceof CouponError) {
    res.status(400).json({ error: err.message });
    return;
  }

  res.status(500).json({ error: 'Internal server error' });
}
