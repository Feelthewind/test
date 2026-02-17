import { DomainEvent } from "../../../shared/domain/domain-event.js";
import { OrderItem } from "../order.js";

export class OrderCancelledEvent implements DomainEvent {
  readonly eventName = "order.cancelled";
  readonly occurredAt = new Date();

  constructor(
    public readonly orderId: string,
    public readonly items: readonly OrderItem[],
  ) {}
}
