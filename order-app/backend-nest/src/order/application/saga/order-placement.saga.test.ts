import { describe, it, expect, vi, beforeEach } from "vitest";
import { OrderPlacementSaga } from "./order-placement.saga.js";
import { OrderPlacedEvent } from "../../domain/events/order-placed.event.js";

describe("OrderPlacementSaga", () => {
  const mockStockDecreaser = { decreaseStock: vi.fn() };
  const mockStockRestorer = { restoreStock: vi.fn() };
  const mockCouponUser = { useCoupon: vi.fn() };

  let confirmedOrders: string[];
  let failedOrders: string[];
  let discountApplied: { orderId: string; percent: number }[];

  const mockEm = {
    transactional: vi.fn(async (fn: Function) => {
      const txEm = {
        findOneOrFail: vi.fn((_schema: any, filter: any) => {
          return {
            id: filter.id,
            confirm: () => { confirmedOrders.push(filter.id); },
            fail: () => { failedOrders.push(filter.id); },
            applyDiscount: (percent: number) => { discountApplied.push({ orderId: filter.id, percent }); },
          };
        }),
        flush: vi.fn(),
      };
      return fn(txEm);
    }),
  };

  let saga: OrderPlacementSaga;

  beforeEach(() => {
    vi.clearAllMocks();
    confirmedOrders = [];
    failedOrders = [];
    discountApplied = [];
    saga = new OrderPlacementSaga(
      mockStockDecreaser,
      mockStockRestorer,
      mockCouponUser,
      mockEm as any,
    );
  });

  it("decreases stock and confirms order on success", async () => {
    const event = new OrderPlacedEvent("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 2 },
      { productId: "p2", name: "B", price: 200, quantity: 1 },
    ]);

    await saga.handle(event);

    expect(mockStockDecreaser.decreaseStock).toHaveBeenCalledWith("p1", 2);
    expect(mockStockDecreaser.decreaseStock).toHaveBeenCalledWith("p2", 1);
    expect(confirmedOrders).toContain("order-1");
  });

  it("applies coupon discount and confirms order", async () => {
    mockCouponUser.useCoupon.mockResolvedValue(20);

    const event = new OrderPlacedEvent("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ], "COUPON20");

    await saga.handle(event);

    expect(mockCouponUser.useCoupon).toHaveBeenCalledWith("COUPON20", "user-1");
    expect(discountApplied).toEqual([{ orderId: "order-1", percent: 20 }]);
    expect(confirmedOrders).toContain("order-1");
  });

  it("compensates stock and fails order on stock decrease error", async () => {
    mockStockDecreaser.decreaseStock
      .mockResolvedValueOnce(undefined) // p1 succeeds
      .mockRejectedValueOnce(new Error("Out of stock")); // p2 fails

    const event = new OrderPlacedEvent("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 2 },
      { productId: "p2", name: "B", price: 200, quantity: 5 },
    ]);

    await expect(saga.handle(event)).rejects.toThrow("Out of stock");

    expect(mockStockRestorer.restoreStock).toHaveBeenCalledWith("p1", 2);
    expect(mockStockRestorer.restoreStock).not.toHaveBeenCalledWith("p2", 5);
    expect(failedOrders).toContain("order-1");
  });

  it("compensates stock and fails order on coupon error", async () => {
    mockCouponUser.useCoupon.mockRejectedValue(new Error("Coupon not found"));

    const event = new OrderPlacedEvent("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ], "INVALID");

    await expect(saga.handle(event)).rejects.toThrow("Coupon not found");

    expect(mockStockRestorer.restoreStock).toHaveBeenCalledWith("p1", 1);
    expect(failedOrders).toContain("order-1");
  });

  it("still fails order even if compensation fails", async () => {
    mockStockDecreaser.decreaseStock
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("Out of stock"));
    mockStockRestorer.restoreStock.mockRejectedValue(new Error("DB error"));

    const event = new OrderPlacedEvent("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 2 },
      { productId: "p2", name: "B", price: 200, quantity: 5 },
    ]);

    await expect(saga.handle(event)).rejects.toThrow("Out of stock");

    expect(failedOrders).toContain("order-1");
  });
});
