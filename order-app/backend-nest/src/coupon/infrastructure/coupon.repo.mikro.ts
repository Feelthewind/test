import { Injectable } from "@nestjs/common";
import { EntityManager } from "@mikro-orm/postgresql";
import { Coupon } from "../domain/coupon.js";
import { CouponRepository } from "../port/coupon.repo.interface.js";
import { CouponSchema } from "./coupon.entity.js";

@Injectable()
export class MikroCouponRepository implements CouponRepository {
  constructor(private readonly em: EntityManager) {}

  async create(coupon: Coupon): Promise<void> {
    const entity = this.em.create(CouponSchema, coupon);
    await this.em.persistAndFlush(entity);
  }

  async findByCodeAndUserId(code: string, userId: string): Promise<Coupon | null> {
    return this.em.findOne(CouponSchema, { code, userId });
  }

  async update(_coupon: Coupon): Promise<void> {
    await this.em.flush();
  }
}
