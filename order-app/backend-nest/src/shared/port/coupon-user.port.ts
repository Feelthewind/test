export const COUPON_USER = Symbol("COUPON_USER");

export interface CouponUser {
  useCoupon(code: string, userId: string): Promise<number>;
}
