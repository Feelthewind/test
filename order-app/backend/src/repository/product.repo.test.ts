import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { testPool, setupTestDB, cleanupTestDB, closeTestDB } from '../test/setup.js';
import { PostgresProductRepository } from './product.repo.js';
import { Product } from '../domain/product.js';

describe('PostgresProductRepository', () => {
  let repo: PostgresProductRepository;

  beforeAll(async () => {
    await setupTestDB();
    repo = new PostgresProductRepository(testPool);
  });

  beforeEach(async () => {
    await cleanupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('create and findById', () => {
    it('상품을 저장하고 조회한다', async () => {
      const product: Product = {
        id: 'prod-1',
        name: '테스트상품',
        price: 10000,
        stock: 50,
      };

      await repo.create(product);
      const found = await repo.findById('prod-1');

      expect(found).not.toBeNull();
      expect(found!.name).toBe('테스트상품');
      expect(found!.price).toBe(10000);
      expect(found!.stock).toBe(50);
    });

    it('없는 상품은 null을 반환한다', async () => {
      const found = await repo.findById('nonexistent');

      expect(found).toBeNull();
    });
  });

  describe('checkStock', () => {
    it('재고를 확인한다', async () => {
      await repo.create({
        id: 'prod-1',
        name: '상품',
        price: 1000,
        stock: 100,
      });

      const stock = await repo.checkStock('prod-1');

      expect(stock).toBe(100);
    });
  });

  describe('decreaseStock', () => {
    it('재고를 감소시킨다', async () => {
      await repo.create({
        id: 'prod-1',
        name: '상품',
        price: 1000,
        stock: 100,
      });

      await repo.decreaseStock('prod-1', 30);

      const stock = await repo.checkStock('prod-1');
      expect(stock).toBe(70);
    });
  });
});
