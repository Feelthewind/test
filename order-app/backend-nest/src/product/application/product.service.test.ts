import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import "reflect-metadata";
import { Test } from "@nestjs/testing";
import { MikroORM } from "@mikro-orm/core";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { INestApplication } from "@nestjs/common";
import { ProductModule } from "../product.module.js";
import { ProductService } from "./product.service.js";
import { ProductSchema } from "../infrastructure/product.entity.js";
import { ErrProductNotFound } from "../domain/product.errors.js";

describe("ProductService", () => {
  let app: INestApplication;
  let orm: MikroORM;
  let service: ProductService;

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
    await app.init();

    orm = moduleRef.get(MikroORM);
    await orm.schema.refreshDatabase();
    service = moduleRef.get(ProductService);
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(ProductSchema, {});
    orm.em.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("createProduct", () => {
    it("상품을 생성하고 저장한다", async () => {
      const product = await service.createProduct("상품A", 10000, 10);

      const found = await service.getProduct(product.id);
      expect(found.name).toBe("상품A");
      expect(found.price).toBe(10000);
      expect(found.stock).toBe(10);
    });

    it("ID를 자동 생성한다", async () => {
      const product = await service.createProduct("상품A", 10000, 10);

      expect(product.id).toBeDefined();
      expect(product.id.length).toBeGreaterThan(0);
    });
  });

  describe("getProduct", () => {
    it("존재하는 상품을 반환한다", async () => {
      const product = await service.createProduct("상품A", 10000, 10);

      const found = await service.getProduct(product.id);

      expect(found.name).toBe("상품A");
      expect(found.price).toBe(10000);
      expect(found.stock).toBe(10);
    });

    it("존재하지 않는 상품이면 ErrProductNotFound를 던진다", async () => {
      await expect(service.getProduct("nonexistent")).rejects.toThrow(
        ErrProductNotFound()
      );
    });
  });

  describe("decreaseStock", () => {
    it("재고를 차감하고 저장한다", async () => {
      const product = await service.createProduct("상품A", 10000, 10);
      orm.em.clear();

      await service.decreaseStock(product.id, 3);

      orm.em.clear();
      const found = await service.getProduct(product.id);
      expect(found.stock).toBe(7);
    });

    it("연속으로 차감하면 누적 반영된다", async () => {
      const product = await service.createProduct("상품A", 10000, 10);
      orm.em.clear();

      await service.decreaseStock(product.id, 3);
      await service.decreaseStock(product.id, 4);

      orm.em.clear();
      const found = await service.getProduct(product.id);
      expect(found.stock).toBe(3);
    });

    it("존재하지 않는 상품이면 ErrProductNotFound를 던진다", async () => {
      await expect(service.decreaseStock("nonexistent", 3)).rejects.toThrow(
        ErrProductNotFound()
      );
    });

    it("차감 실패 시 재고가 변하지 않는다", async () => {
      const product = await service.createProduct("상품A", 10000, 2);
      orm.em.clear();

      await expect(service.decreaseStock(product.id, 5)).rejects.toThrow();

      orm.em.clear();
      const found = await service.getProduct(product.id);
      expect(found.stock).toBe(2);
    });
  });
});
