import { Injectable, Inject } from "@nestjs/common";
import { EntityManager } from "@mikro-orm/postgresql";
import { v4 as uuid } from "uuid";
import { Order, OrderItem } from "../domain/order.js";
import { ErrOrderNotFound } from "../domain/order.errors.js";
import { ORDER_REPOSITORY, OrderRepository } from "../port/order.repo.interface.js";
import { PRODUCT_INFO_READER, ProductInfoReader } from "../../shared/port/product-info-reader.port.js";
import { OrderPlacedEvent } from "../domain/events/order-placed.event.js";
import { OrderPlacementSaga } from "./saga/order-placement.saga.js";

export interface OrderItemInput {
  productId: string;
  quantity: number;
}

@Injectable()
export class OrderService {
  constructor(
    @Inject(ORDER_REPOSITORY) private repo: OrderRepository,
    @Inject(PRODUCT_INFO_READER) private productInfoReader: ProductInfoReader,
    private saga: OrderPlacementSaga,
    private em: EntityManager,
  ) {}

  async placeOrder(userId: string, items: OrderItemInput[], couponCode?: string): Promise<Order> {
    const orderItems = await this.resolveItems(items);
    const order = Order.create(uuid(), userId, orderItems, couponCode);

    await this.repo.create(order);

    const events = order.pullDomainEvents();
    for (const event of events) {
      if (event instanceof OrderPlacedEvent) {
        await this.saga.handle(event);
      }
    }

    // Clear identity map cache and re-read to get the updated state
    this.em.clear();
    const updated = await this.repo.findById(order.id);
    return updated!;
  }

  async getOrder(id: string): Promise<Order> {
    const order = await this.repo.findById(id);
    if (!order) {
      throw ErrOrderNotFound();
    }
    return order;
  }

  async getOrdersByUser(userId: string): Promise<Order[]> {
    return this.repo.findByUserId(userId);
  }

  async cancelOrder(id: string): Promise<void> {
    const order = await this.repo.findById(id);
    if (!order) {
      throw ErrOrderNotFound();
    }
    order.cancel();
    await this.repo.update();
  }

  private async resolveItems(items: OrderItemInput[]): Promise<OrderItem[]> {
    const orderItems: OrderItem[] = [];
    for (const item of items) {
      const productInfo = await this.productInfoReader.readProduct(item.productId);
      orderItems.push({
        productId: productInfo.id,
        name: productInfo.name,
        price: productInfo.price,
        quantity: item.quantity,
      });
    }
    return orderItems;
  }
}
