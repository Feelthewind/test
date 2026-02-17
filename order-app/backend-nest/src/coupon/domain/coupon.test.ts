import { describe, it, expect } from "vitest";
import { Coupon } from "./coupon.js";
import { readFileSync } from "fs";

const spec = JSON.parse(
  readFileSync("../backend/domain-spec/coupon.spec.json", "utf-8"),
);

describe("Coupon.validate", () => {
  for (const c of spec.validate) {
    it(c.name, () => {
      const coupon = new Coupon("id", "code", "user", 10, new Date(c.input.expiresAt), c.input.used);
      const now = new Date(c.input.now);
      if (!c.expected.ok) {
        expect(() => coupon.validate(now)).toThrow();
      } else {
        expect(() => coupon.validate(now)).not.toThrow();
      }
    });
  }
});

describe("Coupon.use", () => {
  for (const c of spec.use) {
    it(c.name, () => {
      const coupon = new Coupon("id", "code", "user", 10, new Date(c.input.expiresAt), c.input.used);
      coupon.use();
      expect(coupon.used).toBe(c.expected.used);
    });
  }
});
