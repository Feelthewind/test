import { describe, it, expect } from "vitest";
import { Product } from "./product.js";
import { loadSpec } from "../test/load-spec.js";

const spec = loadSpec("product.spec.json");

describe("decreaseStock", () => {
  for (const tc of spec.decreaseStock) {
    it(tc.name, () => {
      const product = new Product("test-id", "테스트", 10000, tc.input.stock);

      if (tc.expected.ok) {
        product.decreaseStock(tc.input.amount);
        expect(product.stock).toBe(tc.expected.stock);
      } else {
        expect(() => product.decreaseStock(tc.input.amount)).toThrow(
          expect.objectContaining({ code: tc.expected.error })
        );
      }
    });
  }
});
