import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import "reflect-metadata";
import request from "supertest";
import { MikroORM, EntityManager } from "@mikro-orm/core";
import { INestApplication } from "@nestjs/common";
import { createTestApp } from "../../test/create-test-app.js";
import { ProductSchema } from "../../product/infrastructure/product.entity.js";
import { CouponSchema } from "../../coupon/infrastructure/coupon.entity.js";
import { OrderSchema } from "../infrastructure/order.entity.js";
import { Product } from "../../product/domain/product.js";
import { Coupon } from "../../coupon/domain/coupon.js";

describe("Order API", () => {
  let app: INestApplication;
  let orm: MikroORM;
  let em: EntityManager;

  async function seedProduct(id: string, name: string, price: number, stock: number) {
    const product = em.create(ProductSchema, new Product(id, name, price, stock));
    await em.persistAndFlush(product);
    em.clear();
  }

  async function seedCoupon(id: string, code: string, userId: string, percent: number, expiresAt: Date) {
    const coupon = em.create(CouponSchema, new Coupon(id, code, userId, percent, expiresAt, false));
    await em.persistAndFlush(coupon);
    em.clear();
  }

  beforeAll(async () => {
    const result = await createTestApp();
    app = result.app;
    orm = result.orm;
    em = orm.em;
  });

  beforeEach(async () => {
    await em.nativeDelete(OrderSchema, {});
    await em.nativeDelete(CouponSchema, {});
    await em.nativeDelete(ProductSchema, {});
    em.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();

  describe("POST /orders", () => {
    it("201: 주문을 생성한다", async () => {
      await seedProduct("p-1", "상품A", 10000, 10);
      await seedProduct("p-2", "상품B", 5000, 5);

      const res = await request(server())
        .post("/orders")
        .send({
          userId: "user-1",
          items: [
            { productId: "p-1", quantity: 2 },
            { productId: "p-2", quantity: 1 },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        userId: "user-1",
        items: [
          { productId: "p-1", name: "상품A", price: 10000, quantity: 2 },
          { productId: "p-2", name: "상품B", price: 5000, quantity: 1 },
        ],
        totalAmount: 25000,
        finalAmount: 25000,
        status: "CONFIRMED",
      });
    });

    it("400: 잘못된 요청이면 에러를 반환한다", async () => {
      const res = await request(server())
        .post("/orders")
        .send({ userId: "user-1", items: [] });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });

    it("404: 존재하지 않는 상품이면 에러를 반환한다", async () => {
      const res = await request(server())
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: "nonexistent", quantity: 1 }],
        });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("PRODUCT_NOT_FOUND");
    });

    it("409: 재고가 부족하면 에러를 반환한다", async () => {
      await seedProduct("p-1", "상품A", 10000, 2);

      const res = await request(server())
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: "p-1", quantity: 5 }],
        });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe("OUT_OF_STOCK");
    });
  });

  describe("POST /orders (쿠폰 적용)", () => {
    it("201: 쿠폰을 적용하여 할인된 가격으로 주문을 생성한다", async () => {
      await seedProduct("p-1", "상품A", 10000, 10);
      await seedCoupon("c-1", "SAVE20", "user-1", 20, new Date("2099-01-01"));

      const res = await request(server())
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: "p-1", quantity: 2 }],
          couponCode: "SAVE20",
        });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        totalAmount: 20000,
        discount: 20,
        finalAmount: 16000,
        status: "CONFIRMED",
      });
    });

    it("404: 존재하지 않는 쿠폰이면 에러를 반환한다", async () => {
      await seedProduct("p-1", "상품A", 10000, 10);

      const res = await request(server())
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: "p-1", quantity: 1 }],
          couponCode: "NONEXISTENT",
        });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("COUPON_NOT_FOUND");
    });

    it("409: 이미 사용된 쿠폰이면 에러를 반환한다", async () => {
      await seedProduct("p-1", "상품A", 10000, 10);
      await seedCoupon("c-1", "ONCE", "user-1", 10, new Date("2099-01-01"));

      await request(server())
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: "p-1", quantity: 1 }],
          couponCode: "ONCE",
        });

      const res = await request(server())
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: "p-1", quantity: 1 }],
          couponCode: "ONCE",
        });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe("COUPON_USED");
    });

    it("409: 만료된 쿠폰이면 에러를 반환한다", async () => {
      await seedProduct("p-1", "상품A", 10000, 10);
      await seedCoupon("c-1", "EXPIRED", "user-1", 10, new Date("2000-01-01"));

      const res = await request(server())
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: "p-1", quantity: 1 }],
          couponCode: "EXPIRED",
        });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe("COUPON_EXPIRED");
    });
  });

  describe("GET /orders/:id", () => {
    it("200: 주문을 조회한다", async () => {
      await seedProduct("p-1", "상품A", 10000, 10);

      const created = await request(server())
        .post("/orders")
        .send({
          userId: "user-1",
          items: [{ productId: "p-1", quantity: 1 }],
        });

      const res = await request(server()).get(`/orders/${created.body.id}`);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: created.body.id,
        userId: "user-1",
        totalAmount: 10000,
      });
    });

    it("404: 존재하지 않는 주문이면 에러를 반환한다", async () => {
      const res = await request(server()).get("/orders/nonexistent");

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("ORDER_NOT_FOUND");
    });
  });

  describe("GET /orders", () => {
    it("200: 사용자의 주문 목록을 조회한다", async () => {
      await seedProduct("p-1", "상품A", 10000, 10);

      await request(server())
        .post("/orders")
        .send({ userId: "user-1", items: [{ productId: "p-1", quantity: 1 }] });
      await request(server())
        .post("/orders")
        .send({ userId: "user-1", items: [{ productId: "p-1", quantity: 1 }] });

      const res = await request(server())
        .get("/orders")
        .query({ userId: "user-1" });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(2);
    });

    it("200: 주문이 없으면 빈 배열을 반환한다", async () => {
      const res = await request(server())
        .get("/orders")
        .query({ userId: "user-1" });

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(0);
    });
  });

  describe("POST /orders/:id/cancel", () => {
    it("204: 주문을 취소한다", async () => {
      await seedProduct("p-1", "상품A", 10000, 10);

      const created = await request(server())
        .post("/orders")
        .send({ userId: "user-1", items: [{ productId: "p-1", quantity: 1 }] });

      const res = await request(server())
        .post(`/orders/${created.body.id}/cancel`);

      expect(res.status).toBe(204);

      const fetched = await request(server()).get(`/orders/${created.body.id}`);
      expect(fetched.body.status).toBe("CANCELLED");
    });

    it("404: 존재하지 않는 주문이면 에러를 반환한다", async () => {
      const res = await request(server())
        .post("/orders/nonexistent/cancel");

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("ORDER_NOT_FOUND");
    });
  });
});
