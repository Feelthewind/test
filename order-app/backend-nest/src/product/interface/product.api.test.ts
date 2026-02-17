import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import "reflect-metadata";
import request from "supertest";
import { Test } from "@nestjs/testing";
import { MikroORM } from "@mikro-orm/core";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { INestApplication } from "@nestjs/common";
import { ProductModule } from "../product.module.js";
import { ProductSchema } from "../infrastructure/product.entity.js";
import { AppExceptionFilter } from "../../shared/filter/app-exception.filter.js";

describe("Product API", () => {
  let app: INestApplication;
  let orm: MikroORM;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        MikroOrmModule.forRoot({
          driver: PostgreSqlDriver,
          entities: [ProductSchema],
          dbName: "testdb",
          host: "localhost",
          port: 5433,
          user: "test",
          password: "test",
          allowGlobalContext: true,
        }),
        EventEmitterModule.forRoot(),
        ProductModule,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AppExceptionFilter());
    await app.init();

    orm = moduleRef.get(MikroORM);
    await orm.schema.refreshDatabase();
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(ProductSchema, {});
    orm.em.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("POST /products", () => {
    it("201: 상품을 생성한다", async () => {
      const res = await request(app.getHttpServer())
        .post("/products")
        .send({ name: "상품A", price: 10000, stock: 10 });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        name: "상품A",
        price: 10000,
        stock: 10,
      });
      expect(res.body.id).toBeDefined();
    });

    it("400: 잘못된 요청이면 에러를 반환한다", async () => {
      const res = await request(app.getHttpServer())
        .post("/products")
        .send({ price: 10000 });

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("GET /products/:id", () => {
    it("200: 상품을 조회한다", async () => {
      const created = await request(app.getHttpServer())
        .post("/products")
        .send({ name: "상품A", price: 10000, stock: 10 });

      const res = await request(app.getHttpServer()).get(`/products/${created.body.id}`);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: created.body.id,
        name: "상품A",
        price: 10000,
        stock: 10,
      });
    });

    it("404: 존재하지 않는 상품이면 에러를 반환한다", async () => {
      const res = await request(app.getHttpServer()).get("/products/nonexistent");

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("PRODUCT_NOT_FOUND");
    });
  });

  describe("POST /products/:id/decrease-stock", () => {
    it("200: 재고를 차감하고 변경된 상품을 반환한다", async () => {
      const created = await request(app.getHttpServer())
        .post("/products")
        .send({ name: "상품A", price: 10000, stock: 10 });

      const res = await request(app.getHttpServer())
        .post(`/products/${created.body.id}/decrease-stock`)
        .send({ amount: 3 });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: created.body.id,
        name: "상품A",
        stock: 7,
      });
    });

    it("400: 잘못된 요청이면 에러를 반환한다", async () => {
      const created = await request(app.getHttpServer())
        .post("/products")
        .send({ name: "상품A", price: 10000, stock: 10 });

      const res = await request(app.getHttpServer())
        .post(`/products/${created.body.id}/decrease-stock`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.code).toBe("VALIDATION_ERROR");
    });

    it("404: 존재하지 않는 상품이면 에러를 반환한다", async () => {
      const res = await request(app.getHttpServer())
        .post("/products/nonexistent/decrease-stock")
        .send({ amount: 3 });

      expect(res.status).toBe(404);
      expect(res.body.code).toBe("PRODUCT_NOT_FOUND");
    });

    it("409: 재고가 부족하면 에러를 반환한다", async () => {
      const created = await request(app.getHttpServer())
        .post("/products")
        .send({ name: "상품A", price: 10000, stock: 2 });

      const res = await request(app.getHttpServer())
        .post(`/products/${created.body.id}/decrease-stock`)
        .send({ amount: 5 });

      expect(res.status).toBe(409);
      expect(res.body.code).toBe("OUT_OF_STOCK");
    });
  });
});
