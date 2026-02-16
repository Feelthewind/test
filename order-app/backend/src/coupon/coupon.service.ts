import { v4 as uuid } from "uuid";
import { Coupon, ErrCouponNotFound } from "./coupon.js";
import { CouponRepository } from "./coupon.repo.interface.js";

export class CouponService {
  constructor(private repo: CouponRepository) {}

  async createCoupon(code: string, userId: string, percent: number, expiresAt: Date): Promise<Coupon> {
    const coupon = new Coupon(uuid(), code, userId, percent, expiresAt, false);
    await this.repo.create(coupon);
    return coupon;
  }

  async getCoupon(code: string, userId: string): Promise<Coupon> {
    const coupon = await this.repo.findByCodeAndUserId(code, userId);
    if (!coupon) {
      throw ErrCouponNotFound();
    }
    return coupon;
  }
}
