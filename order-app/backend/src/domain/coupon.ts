export class CouponError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'CouponError';
  }
}

export const ErrCouponNotFound = new CouponError('Coupon not found', 'COUPON_NOT_FOUND');
export const ErrCouponExpired = new CouponError('Coupon expired', 'COUPON_EXPIRED');
export const ErrCouponUsed = new CouponError('Coupon already used', 'COUPON_USED');

export interface Coupon {
  code: string;
  percent: number;
  expiresAt: Date;
  used: boolean;
}

export function validateCoupon(coupon: Coupon): void {
  if (coupon.used) {
    throw ErrCouponUsed;
  }
  if (coupon.expiresAt.getTime() < Date.now()) {
    throw ErrCouponExpired;
  }
}
