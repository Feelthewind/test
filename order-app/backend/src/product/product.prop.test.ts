import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { Product } from "./product.js";

describe("Product properties", () => {
  it("유효한 차감 후 재고 = 원래 재고 - 차감량", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        (stock, amount) => {
          fc.pre(amount <= stock);
          const product = new Product("id", "name", 10000, stock);
          product.decreaseStock(amount);
          expect(product.stock).toBe(stock - amount);
        }
      )
    );
  });

  it("유효한 차감 후 재고는 항상 0 이상", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 0, max: 1_000_000 }),
        (stock, amount) => {
          fc.pre(amount <= stock);
          const product = new Product("id", "name", 10000, stock);
          product.decreaseStock(amount);
          expect(product.stock).toBeGreaterThanOrEqual(0);
        }
      )
    );
  });

  it("재고 초과 차감은 항상 실패", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: 1, max: 1_000_000 }),
        (stock, extra) => {
          const amount = stock + extra;
          const product = new Product("id", "name", 10000, stock);
          expect(() => product.decreaseStock(amount)).toThrow(
            expect.objectContaining({ code: "OUT_OF_STOCK" })
          );
        }
      )
    );
  });

  it("음수 차감은 항상 실패", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1_000_000 }),
        fc.integer({ min: -1_000_000, max: -1 }),
        (stock, amount) => {
          const product = new Product("id", "name", 10000, stock);
          expect(() => product.decreaseStock(amount)).toThrow(
            expect.objectContaining({ code: "INVALID_AMOUNT" })
          );
        }
      )
    );
  });
});
