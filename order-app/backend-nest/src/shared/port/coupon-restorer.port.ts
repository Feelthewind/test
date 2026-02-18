export const COUPON_RESTORER = Symbol("COUPON_RESTORER");

/** Port for restoring a used coupon as a compensation action. */
export interface CouponRestorer {
  restoreCoupon(code: string, userId: string): Promise<void>;
}
