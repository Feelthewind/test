import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { testPool, setupTestDB, cleanupTestDB, closeTestDB } from '../test/setup.js';
import { OrderService, CreateOrderRequest } from './order.service.js';
import { PostgresOrderRepository } from '../repository/order.repo.js';
import { PostgresProductRepository } from '../repository/product.repo.js';
import { PostgresCouponRepository } from '../repository/coupon.repo.js';
import { ErrProductNotFound, ErrOutOfStock } from '../domain/product.js';
import { ErrCouponExpired, ErrCouponNotFound } from '../domain/coupon.js';

describe('OrderService', () => {
  let service: OrderService;
  let productRepo: PostgresProductRepository;
  let couponRepo: PostgresCouponRepository;

  beforeAll(async () => {
    await setupTestDB();

    const orderRepo = new PostgresOrderRepository(testPool);
    productRepo = new PostgresProductRepository(testPool);
    couponRepo = new PostgresCouponRepository(testPool);

    service = new OrderService(orderRepo, productRepo, couponRepo);
  });

  beforeEach(async () => {
    await cleanupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('createOrder', () => {
    it('주문을 생성한다', async () => {
      await productRepo.create({
        id: 'prod-1',
        name: '테스트상품',
        price: 10000,
        stock: 100,
      });

      const req: CreateOrderRequest = {
        userId: 'user-123',
        items: [{ productId: 'prod-1', quantity: 2 }],
      };

      const resp = await service.createOrder(req);

      expect(resp.orderId).toBeDefined();
      expect(resp.totalAmount).toBe(20000);
      expect(resp.finalAmount).toBe(20000);

      // 재고 감소 확인
      const stock = await productRepo.checkStock('prod-1');
      expect(stock).toBe(98);
    });

    it('여러 상품을 주문한다', async () => {
      await productRepo.create({
        id: 'prod-1',
        name: '상품A',
        price: 10000,
        stock: 100,
      });
      await productRepo.create({
        id: 'prod-2',
        name: '상품B',
        price: 5000,
        stock: 50,
      });

      const req: CreateOrderRequest = {
        userId: 'user-123',
        items: [
          { productId: 'prod-1', quantity: 2 },
          { productId: 'prod-2', quantity: 3 },
        ],
      };

      const resp = await service.createOrder(req);

      expect(resp.finalAmount).toBe(35000);
    });

    it('재고가 부족하면 에러를 던진다', async () => {
      await productRepo.create({
        id: 'low-stock',
        name: '품절임박',
        price: 3000,
        stock: 2,
      });

      const req: CreateOrderRequest = {
        userId: 'user-123',
        items: [{ productId: 'low-stock', quantity: 5 }],
      };

      await expect(service.createOrder(req)).rejects.toThrow(ErrOutOfStock());
    });

    it('없는 상품이면 에러를 던진다', async () => {
      const req: CreateOrderRequest = {
        userId: 'user-123',
        items: [{ productId: 'nonexistent', quantity: 1 }],
      };

      await expect(service.createOrder(req)).rejects.toThrow(ErrProductNotFound());
    });

    it('쿠폰을 적용한다', async () => {
      await productRepo.create({
        id: 'prod-1',
        name: '상품',
        price: 10000,
        stock: 100,
      });
      await couponRepo.create({
        code: 'SAVE20',
        percent: 20,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        used: false,
      });

      const req: CreateOrderRequest = {
        userId: 'user-123',
        couponCode: 'SAVE20',
        items: [{ productId: 'prod-1', quantity: 1 }],
      };

      const resp = await service.createOrder(req);

      expect(resp.discount).toBe(20);
      expect(resp.finalAmount).toBe(8000);
    });

    it('만료된 쿠폰은 에러를 던진다', async () => {
      await productRepo.create({
        id: 'prod-1',
        name: '상품',
        price: 10000,
        stock: 100,
      });
      await couponRepo.create({
        code: 'EXPIRED',
        percent: 10,
        expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
        used: false,
      });

      const req: CreateOrderRequest = {
        userId: 'user-123',
        couponCode: 'EXPIRED',
        items: [{ productId: 'prod-1', quantity: 1 }],
      };

      await expect(service.createOrder(req)).rejects.toThrow(ErrCouponExpired());
    });

    it('없는 쿠폰은 에러를 던진다', async () => {
      await productRepo.create({
        id: 'prod-1',
        name: '상품',
        price: 10000,
        stock: 100,
      });

      const req: CreateOrderRequest = {
        userId: 'user-123',
        couponCode: 'INVALID',
        items: [{ productId: 'prod-1', quantity: 1 }],
      };

      await expect(service.createOrder(req)).rejects.toThrow(ErrCouponNotFound());
    });
  });

  describe('cancelOrder', () => {
    it('주문을 취소한다', async () => {
      await productRepo.create({
        id: 'prod-1',
        name: '상품',
        price: 10000,
        stock: 100,
      });

      const createReq: CreateOrderRequest = {
        userId: 'user-123',
        items: [{ productId: 'prod-1', quantity: 1 }],
      };
      const { orderId } = await service.createOrder(createReq);

      await service.cancelOrder(orderId);

      const order = await service.getOrder(orderId);
      expect(order!.status).toBe('CANCELLED');
    });
  });

  describe('getOrder', () => {
    it('없는 주문은 null을 반환한다', async () => {
      const order = await service.getOrder('nonexistent');

      expect(order).toBeNull();
    });
  });
});
