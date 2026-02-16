import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import express from "express";
import { MikroORM } from "@mikro-orm/postgresql";
import { CouponSchema } from "./coupon.entity.js";
import { CouponService } from "./coupon.service.js";
import { MikroCouponRepository } from "./coupon.repo.mikro.js";
import { createCouponController } from "./coupon.controller.js";
import { createTestORM } from "../test/create-test-orm.js";
import { errorHandler } from "../app.js";

describe("Coupon API", () => {
  let orm: MikroORM;
  let app: express.Express;

  beforeAll(async () => {
    orm = await createTestORM([CouponSchema]);
    app = express();
    app.use(express.json());
    app.use(createCouponController(new CouponService(new MikroCouponRepository(orm.em))));
    app.use(errorHandler);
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
