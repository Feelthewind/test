import { describe, it, expect, vi, beforeEach } from "vitest";
import { OrderPlacementSaga } from "./order-placement.saga.js";
import { OrderPlacedEvent } from "../../domain/events/order-placed.event.js";
import { Order } from "../../domain/order.js";

function createPendingOrder(id: string): Order {
  return new Order(id, "user-1", [], 10000, 0, 10000, "PENDING", new Date());
}

describe("OrderPlacementSaga", () => {
  const mockStockDecreaser = { decreaseStock: vi.fn() };
  const mockStockRestorer = { restoreStock: vi.fn() };
  const mockCouponUser = { useCoupon: vi.fn() };
  const mockCouponRestorer = { restoreCoupon: vi.fn() };

  const orders = new Map<string, Order>();
  const mockOrderRepo = {
    create: vi.fn(),
    findById: vi.fn((id: string) => Promise.resolve(orders.get(id) ?? null)),
    findByUserId: vi.fn(),
    update: vi.fn(),
  };
  const mockEventEmitter = { on: vi.fn() };

  let saga: OrderPlacementSaga;

  beforeEach(() => {
    vi.clearAllMocks();
    orders.clear();
    orders.set("order-1", createPendingOrder("order-1"));
    saga = new OrderPlacementSaga(
      mockStockDecreaser,
      mockStockRestorer,
      mockCouponUser,
      mockCouponRestorer,
      mockOrderRepo,
      mockEventEmitter as any,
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
    const order = orders.get("order-1")!;
    expect(order.status).toBe("CONFIRMED");
    expect(mockOrderRepo.update).toHaveBeenCalled();
  });

  it("applies coupon discount and confirms order", async () => {
    mockCouponUser.useCoupon.mockResolvedValue(20);

    const event = new OrderPlacedEvent("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ], "COUPON20");

    await saga.handle(event);

    expect(mockCouponUser.useCoupon).toHaveBeenCalledWith("COUPON20", "user-1");
    const order = orders.get("order-1")!;
    expect(order.discount).toBe(20);
    expect(order.status).toBe("CONFIRMED");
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
    const order = orders.get("order-1")!;
    expect(order.status).toBe("FAILED");
  });

  it("compensates stock and fails order on coupon error", async () => {
    mockCouponUser.useCoupon.mockRejectedValue(new Error("Coupon not found"));

    const event = new OrderPlacedEvent("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ], "INVALID");

    await expect(saga.handle(event)).rejects.toThrow("Coupon not found");

    expect(mockStockRestorer.restoreStock).toHaveBeenCalledWith("p1", 1);
    expect(mockCouponRestorer.restoreCoupon).not.toHaveBeenCalled();
    const order = orders.get("order-1")!;
    expect(order.status).toBe("FAILED");
  });

  it("restores coupon when applyDiscountAndConfirm fails after coupon used", async () => {
    mockCouponUser.useCoupon.mockResolvedValue(20);
    // findById returns null to simulate applyDiscountAndConfirm failure
    orders.delete("order-1");

    const event = new OrderPlacedEvent("order-1", "user-1", [
      { productId: "p1", name: "A", price: 100, quantity: 1 },
    ], "COUPON20");

    await expect(saga.handle(event)).rejects.toThrow();

    expect(mockCouponRestorer.restoreCoupon).toHaveBeenCalledWith("COUPON20", "user-1");
    expect(mockStockRestorer.restoreStock).toHaveBeenCalledWith("p1", 1);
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

    const order = orders.get("order-1")!;
    expect(order.status).toBe("FAILED");
  });

  it("registers event handler on module init", () => {
    saga.onModuleInit();
    expect(mockEventEmitter.on).toHaveBeenCalledWith("order.placed", expect.any(Function));
  });
});
