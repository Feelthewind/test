import { AggregateRoot } from "../../shared/domain/aggregate-root.js";
import { ErrEmptyOrder, ErrInvalidQuantity, ErrInvalidDiscount, ErrInvalidOrderStatus } from "./order.errors.js";
import { OrderPlacedEvent } from "./events/order-placed.event.js";

export type OrderStatus = "PENDING" | "CONFIRMED" | "FAILED" | "CANCELLED";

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
      0,
    );

    const order = new Order(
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

    order.addDomainEvent(new OrderPlacedEvent(order.id, order.userId, order.items, order.couponCode));

    return order;
  }

  applyDiscount(discount: number): void {
    if (discount < 0 || discount > 100) {
      throw ErrInvalidDiscount();
    }

    this.discount = discount;
    this.finalAmount = Math.floor(this.totalAmount * (1 - discount / 100));
  }

  confirm(): void {
    if (this.status !== "PENDING") {
      throw ErrInvalidOrderStatus(this.status, "CONFIRMED");
    }
    this.status = "CONFIRMED";
  }

  fail(): void {
    if (this.status !== "PENDING") {
      throw ErrInvalidOrderStatus(this.status, "FAILED");
    }
    this.status = "FAILED";
  }

  cancel(): void {
    if (this.status === "CANCELLED") {
      return; // idempotent
    }
    if (this.status !== "CONFIRMED") {
      throw ErrInvalidOrderStatus(this.status, "CANCELLED");
    }
    this.status = "CANCELLED";
  }
}
