import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { Coupon } from "./coupon.js";

describe("Coupon properties", () => {
  it("만료 전 + 미사용 쿠폰은 항상 유효", () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date("2000-01-01"), max: new Date("2099-12-31"), noInvalidDate: true }),
        (now) => {
          const future = new Date(now.getTime() + 1);
          const coupon = new Coupon("id", "CODE", "user", 10, future, false);
          expect(() => coupon.validate(now)).not.toThrow();
        }
      )
    );
  });

  it("만료 후 쿠폰은 used 여부와 관계없이 COUPON_EXPIRED", () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date("2000-01-01"), max: new Date("2099-12-31"), noInvalidDate: true }),
        fc.boolean(),
        (now, used) => {
          const past = new Date(now.getTime() - 1);
          const coupon = new Coupon("id", "CODE", "user", 10, past, used);
          expect(() => coupon.validate(now)).toThrow(
            expect.objectContaining({ code: "COUPON_EXPIRED" })
          );
        }
      )
    );
  });

  it("미만료 + 사용된 쿠폰은 항상 COUPON_USED", () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date("2000-01-01"), max: new Date("2099-12-31"), noInvalidDate: true }),
        (now) => {
          const future = new Date(now.getTime() + 1);
          const coupon = new Coupon("id", "CODE", "user", 10, future, true);
          expect(() => coupon.validate(now)).toThrow(
            expect.objectContaining({ code: "COUPON_USED" })
          );
        }
      )
    );
  });
});
