import { Coupon } from "../domain/coupon.js";

export const COUPON_REPOSITORY = Symbol("COUPON_REPOSITORY");

/** Repository port for the Coupon aggregate. */
export interface CouponRepository {
  create(coupon: Coupon): Promise<void>;
  findByCodeAndUserId(code: string, userId: string): Promise<Coupon | null>;
  update(coupon: Coupon): Promise<void>;
}
