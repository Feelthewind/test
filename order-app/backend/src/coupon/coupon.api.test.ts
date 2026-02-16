import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { MikroORM } from "@mikro-orm/postgresql";
import { ProductSchema } from "../product/product.entity.js";
import { CouponSchema } from "./coupon.entity.js";
import { OrderSchema } from "../order/order.entity.js";
import { createTestORM } from "../test/create-test-orm.js";
import { createApp } from "../app.js";

describe("Coupon API", () => {
  let orm: MikroORM;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    orm = await createTestORM([ProductSchema, CouponSchema, OrderSchema]);
    app = createApp(orm.em);
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(CouponSchema, {});
    orm.em.clear();
  });

  afterAll(async () => {
    await orm.close(true);
  });

  describe("POST /coupons", () => {
    it("201: 쿠폰을 생성한다", async () => {
      const res = await request(app)
        .post("/coupons")
        .send({
          code: "SAVE10",
          userId: "user-1",
          percent: 10,
          expiresAt: "2099-12-31T00:00:00.000Z",
        });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        code: "SAVE10",
        userId: "user-1",
        percent: 10,
        used: false,
      });
      expect(res.body.id).toBeDefined();
    });

    it("400: 잘못된 요청이면 에러를 반환한다", async () => {
      const res = await request(app)
        .post("/coupons")
        .send({ code: "SAVE10" });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("GET /coupons", () => {
    it("200: 쿠폰을 조회한다", async () => {
      await request(app)
        .post("/coupons")
        .send({
          code: "SAVE10",
          userId: "user-1",
          percent: 10,
          expiresAt: "2099-12-31T00:00:00.000Z",
        });

      const res = await request(app)
        .get("/coupons")
        .query({ code: "SAVE10", userId: "user-1" });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        code: "SAVE10",
        userId: "user-1",
        percent: 10,
      });
    });

    it("404: 존재하지 않는 쿠폰이면 에러를 반환한다", async () => {
      const res = await request(app)
        .get("/coupons")
        .query({ code: "NONEXISTENT", userId: "user-1" });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("COUPON_NOT_FOUND");
    });
  });
});
