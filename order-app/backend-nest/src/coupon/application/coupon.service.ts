import { Injectable, Inject } from "@nestjs/common";
import { EntityManager } from "@mikro-orm/postgresql";
import { v4 as uuid } from "uuid";
import { Coupon } from "../domain/coupon.js";
import { ErrCouponNotFound } from "../domain/coupon.errors.js";
import { COUPON_REPOSITORY, CouponRepository } from "../port/coupon.repo.interface.js";
import { CouponSchema } from "../infrastructure/coupon.entity.js";
import { CouponUser } from "../../shared/port/coupon-user.port.js";

@Injectable()
export class CouponService implements CouponUser {
  constructor(
    @Inject(COUPON_REPOSITORY) private repo: CouponRepository,
    private em: EntityManager,
  ) {}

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
    return this.em.transactional(async (txEm) => {
      const coupon = await txEm.findOne(CouponSchema, { code, userId });
      if (!coupon) {
        throw ErrCouponNotFound();
      }
      coupon.use();
      await txEm.flush();
      return coupon.percent;
    });
  }
}
