import { v4 as uuid } from "uuid";

export class DomainError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

export const ErrEmptyOrder = () =>
  new DomainError("Order must have at least one item", "EMPTY_ORDER");
export const ErrInvalidQuantity = () =>
  new DomainError("Quantity must be greater than 0", "INVALID_QUANTITY");
export const ErrInvalidDiscount = () =>
  new DomainError("Discount must be between 0 and 100", "INVALID_DISCOUNT");
export const ErrOrderNotFound = () =>
  new DomainError("Order not found", "ORDER_NOT_FOUND");

export type OrderStatus = "PENDING" | "CONFIRMED" | "CANCELLED";

export interface OrderItem {
  readonly productId: string;
  readonly name: string;
  readonly price: number;
  readonly quantity: number;
}

export interface Order {
  readonly id: string;
  readonly userId: string;
  readonly items: readonly OrderItem[];
  readonly totalAmount: number;
  readonly discount: number;
  readonly finalAmount: number;
  readonly status: OrderStatus;
  readonly createdAt: Date;
}

export function createOrder(userId: string, items: OrderItem[]): Order {
  if (items.length === 0) {
    throw ErrEmptyOrder();
  }

  for (const item of items) {
    if (item.quantity <= 0) {
      throw ErrInvalidQuantity();
    }
  }

  const totalAmount = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return {
    id: uuid(),
    userId,
    items: items.map((item) => ({ ...item })),
    totalAmount,
    discount: 0,
    finalAmount: totalAmount,
    status: "PENDING",
    createdAt: new Date(),
  };
}

export function applyDiscount(order: Order, discount: number): Order {
  if (discount < 0 || discount > 100) {
    throw ErrInvalidDiscount();
  }

  return {
    ...order,
    discount,
    finalAmount: Math.floor(order.totalAmount * (1 - discount / 100)),
  };
}

export function cancelOrder(order: Order): Order {
  if (order.status === "CANCELLED") {
    return order;
  }

  return {
    ...order,
    status: "CANCELLED",
  };
}
