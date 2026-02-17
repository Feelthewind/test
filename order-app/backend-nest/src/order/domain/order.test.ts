import { describe, it, expect } from "vitest";
import { Order, OrderItem } from "./order.js";
import { OrderPlacedEvent } from "./events/order-placed.event.js";
import { readFileSync } from "fs";

const spec = JSON.parse(
  readFileSync("../backend/domain-spec/order.spec.json", "utf-8"),
);

describe("Order.create", () => {
  for (const c of spec.create) {
    it(c.name, () => {
      const items: OrderItem[] = (c.input.items || []).map((i: any) => ({
        productId: i.productId,
        name: i.name,
        price: i.price,
        quantity: i.quantity,
      }));

      if (!c.expected.ok) {
        expect(() => Order.create("id", "user", items)).toThrow();
      } else {
        const order = Order.create("id", "user", items);
        expect(order.totalAmount).toBe(c.expected.totalAmount);
        expect(order.finalAmount).toBe(c.expected.finalAmount);
        expect(order.discount).toBe(c.expected.discount);
        expect(order.status).toBe(c.expected.status);
      }
    });
  }
});

describe("Order.applyDiscount", () => {
  for (const c of spec.applyDiscount) {
    it(c.name, () => {
      // Create an order with the specified totalAmount using a single item
      const items: OrderItem[] = [
        { productId: "p1", name: "item", price: c.input.totalAmount, quantity: 1 },
      ];
      const order = Order.create("id", "user", items);

      if (!c.expected.ok) {
        expect(() => order.applyDiscount(c.input.discount)).toThrow();
      } else {
        order.applyDiscount(c.input.discount);
        expect(order.discount).toBe(c.expected.discount);
        expect(order.finalAmount).toBe(c.expected.finalAmount);
      }
    });
  }
});

describe("Order.cancel", () => {
  for (const c of spec.cancel) {
    it(c.name, () => {
      const items: OrderItem[] = [{ productId: "p1", name: "A", price: 100, quantity: 1 }];
      const order = Order.create("id", "user", items);
      // Must confirm before cancelling (cancel requires CONFIRMED status)
      order.confirm();
      if (c.input.alreadyCancelled) {
        order.cancel();
      }
      // cancel is idempotent — calling again on a cancelled order is a no-op
      order.cancel();
      expect(order.status).toBe("CANCELLED");
    });
  }
});

describe("Order domain events", () => {
  it("emits OrderPlacedEvent on create", () => {
    const order = Order.create("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 2 },
    ]);
    const events = order.pullDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(OrderPlacedEvent);
    const event = events[0] as OrderPlacedEvent;
    expect(event.orderId).toBe("order-1");
    expect(event.userId).toBe("user-1");
    expect(event.items).toHaveLength(1);
  });

  it("emits OrderPlacedEvent with couponCode", () => {
    const order = Order.create("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ], "COUPON10");
    const events = order.pullDomainEvents();
    const event = events[0] as OrderPlacedEvent;
    expect(event.couponCode).toBe("COUPON10");
  });

  it("pulling events clears the list", () => {
    const order = Order.create("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ]);
    order.pullDomainEvents();
    expect(order.pullDomainEvents()).toHaveLength(0);
  });
});

describe("Order.confirm / Order.fail", () => {
  it("confirm sets status to CONFIRMED", () => {
    const order = Order.create("id", "user", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ]);
    order.confirm();
    expect(order.status).toBe("CONFIRMED");
  });

  it("fail sets status to FAILED", () => {
    const order = Order.create("id", "user", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ]);
    order.fail();
    expect(order.status).toBe("FAILED");
  });

  it("cannot confirm a non-PENDING order", () => {
    const order = Order.create("id", "user", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ]);
    order.confirm();
    expect(() => order.confirm()).toThrow();
  });

  it("cannot fail a non-PENDING order", () => {
    const order = Order.create("id", "user", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ]);
    order.confirm();
    expect(() => order.fail()).toThrow();
  });

  it("cannot cancel a PENDING order", () => {
    const order = Order.create("id", "user", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ]);
    expect(() => order.cancel()).toThrow();
  });

  it("cancel is idempotent for CANCELLED order", () => {
    const order = Order.create("id", "user", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ]);
    order.confirm();
    order.cancel();
    order.cancel(); // should not throw
    expect(order.status).toBe("CANCELLED");
  });
});
