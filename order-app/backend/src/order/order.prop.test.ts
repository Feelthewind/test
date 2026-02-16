import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { Order } from "./order.js";

const itemArb = fc.record({
  productId: fc.string({ minLength: 1 }),
  name: fc.string({ minLength: 1 }),
  price: fc.integer({ min: 0, max: 10_000_000 }),
  quantity: fc.integer({ min: 1, max: 1000 }),
});

const itemsArb = fc.array(itemArb, { minLength: 1, maxLength: 20 });

describe("Order.create properties", () => {
  it("totalAmount = sum(price * quantity)", () => {
    fc.assert(
      fc.property(itemsArb, (items) => {
        const order = Order.create("id", "user", items);
        const expected = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
        expect(order.totalAmount).toBe(expected);
      })
    );
  });

  it("생성 직후 finalAmount = totalAmount, discount = 0", () => {
    fc.assert(
      fc.property(itemsArb, (items) => {
        const order = Order.create("id", "user", items);
        expect(order.finalAmount).toBe(order.totalAmount);
        expect(order.discount).toBe(0);
      })
    );
  });

  it("totalAmount는 항상 0 이상", () => {
    fc.assert(
      fc.property(itemsArb, (items) => {
        const order = Order.create("id", "user", items);
        expect(order.totalAmount).toBeGreaterThanOrEqual(0);
      })
    );
  });
});

describe("applyDiscount properties", () => {
  it("0 ≤ finalAmount ≤ totalAmount", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.integer({ min: 0, max: 100 }),
        (totalAmount, discount) => {
          const order = Order.create("id", "user", [
            { productId: "A", name: "상품", price: totalAmount, quantity: 1 },
          ]);
          order.applyDiscount(discount);
          expect(order.finalAmount).toBeGreaterThanOrEqual(0);
          expect(order.finalAmount).toBeLessThanOrEqual(totalAmount);
        }
      )
    );
  });

  it("finalAmount = Math.floor(totalAmount * (1 - discount / 100))", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000_000 }),
        fc.integer({ min: 0, max: 100 }),
        (totalAmount, discount) => {
          const order = Order.create("id", "user", [
            { productId: "A", name: "상품", price: totalAmount, quantity: 1 },
          ]);
          order.applyDiscount(discount);
          const expected = Math.floor(totalAmount * (1 - discount / 100));
          expect(order.finalAmount).toBe(expected);
        }
      )
    );
  });

  it("discount 0이면 finalAmount 불변", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000_000 }),
        (totalAmount) => {
          const order = Order.create("id", "user", [
            { productId: "A", name: "상품", price: totalAmount, quantity: 1 },
          ]);
          order.applyDiscount(0);
          expect(order.finalAmount).toBe(totalAmount);
        }
      )
    );
  });

  it("discount 100이면 finalAmount = 0", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 10_000_000 }),
        (totalAmount) => {
          const order = Order.create("id", "user", [
            { productId: "A", name: "상품", price: totalAmount, quantity: 1 },
          ]);
          order.applyDiscount(100);
          expect(order.finalAmount).toBe(0);
        }
      )
    );
  });
});
