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

export class Order {
  constructor(
    public id: string,
    public userId: string,
    public items: OrderItem[],
    public totalAmount: number,
    public discount: number,
    public finalAmount: number,
    public status: OrderStatus,
    public createdAt: Date,
  ) {}

  static create(userId: string, items: OrderItem[]): Order {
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

    return new Order(
      uuid(),
      userId,
      items.map((item) => ({ ...item })),
      totalAmount,
      0,
      totalAmount,
      "PENDING",
      new Date(),
    );
  }

  applyDiscount(discount: number): void {
    if (discount < 0 || discount > 100) {
      throw ErrInvalidDiscount();
    }

    this.discount = discount;
    this.finalAmount = Math.floor(this.totalAmount * (1 - discount / 100));
  }

  cancel(): void {
    this.status = "CANCELLED";
  }
}
