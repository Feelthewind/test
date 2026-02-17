export const COUPON_USER = Symbol("COUPON_USER");

/** Port for using a coupon within its own aggregate transaction. Returns the discount percent. */
export interface CouponUser {
  useCoupon(code: string, userId: string): Promise<number>;
}
