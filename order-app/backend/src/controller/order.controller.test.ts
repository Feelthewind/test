import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import express from 'express';
import request from 'supertest';
import { testPool, setupTestDB, cleanupTestDB, closeTestDB } from '../test/setup.js';
import { createOrderController } from './order.controller.js';
import { OrderService } from '../service/order.service.js';
import { PostgresOrderRepository } from '../repository/order.repo.js';
import { PostgresProductRepository } from '../repository/product.repo.js';
import { PostgresCouponRepository } from '../repository/coupon.repo.js';

describe('OrderController', () => {
  let app: express.Application;
  let productRepo: PostgresProductRepository;

  beforeAll(async () => {
    await setupTestDB();

    const orderRepo = new PostgresOrderRepository(testPool);
    productRepo = new PostgresProductRepository(testPool);
    const couponRepo = new PostgresCouponRepository(testPool);
    const service = new OrderService(orderRepo, productRepo, couponRepo);

    app = express();
    app.use(express.json());
    app.use(createOrderController(service));
  });

  beforeEach(async () => {
    await cleanupTestDB();
    await productRepo.create({
      id: 'prod-1',
      name: '테스트상품',
      price: 10000,
      stock: 100,
    });
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('POST /orders', () => {
    it('201을 반환하고 주문을 생성한다', async () => {
      const resp = await request(app)
        .post('/orders')
        .send({
          userId: 'user-123',
          items: [{ productId: 'prod-1', quantity: 2 }],
        });

      expect(resp.status).toBe(201);
      expect(resp.body.orderId).toBeDefined();
      expect(resp.body.finalAmount).toBe(20000);
    });

    it('잘못된 JSON이면 400을 반환한다', async () => {
      const resp = await request(app)
        .post('/orders')
        .send('invalid json')
        .set('Content-Type', 'application/json');

      expect(resp.status).toBe(400);
    });

    it('빈 items면 400을 반환한다', async () => {
      const resp = await request(app)
        .post('/orders')
        .send({
          userId: 'user-123',
          items: [],
        });

      expect(resp.status).toBe(400);
    });

    it('userId가 없으면 400을 반환한다', async () => {
      const resp = await request(app)
        .post('/orders')
        .send({
          items: [{ productId: 'prod-1', quantity: 1 }],
        });

      expect(resp.status).toBe(400);
    });

    it('재고 부족이면 409를 반환한다', async () => {
      const resp = await request(app)
        .post('/orders')
        .send({
          userId: 'user-123',
          items: [{ productId: 'prod-1', quantity: 999 }],
        });

      expect(resp.status).toBe(409);
      expect(resp.body.error).toBeDefined();
    });

    it('없는 상품이면 404를 반환한다', async () => {
      const resp = await request(app)
        .post('/orders')
        .send({
          userId: 'user-123',
          items: [{ productId: 'nonexistent', quantity: 1 }],
        });

      expect(resp.status).toBe(404);
    });
  });

  describe('GET /orders/:id', () => {
    it('주문을 조회한다', async () => {
      const createResp = await request(app)
        .post('/orders')
        .send({
          userId: 'user-123',
          items: [{ productId: 'prod-1', quantity: 1 }],
        });

      const orderId = createResp.body.orderId;

      const resp = await request(app).get(`/orders/${orderId}`);

      expect(resp.status).toBe(200);
      expect(resp.body.id).toBe(orderId);
      expect(resp.body.userId).toBe('user-123');
    });

    it('없는 주문이면 404를 반환한다', async () => {
      const resp = await request(app).get('/orders/nonexistent');

      expect(resp.status).toBe(404);
    });
  });

  describe('POST /orders/:id/cancel', () => {
    it('주문을 취소한다', async () => {
      const createResp = await request(app)
        .post('/orders')
        .send({
          userId: 'user-123',
          items: [{ productId: 'prod-1', quantity: 1 }],
        });

      const orderId = createResp.body.orderId;

      const resp = await request(app).post(`/orders/${orderId}/cancel`);

      expect(resp.status).toBe(200);

      const getResp = await request(app).get(`/orders/${orderId}`);
      expect(getResp.body.status).toBe('CANCELLED');
    });

    it('없는 주문이면 404를 반환한다', async () => {
      const resp = await request(app).post('/orders/nonexistent/cancel');

      expect(resp.status).toBe(404);
    });
  });
});
