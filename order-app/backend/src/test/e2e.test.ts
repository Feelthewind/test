import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { MikroORM } from "@mikro-orm/postgresql";
import { ProductSchema } from "../product/product.entity.js";
import { CouponSchema } from "../coupon/coupon.entity.js";
import { OrderSchema } from "../order/order.entity.js";
import { createTestORM } from "./create-test-orm.js";
import { createApp } from "../app.js";

describe("E2E", () => {
  let orm: MikroORM;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    orm = await createTestORM([ProductSchema, CouponSchema, OrderSchema]);
    app = createApp(orm.em);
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

  it("사용자가 상품을 주문하고 내 주문을 확인한다", async () => {
    // 사전 데이터: 상품 등록
    const product = await request(app)
      .post("/products")
      .send({ name: "맥북 프로", price: 2000000, stock: 10 });

    // 사용자: 주문
    const order = await request(app)
      .post("/orders")
      .send({
        userId: "user-1",
        items: [{ productId: product.body.id, name: "맥북 프로", price: 2000000, quantity: 1 }],
      });

    expect(order.status).toBe(201);

    // 사용자: 내 주문 확인
    const myOrders = await request(app)
      .get("/orders")
      .query({ userId: "user-1" });

    expect(myOrders.body).toHaveLength(1);
    expect(myOrders.body[0]).toMatchObject({
      id: order.body.id,
      items: [{ productId: product.body.id, name: "맥북 프로", price: 2000000, quantity: 1 }],
      totalAmount: 2000000,
      finalAmount: 2000000,
      status: "PENDING",
    });
  });

  it("사용자가 쿠폰을 적용해서 할인된 가격으로 주문한다", async () => {
    // 사전 데이터: 상품 등록, 쿠폰 발급
    const product = await request(app)
      .post("/products")
      .send({ name: "에어팟 프로", price: 300000, stock: 5 });

    await request(app)
      .post("/coupons")
      .send({
        code: "WELCOME20",
        userId: "user-1",
        percent: 20,
        expiresAt: "2099-12-31T00:00:00.000Z",
      });

    // 사용자: 내 쿠폰 확인
    const coupon = await request(app)
      .get("/coupons")
      .query({ code: "WELCOME20", userId: "user-1" });

    expect(coupon.body).toMatchObject({
      code: "WELCOME20",
      percent: 20,
      used: false,
    });

    // 사용자: 쿠폰 적용하여 주문
    const order = await request(app)
      .post("/orders/coupon")
      .send({
        userId: "user-1",
        items: [{ productId: product.body.id, name: "에어팟 프로", price: 300000, quantity: 2 }],
        couponCode: "WELCOME20",
      });

    expect(order.status).toBe(201);
    expect(order.body).toMatchObject({
      totalAmount: 600000,
      discount: 20,
      finalAmount: 480000,
    });
  });

  it("사용자가 주문을 취소한다", async () => {
    // 사전 데이터: 상품 등록
    const product = await request(app)
      .post("/products")
      .send({ name: "키보드", price: 150000, stock: 10 });

    // 사용자: 주문
    const order = await request(app)
      .post("/orders")
      .send({
        userId: "user-1",
        items: [{ productId: product.body.id, name: "키보드", price: 150000, quantity: 1 }],
      });

    // 사용자: 주문 취소
    await request(app).post(`/orders/${order.body.id}/cancel`);

    // 사용자: 취소된 주문 확인
    const cancelled = await request(app).get(`/orders/${order.body.id}`);

    expect(cancelled.body.status).toBe("CANCELLED");
  });
});
