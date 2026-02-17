import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { MikroORM } from "@mikro-orm/core";
import { INestApplication } from "@nestjs/common";
import { createTestApp } from "./create-test-app.js";
import { ProductSchema } from "../product/infrastructure/product.entity.js";
import { CouponSchema } from "../coupon/infrastructure/coupon.entity.js";
import { OrderSchema } from "../order/infrastructure/order.entity.js";

describe("E2E", () => {
  let app: INestApplication;
  let orm: MikroORM;

  beforeAll(async () => {
    const result = await createTestApp();
    app = result.app;
    orm = result.orm;
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(OrderSchema, {});
    await orm.em.nativeDelete(CouponSchema, {});
    await orm.em.nativeDelete(ProductSchema, {});
    orm.em.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  it("사용자가 상품을 주문하고 내 주문을 확인한다", async () => {
    const server = app.getHttpServer();

    // 사전 데이터: 상품 등록
    const product = await request(server)
      .post("/products")
      .send({ name: "맥북 프로", price: 2000000, stock: 10 });

    // 사용자: 주문
    const order = await request(server)
      .post("/orders")
      .send({
        userId: "user-1",
        items: [{ productId: product.body.id, quantity: 1 }],
      });

    expect(order.status).toBe(201);
    expect(order.body.status).toBe("CONFIRMED");

    // 사용자: 내 주문 확인
    const myOrders = await request(server)
      .get("/orders")
      .query({ userId: "user-1" });

    expect(myOrders.body).toHaveLength(1);
    expect(myOrders.body[0]).toMatchObject({
      id: order.body.id,
      items: [{ productId: product.body.id, name: "맥북 프로", price: 2000000, quantity: 1 }],
      totalAmount: 2000000,
      finalAmount: 2000000,
      status: "CONFIRMED",
    });

    // 재고 감소 확인
    const updatedProduct = await request(server)
      .get(`/products/${product.body.id}`);
    expect(updatedProduct.body.stock).toBe(9);
  });

  it("사용자가 쿠폰을 적용해서 할인된 가격으로 주문한다", async () => {
    const server = app.getHttpServer();

    // 사전 데이터: 상품 등록, 쿠폰 발급
    const product = await request(server)
      .post("/products")
      .send({ name: "에어팟 프로", price: 300000, stock: 5 });

    await request(server)
      .post("/coupons")
      .send({
        code: "WELCOME20",
        userId: "user-1",
        percent: 20,
        expiresAt: "2099-12-31T00:00:00.000Z",
      });

    // 사용자: 내 쿠폰 확인
    const coupon = await request(server)
      .get("/coupons")
      .query({ code: "WELCOME20", userId: "user-1" });

    expect(coupon.body).toMatchObject({
      code: "WELCOME20",
      percent: 20,
      used: false,
    });

    // 사용자: 쿠폰 적용하여 주문
    const order = await request(server)
      .post("/orders")
      .send({
        userId: "user-1",
        items: [{ productId: product.body.id, quantity: 2 }],
        couponCode: "WELCOME20",
      });

    expect(order.status).toBe(201);
    expect(order.body).toMatchObject({
      totalAmount: 600000,
      discount: 20,
      finalAmount: 480000,
      status: "CONFIRMED",
    });
  });

  it("사용자가 주문을 취소한다", async () => {
    const server = app.getHttpServer();

    // 사전 데이터: 상품 등록
    const product = await request(server)
      .post("/products")
      .send({ name: "키보드", price: 150000, stock: 10 });

    // 사용자: 주문
    const order = await request(server)
      .post("/orders")
      .send({
        userId: "user-1",
        items: [{ productId: product.body.id, quantity: 1 }],
      });

    // 사용자: 주문 취소
    await request(server).post(`/orders/${order.body.id}/cancel`);

    // 사용자: 취소된 주문 확인
    const cancelled = await request(server).get(`/orders/${order.body.id}`);
    expect(cancelled.body.status).toBe("CANCELLED");
  });

  it("재고 부족 시 주문이 실패한다", async () => {
    const server = app.getHttpServer();

    // 사전 데이터: 재고 1개인 상품
    const product = await request(server)
      .post("/products")
      .send({ name: "한정판", price: 500000, stock: 1 });

    // 사용자: 2개 주문 → 재고 부족으로 실패
    const order = await request(server)
      .post("/orders")
      .send({
        userId: "user-1",
        items: [{ productId: product.body.id, quantity: 2 }],
      });

    expect(order.status).toBe(409);

    // 재고는 변경되지 않음 (보상 트랜잭션)
    const updatedProduct = await request(server)
      .get(`/products/${product.body.id}`);
    expect(updatedProduct.body.stock).toBe(1);
  });
});
