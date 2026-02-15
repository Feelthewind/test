import { Coupon } from "./coupon.js";

export interface CouponRepository {
  create(coupon: Coupon): Promise<void>;
  findByCodeAndUserId(code: string, userId: string): Promise<Coupon | null>;
  update(coupon: Coupon): Promise<void>;
}
