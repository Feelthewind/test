import { describe, it, expect } from "vitest";
import {
  applyDiscount,
  createOrder,
  ErrEmptyOrder,
  ErrInvalidQuantity,
  OrderItem,
} from "./order.js";

describe("createOrder", () => {
  it("총액을 올바르게 계산한다", () => {
    const items: OrderItem[] = [
      { productId: "A", name: "상품A", price: 10000, quantity: 2 },
      { productId: "B", name: "상품B", price: 5000, quantity: 1 },
    ];

    const order = createOrder("user-123", items);

    expect(order.totalAmount).toBe(25000);
    expect(order.finalAmount).toBe(25000);
    expect(order.status).toBe("PENDING");
    expect(order.id).toBeDefined();
    expect(order.userId).toBe("user-123");
  });

  it("빈 아이템이면 에러를 던진다", () => {
    expect(() => createOrder("user-123", [])).toThrow(ErrEmptyOrder);
  });

  it("수량이 0이면 에러를 던진다", () => {
    const items: OrderItem[] = [
      { productId: "A", name: "상품A", price: 10000, quantity: 0 },
    ];

    expect(() => createOrder("user-123", items)).toThrow(ErrInvalidQuantity);
  });

  it("수량이 음수면 에러를 던진다", () => {
    const items: OrderItem[] = [
      { productId: "A", name: "상품A", price: 10000, quantity: -1 },
    ];

    expect(() => createOrder("user-123", items)).toThrow(ErrInvalidQuantity);
  });
});

describe("applyDiscount", () => {
  it("할인을 적용한다", () => {
    const items: OrderItem[] = [
      { productId: "A", name: "상품A", price: 10000, quantity: 1 },
    ];
    const order = createOrder("user-123", items);

    const discounted = applyDiscount(order, 20);

    expect(discounted.discount).toBe(20);
    expect(discounted.finalAmount).toBe(8000);
    expect(discounted.totalAmount).toBe(10000);
  });
});
