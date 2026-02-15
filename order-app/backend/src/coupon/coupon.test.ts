import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { validateCoupon, useCoupon, ErrCouponExpired, ErrCouponUsed, Coupon } from "./coupon.js";

function createCoupon(overrides?: Partial<Coupon>): Coupon {
  return {
    id: "coupon-1",
    code: "TEST",
    userId: "user-1",
    percent: 10,
    expiresAt: new Date("2099-01-01"),
    used: false,
    ...overrides,
  };
}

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
    const coupon = createCoupon();

    expect(() => validateCoupon(coupon)).not.toThrow();
  });

  it("만료된 쿠폰은 에러를 던진다", () => {
    const coupon = createCoupon({ expiresAt: new Date("2024-01-14") });

    expect(() => validateCoupon(coupon)).toThrow(ErrCouponExpired());
  });

  it("이미 사용된 쿠폰은 에러를 던진다", () => {
    const coupon = createCoupon({ used: true });

    expect(() => validateCoupon(coupon)).toThrow(ErrCouponUsed());
  });

  it("만료 시각이 정확히 현재 시각과 같으면 유효하다", () => {
    const coupon = createCoupon({ expiresAt: new Date(NOW) });

    expect(() => validateCoupon(coupon)).not.toThrow();
  });

  it("만료되고 사용된 쿠폰은 만료 에러를 우선 던진다", () => {
    const coupon = createCoupon({
      expiresAt: new Date("2024-01-14"),
      used: true,
    });

    expect(() => validateCoupon(coupon)).toThrow(ErrCouponExpired());
  });
});

describe("useCoupon", () => {
  it("미사용 쿠폰을 사용하면 used가 true인 쿠폰을 반환한다", () => {
    const coupon = createCoupon();

    const result = useCoupon(coupon);

    expect(result.used).toBe(true);
  });
});
