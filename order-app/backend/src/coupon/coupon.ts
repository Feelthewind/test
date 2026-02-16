export class CouponError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = "CouponError";
  }
}

export const ErrCouponNotFound = () =>
  new CouponError("Coupon not found", "COUPON_NOT_FOUND");
export const ErrCouponExpired = () =>
  new CouponError("Coupon expired", "COUPON_EXPIRED");
export const ErrCouponUsed = () =>
  new CouponError("Coupon already used", "COUPON_USED");

export class Coupon {
  constructor(
    public id: string,
    public code: string,
    public userId: string,
    public percent: number,
    public expiresAt: Date,
    public used: boolean,
  ) {}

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
}
