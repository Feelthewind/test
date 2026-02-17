import { Coupon } from "../domain/coupon.js";

export const COUPON_REPOSITORY = Symbol("COUPON_REPOSITORY");

export interface CouponRepository {
  create(coupon: Coupon): Promise<void>;
  findByCodeAndUserId(code: string, userId: string): Promise<Coupon | null>;
  update(): Promise<void>;
}
