import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { MikroORM } from "@mikro-orm/postgresql";
import { MikroProductRepository } from "./product.repo.mikro.js";
import { ProductSchema } from "./product.entity.js";
import { Product } from "./product.js";

function createProduct(overrides?: Partial<Product>): Product {
  const defaults = { id: "product-1", name: "테스트 상품", price: 10000, stock: 10 };
  const props = { ...defaults, ...overrides };
  return new Product(props.id, props.name, props.price, props.stock);
}

describe("MikroProductRepository", () => {
  let orm: MikroORM;
  let repo: MikroProductRepository;

  beforeAll(async () => {
    orm = await MikroORM.init({
      entities: [ProductSchema],
      dbName: "testdb",
      host: "localhost",
      port: 5433,
      user: "test",
      password: "test",
      allowGlobalContext: true,
    });

    await orm.schema.refreshDatabase();
  });

  beforeEach(async () => {
    const em = orm.em;
    await em.nativeDelete(ProductSchema, {});
    em.clear();
    repo = new MikroProductRepository(em);
  });

  afterAll(async () => {
    await orm.close(true);
  });

  describe("create", () => {
    it("상품을 저장한다", async () => {
      const product = createProduct();

      await repo.create(product);

      const found = await repo.findById(product.id);
      expect(found).toEqual(product);
    });
  });

  describe("findById", () => {
    it("존재하는 상품을 반환한다", async () => {
      const product = createProduct();
      await repo.create(product);

      const found = await repo.findById(product.id);

      expect(found).toEqual(product);
    });

    it("존재하지 않는 상품은 null을 반환한다", async () => {
      const found = await repo.findById("nonexistent");

      expect(found).toBeNull();
    });
  });

  describe("update", () => {
    it("상품 정보를 수정한다", async () => {
      const product = createProduct();
      await repo.create(product);

      const updated = new Product(product.id, product.name, product.price, 5);
      await repo.update(updated);

      const found = await repo.findById(product.id);
      expect(found).toEqual(updated);
    });
  });
});
