import { EntityManager } from "@mikro-orm/postgresql";
import { Order } from "./order.js";
import { OrderRepository } from "./order.repo.interface.js";
import { OrderSchema } from "./order.entity.js";

export class MikroOrderRepository implements OrderRepository {
  constructor(private em: EntityManager) {}

  async create(order: Order): Promise<void> {
    const entity = this.em.create(OrderSchema, order);
    await this.em.persistAndFlush(entity);
  }

  async findById(id: string): Promise<Order | null> {
    return this.em.findOne(OrderSchema, { id });
  }

  async findByUserId(userId: string): Promise<Order[]> {
    return this.em.find(OrderSchema, { userId });
  }

  async update(): Promise<void> {
    await this.em.flush();
  }
}
