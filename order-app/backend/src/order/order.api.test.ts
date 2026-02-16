import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { MikroORM } from "@mikro-orm/postgresql";
import { ProductSchema } from "../product/product.entity.js";
import { CouponSchema } from "../coupon/coupon.entity.js";
import { OrderSchema } from "./order.entity.js";
import { createTestORM } from "../test/create-test-orm.js";
import { createApp } from "../app.js";

describe("Order API", () => {
  let orm: MikroORM;
  let app: ReturnType<typeof createApp>;

  const items = [
    { productId: "p-1", name: "상품A", price: 10000, quantity: 2 },
    { productId: "p-2", name: "상품B", price: 5000, quantity: 1 },
  ];

  beforeAll(async () => {
    orm = await createTestORM([ProductSchema, CouponSchema, OrderSchema]);
    app = createApp(orm.em);
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(OrderSchema, {});
    await orm.em.nativeDelete(CouponSchema, {});
    orm.em.clear();
  });

  afterAll(async () => {
    await orm.close(true);
  });

  describe("POST /orders", () => {
    it("201: 주문을 생성한다", async () => {
      const res = await request(app)
        .post("/orders")
        .send({ userId: "user-1", items });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        userId: "user-1",
        items,
        totalAmount: 25000,
        discount: 0,
        finalAmount: 25000,
        status: "PENDING",
      });
      expect(res.body.id).toBeDefined();
    });

    it("400: 잘못된 요청이면 에러를 반환한다", async () => {
      const res = await request(app)
        .post("/orders")
        .send({ userId: "user-1", items: [] });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("POST /orders/coupon", () => {
    it("201: 쿠폰을 적용하여 주문을 생성한다", async () => {
      await request(app)
        .post("/coupons")
        .send({
          code: "SAVE20",
          userId: "user-1",
          percent: 20,
          expiresAt: "2099-12-31T00:00:00.000Z",
        });

      const res = await request(app)
        .post("/orders/coupon")
        .send({ userId: "user-1", items, couponCode: "SAVE20" });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        userId: "user-1",
        totalAmount: 25000,
        discount: 20,
        finalAmount: 20000,
        status: "PENDING",
      });
    });

    it("404: 존재하지 않는 쿠폰이면 에러를 반환한다", async () => {
      const res = await request(app)
        .post("/orders/coupon")
        .send({ userId: "user-1", items, couponCode: "NONEXISTENT" });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("COUPON_NOT_FOUND");
    });

    it("409: 이미 사용된 쿠폰이면 에러를 반환한다", async () => {
      await request(app)
        .post("/coupons")
        .send({
          code: "ONCE",
          userId: "user-1",
          percent: 10,
          expiresAt: "2099-12-31T00:00:00.000Z",
        });

      await request(app)
        .post("/orders/coupon")
        .send({ userId: "user-1", items, couponCode: "ONCE" });

      const res = await request(app)
        .post("/orders/coupon")
        .send({ userId: "user-1", items, couponCode: "ONCE" });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe("COUPON_USED");
    });

    it("409: 만료된 쿠폰이면 에러를 반환한다", async () => {
      await request(app)
        .post("/coupons")
        .send({
          code: "EXPIRED",
          userId: "user-1",
          percent: 10,
          expiresAt: "2000-01-01T00:00:00.000Z",
        });

      const res = await request(app)
        .post("/orders/coupon")
        .send({ userId: "user-1", items, couponCode: "EXPIRED" });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe("COUPON_EXPIRED");
    });
  });

  describe("GET /orders/:id", () => {
    it("200: 주문을 조회한다", async () => {
      const created = await request(app)
        .post("/orders")
        .send({ userId: "user-1", items });

      const res = await request(app).get(`/orders/${created.body.id}`);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: created.body.id,
        userId: "user-1",
        totalAmount: 25000,
      });
    });

    it("404: 존재하지 않는 주문이면 에러를 반환한다", async () => {
      const res = await request(app).get("/orders/nonexistent");

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("ORDER_NOT_FOUND");
    });
  });

  describe("GET /orders", () => {
    it("200: 사용자의 주문 목록을 조회한다", async () => {
      await request(app)
        .post("/orders")
        .send({ userId: "user-1", items });
      await request(app)
        .post("/orders")
        .send({ userId: "user-1", items });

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
      const created = await request(app)
        .post("/orders")
        .send({ userId: "user-1", items });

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
      expect(res.body.code).toBe("ORDER_NOT_FOUND");
    });
  });
});
