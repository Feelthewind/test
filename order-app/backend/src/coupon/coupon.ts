export class CouponError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = "CouponError";
  }
}

export const ErrCouponNotFound = () =>
  new CouponError("Coupon not found", "COUPON_NOT_FOUND");
export const ErrCouponExpired = () =>
  new CouponError("Coupon expired", "COUPON_EXPIRED");
export const ErrCouponUsed = () =>
  new CouponError("Coupon already used", "COUPON_USED");

export interface Coupon {
  id: string;
  code: string;
  userId: string;
  percent: number;
  expiresAt: Date;
  used: boolean;
}

export function validateCoupon(coupon: Coupon, now: Date = new Date()): void {
  if (coupon.expiresAt < now) {
    throw ErrCouponExpired();
  }
  if (coupon.used) {
    throw ErrCouponUsed();
  }
}

export function useCoupon(coupon: Coupon): Coupon {
  validateCoupon(coupon);
  return {
    ...coupon,
    used: true,
  };
}
