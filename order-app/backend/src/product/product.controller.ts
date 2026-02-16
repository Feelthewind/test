import { Router } from "express";
import { ProductService } from "./product.service.js";
import { wrap } from "../app.js";
import { CreateProductSchema, DecreaseStockSchema, toProductResponse } from "./product.dto.js";

export function createProductController(service: ProductService) {
  const router = Router();

  router.post("/products", wrap(async (req, res) => {
    const body = CreateProductSchema.parse(req.body);
    const product = await service.createProduct(body.name, body.price, body.stock);
    res.status(201).json(toProductResponse(product));
  }));

  router.get("/products/:id", wrap(async (req, res) => {
    const product = await service.getProduct(req.params.id);
    res.json(toProductResponse(product));
  }));

  router.post("/products/:id/decrease-stock", wrap(async (req, res) => {
    const body = DecreaseStockSchema.parse(req.body);
    const product = await service.decreaseStock(req.params.id, body.amount);
    res.json(toProductResponse(product));
  }));

  return router;
}
