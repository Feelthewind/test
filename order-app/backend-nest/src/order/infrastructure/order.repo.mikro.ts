import { Injectable } from "@nestjs/common";
import { EntityManager } from "@mikro-orm/postgresql";
import { Order } from "../domain/order.js";
import { OrderRepository } from "../port/order.repo.interface.js";
import { OrderSchema } from "./order.entity.js";

@Injectable()
export class MikroOrderRepository implements OrderRepository {
  constructor(private readonly em: EntityManager) {}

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

  async update(_order: Order): Promise<void> {
    await this.em.flush();
  }
}
