import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import "reflect-metadata";
import request from "supertest";
import { Test } from "@nestjs/testing";
import { MikroORM } from "@mikro-orm/core";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { INestApplication } from "@nestjs/common";
import { CouponModule } from "../coupon.module.js";
import { CouponSchema } from "../infrastructure/coupon.entity.js";
import { AppExceptionFilter } from "../../shared/filter/app-exception.filter.js";

describe("Coupon API", () => {
  let app: INestApplication;
  let orm: MikroORM;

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
    app.useGlobalFilters(new AppExceptionFilter());
    await app.init();

    orm = moduleRef.get(MikroORM);
    await orm.schema.refreshDatabase();
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(CouponSchema, {});
    orm.em.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("POST /coupons", () => {
    it("201: 쿠폰을 생성한다", async () => {
      const res = await request(app.getHttpServer())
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
      const res = await request(app.getHttpServer())
        .post("/coupons")
        .send({ code: "SAVE10" });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("GET /coupons", () => {
    it("200: 쿠폰을 조회한다", async () => {
      await request(app.getHttpServer())
        .post("/coupons")
        .send({
          code: "SAVE10",
          userId: "user-1",
          percent: 10,
          expiresAt: "2099-12-31T00:00:00.000Z",
        });

      const res = await request(app.getHttpServer())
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
      const res = await request(app.getHttpServer())
        .get("/coupons")
        .query({ code: "NONEXISTENT", userId: "user-1" });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("COUPON_NOT_FOUND");
    });
  });
});
