import { AggregateRoot } from "../../shared/domain/aggregate-root.js";
import { ErrCouponExpired, ErrCouponUsed } from "./coupon.errors.js";

export class Coupon extends AggregateRoot {
  constructor(
    public id: string,
    public code: string,
    public userId: string,
    public percent: number,
    public expiresAt: Date,
    public used: boolean,
  ) {
    super();
  }

  validate(now: Date = new Date()): void {
    if (this.expiresAt < now) {
      throw ErrCouponExpired();
    }
    if (this.used) {
      throw ErrCouponUsed();
    }
  }

  use(): void {
    this.validate();
    this.used = true;
  }

  restore(): void {
    this.used = false;
  }
}
