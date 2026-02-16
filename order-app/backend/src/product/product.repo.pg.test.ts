import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import pg from "pg";
import { PostgresProductRepository } from "./product.repo.pg.js";
import { Product } from "./product.js";

function createProduct(overrides?: Partial<Product>): Product {
  const defaults = { id: "product-1", name: "테스트 상품", price: 10000, stock: 10 };
  const props = { ...defaults, ...overrides };
  return new Product(props.id, props.name, props.price, props.stock);
}

describe("PostgresProductRepository", () => {
  let pool: pg.Pool;
  let repo: PostgresProductRepository;

  beforeAll(async () => {
    pool = new pg.Pool({
      host: "localhost",
      port: 5433,
      user: "test",
      password: "test",
      database: "testdb",
    });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        price INTEGER NOT NULL,
        stock INTEGER NOT NULL
      )
    `);

    repo = new PostgresProductRepository(pool);
  });

  beforeEach(async () => {
    await pool.query("DELETE FROM products");
  });

  afterAll(async () => {
    await pool.end();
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
