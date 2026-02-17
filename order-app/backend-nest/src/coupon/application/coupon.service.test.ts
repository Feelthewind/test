import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import "reflect-metadata";
import { Test } from "@nestjs/testing";
import { MikroORM } from "@mikro-orm/core";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { INestApplication } from "@nestjs/common";
import { CouponModule } from "../coupon.module.js";
import { CouponService } from "./coupon.service.js";
import { CouponSchema } from "../infrastructure/coupon.entity.js";
import { ErrCouponNotFound } from "../domain/coupon.errors.js";

describe("CouponService", () => {
  let app: INestApplication;
  let orm: MikroORM;
  let service: CouponService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        MikroOrmModule.forRoot({
          driver: PostgreSqlDriver,
          entities: [CouponSchema],
          dbName: "testdb",
          host: "localhost",
          port: 5433,
          user: "test",
          password: "test",
          allowGlobalContext: true,
        }),
        EventEmitterModule.forRoot(),
        CouponModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    orm = moduleRef.get(MikroORM);
    await orm.schema.refreshDatabase();
    service = moduleRef.get(CouponService);
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(CouponSchema, {});
    orm.em.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("createCoupon", () => {
    it("쿠폰을 생성하고 저장한다", async () => {
      const coupon = await service.createCoupon("SAVE10", "user-1", 10, new Date("2099-01-01"));

      const found = await service.getCoupon("SAVE10", "user-1");
      expect(found.code).toBe(coupon.code);
      expect(found.percent).toBe(coupon.percent);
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
