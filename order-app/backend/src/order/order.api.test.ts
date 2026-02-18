import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import { MikroORM } from "@mikro-orm/postgresql";
import { Product } from "../product/product.js";
import { ProductSchema } from "../product/product.entity.js";
import { MikroProductRepository } from "../product/product.repo.mikro.js";
import { ProductService } from "../product/product.service.js";
import { Coupon } from "../coupon/coupon.js";
import { CouponSchema } from "../coupon/coupon.entity.js";
import { CouponService } from "../coupon/coupon.service.js";
import { MikroCouponRepository } from "../coupon/coupon.repo.mikro.js";
import { OrderSchema } from "./order.entity.js";
import { MikroOrderRepository } from "./order.repo.mikro.js";
import { OrderService } from "./order.service.js";
import { createOrderController } from "./order.controller.js";
import { createTestORM } from "../test/create-test-orm.js";
import { errorHandler } from "../app.js";
import { MikroTransactionManager } from "../transaction.mikro.js";
import {
  productA,
  productB,
  couponSave20,
  errorProductNotFound,
  errorOutOfStock,
  errorCouponNotFound,
  errorCouponUsed,
  errorCouponExpired,
  errorOrderNotFound,
} from "#shared/fixtures/index.js";

describe("Order API", () => {
  let orm: MikroORM;
  let app: express.Express;
  let productRepo: MikroProductRepository;
  let couponRepo: MikroCouponRepository;

  async function seedProduct(id: string, name: string, price: number, stock: number): Promise<Product> {
    const product = new Product(id, name, price, stock);
    await productRepo.create(product);
    orm.em.clear();
    return product;
  }

  async function seedCoupon(id: string, code: string, userId: string, percent: number, expiresAt: Date, used = false): Promise<Coupon> {
    const coupon = new Coupon(id, code, userId, percent, expiresAt, used);
    await couponRepo.create(coupon);
    orm.em.clear();
    return coupon;
  }

  beforeAll(async () => {
    orm = await createTestORM([ProductSchema, CouponSchema, OrderSchema]);
    productRepo = new MikroProductRepository(orm.em);
    couponRepo = new MikroCouponRepository(orm.em);
    const productService = new ProductService(productRepo);
    const couponService = new CouponService(couponRepo);
    const orderService = new OrderService(
      new MikroOrderRepository(orm.em),
      productService,
      productService,
      couponService,
      new MikroTransactionManager(orm.em),
    );
    app = express();
    app.use(express.json());
    app.use(createOrderController(orderService));
    app.use(errorHandler);
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(OrderSchema, {});
    await orm.em.nativeDelete(CouponSchema, {});
    await orm.em.nativeDelete(ProductSchema, {});
    orm.em.clear();
  });

  afterAll(async () => {
    await orm.close(true);
  });

  describe("POST /orders", () => {
    it("201: 주문을 생성한다", async () => {
      await seedProduct(productA.id, productA.name, productA.price, 10);
      await seedProduct(productB.id, productB.name, productB.price, 5);

      const res = await request(app)
        .post("/orders")
        .send({
          userId: "user-1",
          items: [
            { productId: productA.id, quantity: 2 },
            { productId: productB.id, quantity: 1 },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        userId: "user-1",
        items: [
          { productId: productA.id, name: productA.name, price: productA.price, quantity: 2 },
          { productId: productB.id, name: productB.name, price: productB.price, quantity: 1 },
        ],
        totalAmount: 25000,
        finalAmount: 25000,
        status: "PENDING",
      });
    });

    it("400: 잘못된 요청이면 에러를 반환한다", async () => {
      const res = await request(app)
        .post("/orders")
        .send({ userId: "user-1", items: [] });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });

    it("404: 존재하지 않는 상품이면 에러를 반환한다", async () => {
      const res = await request(app)
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: "nonexistent", quantity: 1 }],
        });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe(errorProductNotFound.code);
    });

    it("409: 재고가 부족하면 에러를 반환한다", async () => {
      await seedProduct(productA.id, productA.name, productA.price, 2);

      const res = await request(app)
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: productA.id, quantity: 5 }],
        });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe(errorOutOfStock.code);
    });
  });

  describe("POST /orders (쿠폰 적용)", () => {
    it("201: 쿠폰을 적용하여 할인된 가격으로 주문을 생성한다", async () => {
      await seedProduct(productA.id, productA.name, productA.price, 10);
      await seedCoupon(couponSave20.id, couponSave20.code, couponSave20.userId, couponSave20.percent, new Date(couponSave20.expiresAt));

      const res = await request(app)
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: productA.id, quantity: 2 }],
          couponCode: couponSave20.code,
        });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        totalAmount: 20000,
        discount: couponSave20.percent,
        finalAmount: 16000,
      });
    });

    it("404: 존재하지 않는 쿠폰이면 에러를 반환한다", async () => {
      await seedProduct(productA.id, productA.name, productA.price, 10);

      const res = await request(app)
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: productA.id, quantity: 1 }],
          couponCode: "NONEXISTENT",
        });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe(errorCouponNotFound.code);
    });

    it("409: 이미 사용된 쿠폰이면 에러를 반환한다", async () => {
      await seedProduct(productA.id, productA.name, productA.price, 10);
      await seedCoupon("c-1", "ONCE", "user-1", 10, new Date("2099-01-01"));

      await request(app)
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: productA.id, quantity: 1 }],
          couponCode: "ONCE",
        });

      const res = await request(app)
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: productA.id, quantity: 1 }],
          couponCode: "ONCE",
        });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe(errorCouponUsed.code);
    });

    it("409: 만료된 쿠폰이면 에러를 반환한다", async () => {
      await seedProduct(productA.id, productA.name, productA.price, 10);
      await seedCoupon("c-1", "EXPIRED", "user-1", 10, new Date("2000-01-01"));

      const res = await request(app)
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: productA.id, quantity: 1 }],
          couponCode: "EXPIRED",
        });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe(errorCouponExpired.code);
    });
  });

  describe("GET /orders/:id", () => {
    it("200: 주문을 조회한다", async () => {
      await seedProduct(productA.id, productA.name, productA.price, 10);

      const created = await request(app)
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: productA.id, quantity: 1 }],
        });

      const res = await request(app).get(`/orders/${created.body.id}`);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: created.body.id,
        userId: "user-1",
        totalAmount: productA.price,
      });
    });

    it("404: 존재하지 않는 주문이면 에러를 반환한다", async () => {
      const res = await request(app).get("/orders/nonexistent");

      expect(res.status).toBe(404);
      expect(res.body.code).toBe(errorOrderNotFound.code);
    });
  });

  describe("GET /orders", () => {
    it("200: 사용자의 주문 목록을 조회한다", async () => {
      await seedProduct(productA.id, productA.name, productA.price, 10);

      await request(app)
        .post("/orders")
        .send({ userId: "user-1", items: [{ productId: productA.id, quantity: 1 }] });
      await request(app)
        .post("/orders")
        .send({ userId: "user-1", items: [{ productId: productA.id, quantity: 1 }] });

      const res = await request(app)
        .get("/orders")
        .query({ userId: "user-1" });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
    });

    it("200: 주문이 없으면 빈 배열을 반환한다", async () => {
      const res = await request(app)
        .get("/orders")
        .query({ userId: "user-1" });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(0);
    });
  });

  describe("POST /orders/:id/cancel", () => {
    it("204: 주문을 취소한다", async () => {
      await seedProduct(productA.id, productA.name, productA.price, 10);

      const created = await request(app)
        .post("/orders")
        .send({ userId: "user-1", items: [{ productId: productA.id, quantity: 1 }] });

      const res = await request(app)
        .post(`/orders/${created.body.id}/cancel`);

      expect(res.status).toBe(204);

      const fetched = await request(app).get(`/orders/${created.body.id}`);
      expect(fetched.body.status).toBe("CANCELLED");
    });

    it("404: 존재하지 않는 주문이면 에러를 반환한다", async () => {
      const res = await request(app)
        .post("/orders/nonexistent/cancel");

      expect(res.status).toBe(404);
      expect(res.body.code).toBe(errorOrderNotFound.code);
    });
  });
});
