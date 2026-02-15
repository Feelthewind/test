import { describe, it, expect, beforeEach } from "vitest";
import { applyDiscount, cancelOrder, createOrder, OrderItem } from "./order.js";

describe("createOrder", () => {
  it("총액을 올바르게 계산한다", () => {
    const items: OrderItem[] = [
      { productId: "A", name: "상품A", price: 10000, quantity: 2 },
      { productId: "B", name: "상품B", price: 5000, quantity: 1 },
    ];

    const order = createOrder("user-123", items);

    expect(order.totalAmount).toBe(25000);
    expect(order.finalAmount).toBe(25000);
    expect(order.discount).toBe(0);
    expect(order.status).toBe("PENDING");
  });

  it("빈 아이템이면 EMPTY_ORDER 에러를 던진다", () => {
    expect(() => createOrder("user-123", [])).toThrow(
      expect.objectContaining({ code: "EMPTY_ORDER" })
    );
  });

  it("수량이 0이면 INVALID_QUANTITY 에러를 던진다", () => {
    const items: OrderItem[] = [
      { productId: "A", name: "상품A", price: 10000, quantity: 0 },
    ];

    expect(() => createOrder("user-123", items)).toThrow(
      expect.objectContaining({ code: "INVALID_QUANTITY" })
    );
  });

  it("수량이 음수면 INVALID_QUANTITY 에러를 던진다", () => {
    const items: OrderItem[] = [
      { productId: "A", name: "상품A", price: 10000, quantity: -1 },
    ];

    expect(() => createOrder("user-123", items)).toThrow(
      expect.objectContaining({ code: "INVALID_QUANTITY" })
    );
  });
});

describe("applyDiscount", () => {
  let order: ReturnType<typeof createOrder>;

  beforeEach(() => {
    order = createOrder("user-123", [
      { productId: "A", name: "상품A", price: 10000, quantity: 1 },
    ]);
  });

  it("할인율만큼 finalAmount가 줄어든다", () => {
    const discounted = applyDiscount(order, 20);

    expect(discounted.discount).toBe(20);
    expect(discounted.finalAmount).toBe(8000);
    expect(discounted.totalAmount).toBe(10000);
  });

  it("나누어 떨어지지 않으면 내림한다", () => {
    // 1001 * 0.67 = 670.67 → floor: 670, round: 671
    const odd = createOrder("user-123", [
      { productId: "A", name: "상품A", price: 1001, quantity: 1 },
    ]);

    const discounted = applyDiscount(odd, 33);

    expect(discounted.finalAmount).toBe(670);
  });

  it("0% 할인이면 finalAmount는 totalAmount와 같다", () => {
    const discounted = applyDiscount(order, 0);

    expect(discounted.finalAmount).toBe(order.totalAmount);
  });

  it("100% 할인이면 finalAmount는 0이다", () => {
    const discounted = applyDiscount(order, 100);

    expect(discounted.finalAmount).toBe(0);
  });

  it("할인율이 음수면 INVALID_DISCOUNT 에러를 던진다", () => {
    expect(() => applyDiscount(order, -1)).toThrow(
      expect.objectContaining({ code: "INVALID_DISCOUNT" })
    );
  });

  it("할인율이 100을 초과하면 INVALID_DISCOUNT 에러를 던진다", () => {
    expect(() => applyDiscount(order, 101)).toThrow(
      expect.objectContaining({ code: "INVALID_DISCOUNT" })
    );
  });
});

describe("cancelOrder", () => {
  let order: ReturnType<typeof createOrder>;

  beforeEach(() => {
    order = createOrder("user-123", [
      { productId: "A", name: "상품A", price: 10000, quantity: 1 },
    ]);
  });

  it("주문을 취소한다", () => {
    const cancelled = cancelOrder(order);

    expect(cancelled.status).toBe("CANCELLED");
  });

  it("이미 취소된 주문을 다시 취소하면 동일한 객체를 반환한다", () => {
    const cancelled = cancelOrder(order);
    const cancelledAgain = cancelOrder(cancelled);

    expect(cancelledAgain).toBe(cancelled);
  });
});
