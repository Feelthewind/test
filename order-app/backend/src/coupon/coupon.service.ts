import { v4 as uuid } from "uuid";
import { Coupon, ErrCouponNotFound } from "./coupon.js";
import { CouponRepository } from "./coupon.repo.interface.js";
import { CouponUser } from "../shared/port/coupon-user.port.js";

export class CouponService implements CouponUser {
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

  async useCoupon(code: string, userId: string): Promise<number> {
    const coupon = await this.repo.findByCodeAndUserId(code, userId);
    if (!coupon) {
      throw ErrCouponNotFound();
    }
    coupon.use();
    await this.repo.update();
    return coupon.percent;
  }
}
