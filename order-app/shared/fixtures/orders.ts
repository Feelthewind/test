import { productA, productB } from "./products";

export const orderItems = [
  { productId: productA.id, name: productA.name, price: productA.price, quantity: 2 },
  { productId: productB.id, name: productB.name, price: productB.price, quantity: 1 },
];

export const placeOrderResponse = {
  id: "order-1",
  userId: "user-1",
  items: orderItems,
  totalAmount: 25000,
  discount: 0,
  finalAmount: 25000,
  status: "PENDING" as const,
  createdAt: "2026-02-17T00:00:00.000Z",
};

export const placeOrderWithCouponResponse = {
  ...placeOrderResponse,
  id: "order-2",
  discount: 20,
  finalAmount: 20000,
};

export const cancelledOrderResponse = {
  ...placeOrderResponse,
  id: "order-3",
  status: "CANCELLED" as const,
};
