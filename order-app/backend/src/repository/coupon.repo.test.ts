import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { testPool, setupTestDB, cleanupTestDB, closeTestDB } from '../test/setup.js';
import { PostgresCouponRepository } from './coupon.repo.js';
import { Coupon } from '../domain/coupon.js';

describe('PostgresCouponRepository', () => {
  let repo: PostgresCouponRepository;

  beforeAll(async () => {
    await setupTestDB();
    repo = new PostgresCouponRepository(testPool);
  });

  beforeEach(async () => {
    await cleanupTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('create and findByCode', () => {
    it('쿠폰을 저장하고 조회한다', async () => {
      const coupon: Coupon = {
        code: 'SAVE20',
        percent: 20,
        expiresAt: new Date('2030-12-31'),
        used: false,
      };

      await repo.create(coupon);
      const found = await repo.findByCode('SAVE20');

      expect(found).not.toBeNull();
      expect(found!.code).toBe('SAVE20');
      expect(found!.percent).toBe(20);
      expect(found!.used).toBe(false);
    });

    it('없는 쿠폰은 null을 반환한다', async () => {
      const found = await repo.findByCode('NONEXISTENT');

      expect(found).toBeNull();
    });
  });

  describe('markUsed', () => {
    it('쿠폰을 사용 처리한다', async () => {
      await repo.create({
        code: 'USE-ME',
        percent: 10,
        expiresAt: new Date('2030-12-31'),
        used: false,
      });

      await repo.markUsed('USE-ME');

      const found = await repo.findByCode('USE-ME');
      expect(found!.used).toBe(true);
    });
  });
});
