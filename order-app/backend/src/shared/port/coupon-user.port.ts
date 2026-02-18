export interface CouponUser {
  useCoupon(code: string, userId: string): Promise<number>;
}
