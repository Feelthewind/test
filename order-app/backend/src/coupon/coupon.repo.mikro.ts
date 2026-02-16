import { EntityManager } from "@mikro-orm/postgresql";
import { Coupon } from "./coupon.js";
import { CouponRepository } from "./coupon.repo.interface.js";
import { CouponSchema } from "./coupon.entity.js";

export class MikroCouponRepository implements CouponRepository {
  constructor(private em: EntityManager) {}

  async create(coupon: Coupon): Promise<void> {
    const entity = this.em.create(CouponSchema, coupon);
    await this.em.persistAndFlush(entity);
  }

  async findByCodeAndUserId(code: string, userId: string): Promise<Coupon | null> {
    return this.em.findOne(CouponSchema, { code, userId });
  }

  async update(): Promise<void> {
    await this.em.flush();
  }
}
