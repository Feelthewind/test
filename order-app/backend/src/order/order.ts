import { AppError } from "../error.js";
import { AggregateRoot } from "../shared/domain/aggregate-root.js";

export class OrderError extends AppError {}

export const ErrEmptyOrder = () =>
  new OrderError("Order must have at least one item", "EMPTY_ORDER");
export const ErrInvalidQuantity = () =>
  new OrderError("Quantity must be greater than 0", "INVALID_QUANTITY");
export const ErrInvalidDiscount = () =>
  new OrderError("Discount must be between 0 and 100", "INVALID_DISCOUNT");
export const ErrOrderNotFound = () =>
  new OrderError("Order not found", "ORDER_NOT_FOUND");

export type OrderStatus = "PENDING" | "CONFIRMED" | "CANCELLED";

export interface OrderItem {
  readonly productId: string;
  readonly name: string;
  readonly price: number;
  readonly quantity: number;
}

export class Order extends AggregateRoot {
  constructor(
    public id: string,
    public userId: string,
    public items: OrderItem[],
    public totalAmount: number,
    public discount: number,
    public finalAmount: number,
    public status: OrderStatus,
    public createdAt: Date,
    public couponCode?: string,
  ) {
    super();
  }

  static create(id: string, userId: string, items: OrderItem[], couponCode?: string): Order {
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
      id,
      userId,
      items.map((item) => ({ ...item })),
      totalAmount,
      0,
      totalAmount,
      "PENDING",
      new Date(),
      couponCode,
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
