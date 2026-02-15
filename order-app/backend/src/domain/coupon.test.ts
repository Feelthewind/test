import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { validateCoupon, CouponError, Coupon } from "./coupon.js";

describe("validateCoupon", () => {
  const NOW = new Date("2024-01-15T12:00:00Z");

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("유효한 쿠폰은 에러를 던지지 않는다", () => {
    const coupon: Coupon = {
      code: "SAVE20",
      percent: 20,
      expiresAt: new Date("2024-01-16T12:00:00Z"),
      used: false,
    };

    expect(() => validateCoupon(coupon)).not.toThrow();
  });

  it("만료된 쿠폰은 에러를 던진다", () => {
    const coupon: Coupon = {
      code: "OLD",
      percent: 20,
      expiresAt: new Date("2024-01-14T12:00:00Z"),
      used: false,
    };

    expect(() => validateCoupon(coupon)).toThrow(CouponError);
  });

  it("이미 사용된 쿠폰은 에러를 던진다", () => {
    const coupon: Coupon = {
      code: "USED",
      percent: 20,
      expiresAt: new Date("2024-01-16T12:00:00Z"),
      used: true,
    };

    expect(() => validateCoupon(coupon)).toThrow(CouponError);
  });

  it("만료 시각이 정확히 현재 시각과 같으면 유효하다", () => {
    const coupon: Coupon = {
      code: "BOUNDARY",
      percent: 10,
      expiresAt: new Date(NOW),
      used: false,
    };

    expect(() => validateCoupon(coupon)).not.toThrow();
  });

  it("만료되고 사용된 쿠폰은 만료 에러를 우선 던진다", () => {
    const coupon: Coupon = {
      code: "BOTH",
      percent: 10,
      expiresAt: new Date("2024-01-14T12:00:00Z"),
      used: true,
    };

    const err = getCouponError(() => validateCoupon(coupon));
    expect(err.code).toBe("COUPON_EXPIRED");
  });
});

function getCouponError(fn: () => void): CouponError {
  try {
    fn();
    throw new Error("Expected CouponError to be thrown");
  } catch (e) {
    if (e instanceof CouponError) return e;
    throw e;
  }
}
