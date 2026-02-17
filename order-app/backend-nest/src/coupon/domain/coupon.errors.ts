import { AppError } from "../../shared/error/app-error.js";

export class CouponError extends AppError {}

export const ErrCouponNotFound = () =>
  new CouponError("Coupon not found", "COUPON_NOT_FOUND");
export const ErrCouponExpired = () =>
  new CouponError("Coupon expired", "COUPON_EXPIRED");
export const ErrCouponUsed = () =>
  new CouponError("Coupon already used", "COUPON_USED");
