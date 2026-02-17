import { DomainEvent } from "../../../shared/domain/domain-event.js";
import { OrderItem } from "../order.js";

export class OrderPlacedEvent implements DomainEvent {
  readonly eventName = "order.placed";
  readonly occurredAt = new Date();

  constructor(
    public readonly orderId: string,
    public readonly userId: string,
    public readonly items: readonly OrderItem[],
    public readonly couponCode?: string,
  ) {}
}
