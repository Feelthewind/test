import { Router } from "express";
import { z } from "zod";
import { ProductService } from "./product.service.js";
import { wrap } from "../app.js";

const createProductSchema = z.object({
  name: z.string(),
  price: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
});

const decreaseStockSchema = z.object({
  amount: z.number().int().nonnegative(),
});

export function createProductController(service: ProductService) {
  const router = Router();

  router.post("/products", wrap(async (req, res) => {
    const body = createProductSchema.parse(req.body);
    const product = await service.createProduct(body.name, body.price, body.stock);
    res.status(201).json(product);
  }));

  router.get("/products/:id", wrap(async (req, res) => {
    const product = await service.getProduct(req.params.id);
    res.json(product);
  }));

  router.post("/products/:id/decrease-stock", wrap(async (req, res) => {
    const body = decreaseStockSchema.parse(req.body);
    const product = await service.decreaseStock(req.params.id, body.amount);
    res.json(product);
  }));

  return router;
}
