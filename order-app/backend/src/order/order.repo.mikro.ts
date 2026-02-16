import { EntityManager } from "@mikro-orm/postgresql";
import { Order } from "./order.js";
import { OrderRepository } from "./order.repo.interface.js";
import { OrderSchema } from "./order.entity.js";

export class MikroOrderRepository implements OrderRepository {
  constructor(private em: EntityManager) {}

  async save(order: Order): Promise<void> {
    const entity = this.em.create(OrderSchema, order);
    await this.em.persistAndFlush(entity);
  }

  async findById(id: string): Promise<Order | null> {
    return this.em.findOne(OrderSchema, { id });
  }

  async findByUserId(userId: string): Promise<Order[]> {
    return this.em.find(OrderSchema, { userId });
  }

  async update(order: Order): Promise<void> {
    const entity = await this.em.findOneOrFail(OrderSchema, { id: order.id });
    this.em.assign(entity, order);
    await this.em.flush();
  }
}
