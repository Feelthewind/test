import { v4 as uuid } from "uuid";

export class DomainError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

export const ErrEmptyOrder = new DomainError(
  "Order must have at least one item",
  "EMPTY_ORDER"
);
export const ErrInvalidQuantity = new DomainError(
  "Quantity must be greater than 0",
  "INVALID_QUANTITY"
);

export type OrderStatus = "PENDING" | "CONFIRMED" | "CANCELLED";

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  totalAmount: number;
  discount: number;
  finalAmount: number;
  status: OrderStatus;
  createdAt: Date;
}

export function createOrder(userId: string, items: OrderItem[]): Order {
  if (items.length === 0) {
    throw ErrEmptyOrder;
  }

  for (const item of items) {
    if (item.quantity <= 0) {
      throw ErrInvalidQuantity;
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

export function applyDiscount(order: Order, percent: number): Order {
  throw new Error("Not implemented");
}
