import { describe, it, expect } from "vitest";
import { Order, OrderItem } from "./order.js";
import { loadSpec } from "../test/load-spec.js";

const spec = loadSpec("order.spec.json");

describe("Order.create", () => {
  for (const tc of spec.create) {
    it(tc.name, () => {
      if (tc.expected.ok) {
        const order = Order.create("order-1", "user-1", tc.input.items);
        expect(order.totalAmount).toBe(tc.expected.totalAmount);
        expect(order.finalAmount).toBe(tc.expected.finalAmount);
        expect(order.discount).toBe(tc.expected.discount);
        expect(order.status).toBe(tc.expected.status);
      } else {
        expect(() => Order.create("order-1", "user-1", tc.input.items)).toThrow(
          expect.objectContaining({ code: tc.expected.error })
        );
      }
    });
  }
});

describe("applyDiscount", () => {
  for (const tc of spec.applyDiscount) {
    it(tc.name, () => {
      const order = Order.create("order-1", "user-1", [
        { productId: "A", name: "상품", price: tc.input.totalAmount, quantity: 1 },
      ]);

      if (tc.expected.ok) {
        order.applyDiscount(tc.input.discount);
        expect(order.discount).toBe(tc.expected.discount);
        expect(order.finalAmount).toBe(tc.expected.finalAmount);
      } else {
        expect(() => order.applyDiscount(tc.input.discount)).toThrow(
          expect.objectContaining({ code: tc.expected.error })
        );
      }
    });
  }
});

describe("cancel", () => {
  for (const tc of spec.cancel) {
    it(tc.name, () => {
      const order = Order.create("order-1", "user-1", [
        { productId: "A", name: "상품", price: 10000, quantity: 1 },
      ]);

      if (tc.input.alreadyCancelled) {
        order.cancel();
      }

      order.cancel();

      expect(order.status).toBe(tc.expected.status);
    });
  }
});
