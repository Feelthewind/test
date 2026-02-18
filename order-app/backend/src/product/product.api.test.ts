import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import { MikroORM } from "@mikro-orm/postgresql";
import { ProductSchema } from "./product.entity.js";
import { ProductService } from "./product.service.js";
import { MikroProductRepository } from "./product.repo.mikro.js";
import { createProductController } from "./product.controller.js";
import { createTestORM } from "../test/create-test-orm.js";
import { errorHandler } from "../app.js";

const PRODUCT = { name: "상품A", price: 10000, stock: 5 } as const;
const ERROR_CODES = {
  PRODUCT_NOT_FOUND: "PRODUCT_NOT_FOUND",
  OUT_OF_STOCK: "OUT_OF_STOCK",
} as const;

describe("Product API", () => {
  let orm: MikroORM;
  let app: express.Express;

  beforeAll(async () => {
    orm = await createTestORM([ProductSchema]);
    app = express();
    app.use(express.json());
    app.use(createProductController(new ProductService(new MikroProductRepository(orm.em))));
    app.use(errorHandler);
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(ProductSchema, {});
    orm.em.clear();
  });

  afterAll(async () => {
    await orm.close(true);
  });

  describe("POST /products", () => {
    it("201: 상품을 생성한다", async () => {
      const res = await request(app)
        .post("/products")
        .send({ name: PRODUCT.name, price: PRODUCT.price, stock: PRODUCT.stock });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        name: PRODUCT.name,
        price: PRODUCT.price,
        stock: PRODUCT.stock,
      });
      expect(res.body.id).toBeDefined();
    });

    it("400: 잘못된 요청이면 에러를 반환한다", async () => {
      const res = await request(app)
        .post("/products")
        .send({ price: 10000 });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("GET /products/:id", () => {
    it("200: 상품을 조회한다", async () => {
      const created = await request(app)
        .post("/products")
        .send({ name: PRODUCT.name, price: PRODUCT.price, stock: PRODUCT.stock });

      const res = await request(app).get(`/products/${created.body.id}`);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: created.body.id,
        name: PRODUCT.name,
        price: PRODUCT.price,
        stock: PRODUCT.stock,
      });
    });

    it("404: 존재하지 않는 상품이면 에러를 반환한다", async () => {
      const res = await request(app).get("/products/nonexistent");

      expect(res.status).toBe(404);
      expect(res.body.code).toBe(ERROR_CODES.PRODUCT_NOT_FOUND);
    });
  });

  describe("POST /products/:id/decrease-stock", () => {
    it("200: 재고를 차감하고 변경된 상품을 반환한다", async () => {
      const created = await request(app)
        .post("/products")
        .send({ name: PRODUCT.name, price: PRODUCT.price, stock: 10 });

      const res = await request(app)
        .post(`/products/${created.body.id}/decrease-stock`)
        .send({ amount: 3 });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: created.body.id,
        name: PRODUCT.name,
        stock: 7,
      });
    });

    it("400: 잘못된 요청이면 에러를 반환한다", async () => {
      const created = await request(app)
        .post("/products")
        .send({ name: PRODUCT.name, price: PRODUCT.price, stock: 10 });

      const res = await request(app)
        .post(`/products/${created.body.id}/decrease-stock`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });

    it("404: 존재하지 않는 상품이면 에러를 반환한다", async () => {
      const res = await request(app)
        .post("/products/nonexistent/decrease-stock")
        .send({ amount: 3 });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe(ERROR_CODES.PRODUCT_NOT_FOUND);
    });

    it("409: 재고가 부족하면 에러를 반환한다", async () => {
      const created = await request(app)
        .post("/products")
        .send({ name: PRODUCT.name, price: PRODUCT.price, stock: 2 });

      const res = await request(app)
        .post(`/products/${created.body.id}/decrease-stock`)
        .send({ amount: 5 });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe(ERROR_CODES.OUT_OF_STOCK);
    });
  });
});
