import express, { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import { EntityManager } from "@mikro-orm/postgresql";
import { ZodError } from "zod";
import { AppError } from "./error.js";
import { ProductService } from "./product/product.service.js";
import { MikroProductRepository } from "./product/product.repo.mikro.js";
import { createProductController } from "./product/product.controller.js";
import { CouponService } from "./coupon/coupon.service.js";
import { MikroCouponRepository } from "./coupon/coupon.repo.mikro.js";
import { createCouponController } from "./coupon/coupon.controller.js";
import { OrderService } from "./order/order.service.js";
import { MikroOrderRepository } from "./order/order.repo.mikro.js";
import { createOrderController } from "./order/order.controller.js";
import { MikroTransactionManager } from "./transaction.mikro.js";

const HTTP_STATUS: Record<string, number> = {
  PRODUCT_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  COUPON_NOT_FOUND: 404,
  OUT_OF_STOCK: 409,
  COUPON_EXPIRED: 409,
  COUPON_USED: 409,
  EMPTY_ORDER: 400,
  INVALID_QUANTITY: 400,
  INVALID_AMOUNT: 400,
  INVALID_DISCOUNT: 400,
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({ code: "VALIDATION_ERROR", message: err.errors[0].message });
    return;
  }

  if (err instanceof AppError) {
    const status = HTTP_STATUS[err.code] ?? 400;
    res.status(status).json({ code: err.code, message: err.message });
    return;
  }

  console.error(err);
  res.status(500).json({ code: "INTERNAL_ERROR", message: "Internal server error" });
};

export function wrap(fn: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

export function createApp(em: EntityManager) {
  const app = express();
  app.use(express.json());

  const productRepo = new MikroProductRepository(em);
  const couponRepo = new MikroCouponRepository(em);
  const orderRepo = new MikroOrderRepository(em);
  const txManager = new MikroTransactionManager(em);

  const productService = new ProductService(productRepo);

  app.use(createProductController(productService));
  app.use(createCouponController(new CouponService(couponRepo)));
  app.use(createOrderController(new OrderService(orderRepo, productService, couponRepo, txManager)));

  app.use(errorHandler);

  return app;
}
