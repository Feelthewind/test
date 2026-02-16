import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { MikroORM } from "@mikro-orm/postgresql";
import { ProductService } from "./product.service.js";
import { ErrProductNotFound, ErrOutOfStock } from "./product.js";
import { ProductSchema } from "./product.entity.js";
import { MikroProductRepository } from "./product.repo.mikro.js";
import { createTestORM } from "../test/create-test-orm.js";

describe("ProductService", () => {
  let orm: MikroORM;
  let service: ProductService;

  beforeAll(async () => {
    orm = await createTestORM([ProductSchema]);
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(ProductSchema, {});
    orm.em.clear();
    service = new ProductService(new MikroProductRepository(orm.em));
  });

  afterAll(async () => {
    await orm.close(true);
  });

  describe("createProduct", () => {
    it("상품을 생성하고 저장한다", async () => {
      const product = await service.createProduct("상품A", 10000, 10);

      const found = await service.getProduct(product.id);
      expect(found).toEqual(product);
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

      await service.decreaseStock(product.id, 3);

      const found = await service.getProduct(product.id);
      expect(found.stock).toBe(7);
    });

    it("연속으로 차감하면 누적 반영된다", async () => {
      const product = await service.createProduct("상품A", 10000, 10);

      await service.decreaseStock(product.id, 3);
      await service.decreaseStock(product.id, 4);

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

      await expect(service.decreaseStock(product.id, 5)).rejects.toThrow();

      const found = await service.getProduct(product.id);
      expect(found.stock).toBe(2);
    });
  });
});
