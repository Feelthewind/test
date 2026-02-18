import { Injectable, Inject, Logger } from "@nestjs/common";
import { EntityManager } from "@mikro-orm/postgresql";
import { v4 as uuid } from "uuid";
import { Coupon } from "../domain/coupon.js";
import { ErrCouponNotFound } from "../domain/coupon.errors.js";
import { COUPON_REPOSITORY, CouponRepository } from "../port/coupon.repo.interface.js";
import { CouponSchema } from "../infrastructure/coupon.entity.js";
import { CouponUser } from "../../shared/port/coupon-user.port.js";
import { CouponRestorer } from "../../shared/port/coupon-restorer.port.js";

@Injectable()
export class CouponService implements CouponUser, CouponRestorer {
  private readonly logger = new Logger(CouponService.name);

  constructor(
    @Inject(COUPON_REPOSITORY) private readonly repo: CouponRepository,
    private readonly em: EntityManager,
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
      this.logger.log(`Used coupon ${code} for user ${userId}`);
      return coupon.percent;
    });
  }

  async restoreCoupon(code: string, userId: string): Promise<void> {
    return this.em.transactional(async (txEm) => {
      const coupon = await txEm.findOne(CouponSchema, { code, userId });
      if (!coupon) {
        throw ErrCouponNotFound();
      }
      coupon.restore();
      await txEm.flush();
      this.logger.log(`Restored coupon ${code} for user ${userId}`);
    });
  }
}
