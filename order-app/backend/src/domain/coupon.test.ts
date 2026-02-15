import { describe, it, expect } from 'vitest';
import {
  validateCoupon,
  ErrCouponExpired,
  ErrCouponUsed,
  Coupon,
} from './coupon.js';

describe('validateCoupon', () => {
  it('유효한 쿠폰은 에러를 던지지 않는다', () => {
    const coupon: Coupon = {
      code: 'SAVE20',
      percent: 20,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      used: false,
    };

    expect(() => validateCoupon(coupon)).not.toThrow();
  });

  it('만료된 쿠폰은 에러를 던진다', () => {
    const coupon: Coupon = {
      code: 'OLD',
      percent: 20,
      expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      used: false,
    };

    expect(() => validateCoupon(coupon)).toThrow(ErrCouponExpired);
  });

  it('이미 사용된 쿠폰은 에러를 던진다', () => {
    const coupon: Coupon = {
      code: 'USED',
      percent: 20,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      used: true,
    };

    expect(() => validateCoupon(coupon)).toThrow(ErrCouponUsed);
  });
});
