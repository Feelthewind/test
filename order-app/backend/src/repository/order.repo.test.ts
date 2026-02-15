import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { testPool, setupTestDB, cleanupTestDB, closeTestDB } from '../test/setup.js';
import { PostgresOrderRepository } from './order.repo.js';
import { createOrder, cancelOrder, OrderItem } from '../domain/order.js';

describe('PostgresOrderRepository', () => {
  let repo: PostgresOrderRepository;

  beforeAll(async () => {
    await setupTestDB();
    repo = new PostgresOrderRepository(testPool);
  });

  beforeEach(async () => {
    await cleanupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('save and findById', () => {
    it('주문을 저장하고 조회한다', async () => {
      const items: OrderItem[] = [
        { productId: 'A', name: '상품A', price: 10000, quantity: 2 },
        { productId: 'B', name: '상품B', price: 5000, quantity: 1 },
      ];
      const order = createOrder('user-123', items);

      await repo.save(order);
      const found = await repo.findById(order.id);

      expect(found).not.toBeNull();
      expect(found!.userId).toBe('user-123');
      expect(found!.totalAmount).toBe(25000);
      expect(found!.items).toHaveLength(2);
      expect(found!.status).toBe('PENDING');
    });

    it('없는 주문은 null을 반환한다', async () => {
      const found = await repo.findById('nonexistent');

      expect(found).toBeNull();
    });
  });

  describe('findByUserId', () => {
    it('유저의 주문 목록을 조회한다', async () => {
      const items: OrderItem[] = [
        { productId: 'A', name: '상품', price: 1000, quantity: 1 },
      ];

      const order1 = createOrder('user-456', items);
      const order2 = createOrder('user-456', items);
      const order3 = createOrder('user-other', items);

      await repo.save(order1);
      await repo.save(order2);
      await repo.save(order3);

      const orders = await repo.findByUserId('user-456');

      expect(orders).toHaveLength(2);
    });
  });

  describe('update', () => {
    it('주문 상태를 업데이트한다', async () => {
      const items: OrderItem[] = [
        { productId: 'A', name: '상품', price: 10000, quantity: 1 },
      ];
      const order = createOrder('user-123', items);
      await repo.save(order);

      const cancelled = cancelOrder(order);
      await repo.update(cancelled);

      const found = await repo.findById(order.id);
      expect(found!.status).toBe('CANCELLED');
    });
  });
});
