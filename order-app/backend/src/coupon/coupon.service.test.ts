import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { MikroORM } from "@mikro-orm/postgresql";
import { CouponService } from "./coupon.service.js";
import { ErrCouponNotFound } from "./coupon.js";
import { CouponSchema } from "./coupon.entity.js";
import { MikroCouponRepository } from "./coupon.repo.mikro.js";
import { createTestORM } from "../test/create-test-orm.js";

describe("CouponService", () => {
  let orm: MikroORM;
  let service: CouponService;

  beforeAll(async () => {
    orm = await createTestORM([CouponSchema]);
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(CouponSchema, {});
    orm.em.clear();
    service = new CouponService(new MikroCouponRepository(orm.em));
  });

  afterAll(async () => {
    await orm.close(true);
  });

  describe("createCoupon", () => {
    it("쿠폰을 생성하고 저장한다", async () => {
      const coupon = await service.createCoupon("SAVE10", "user-1", 10, new Date("2099-01-01"));

      const found = await service.getCoupon("SAVE10", "user-1");
      expect(found).toEqual(coupon);
    });

    it("ID를 자동 생성한다", async () => {
      const coupon = await service.createCoupon("SAVE10", "user-1", 10, new Date("2099-01-01"));

      expect(coupon.id).toBeDefined();
      expect(coupon.id.length).toBeGreaterThan(0);
    });
  });

  describe("getCoupon", () => {
    it("존재하는 쿠폰을 반환한다", async () => {
      await service.createCoupon("SAVE10", "user-1", 10, new Date("2099-01-01"));

      const found = await service.getCoupon("SAVE10", "user-1");

      expect(found.code).toBe("SAVE10");
      expect(found.percent).toBe(10);
      expect(found.used).toBe(false);
    });

    it("존재하지 않는 쿠폰이면 ErrCouponNotFound를 던진다", async () => {
      await expect(service.getCoupon("NONE", "nobody")).rejects.toThrow(
        ErrCouponNotFound()
      );
    });
  });

});
