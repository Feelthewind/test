import { describe, it, expect } from "vitest";
import { Coupon } from "./coupon.js";
import { loadSpec } from "../test/load-spec.js";

const spec = loadSpec("coupon.spec.json");

function createCoupon(input: { expiresAt: string; used: boolean }): Coupon {
  return new Coupon("coupon-1", "TEST", "user-1", 10, new Date(input.expiresAt), input.used);
}

describe("validate", () => {
  for (const tc of spec.validate) {
    it(tc.name, () => {
      const coupon = createCoupon(tc.input);
      const now = new Date(tc.input.now);

      if (tc.expected.ok) {
        expect(() => coupon.validate(now)).not.toThrow();
      } else {
        expect(() => coupon.validate(now)).toThrow(
          expect.objectContaining({ code: tc.expected.error })
        );
      }
    });
  }
});

describe("use", () => {
  for (const tc of spec.use) {
    it(tc.name, () => {
      const coupon = createCoupon(tc.input);

      coupon.use();

      expect(coupon.used).toBe(tc.expected.used);
    });
  }
});
