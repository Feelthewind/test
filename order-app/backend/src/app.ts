import express, { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import { EntityManager } from "@mikro-orm/postgresql";
import { ZodError } from "zod";
import { AppError } from "./error.js";
import { ProductService } from "./product/product.service.js";
import { MikroProductRepository } from "./product/product.repo.mikro.js";
import { createProductController } from "./product/product.controller.js";

const HTTP_STATUS: Record<string, number> = {
  PRODUCT_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  COUPON_NOT_FOUND: 404,
  OUT_OF_STOCK: 409,
  COUPON_EXPIRED: 409,
  COUPON_USED: 409,
};

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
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

  const productService = new ProductService(new MikroProductRepository(em));
  app.use(createProductController(productService));

  app.use(errorHandler);

  return app;
}
