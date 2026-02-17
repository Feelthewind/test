import { Order } from "../domain/order.js";

export const ORDER_REPOSITORY = Symbol("ORDER_REPOSITORY");

/** Repository port for the Order aggregate. */
export interface OrderRepository {
  create(order: Order): Promise<void>;
  findById(id: string): Promise<Order | null>;
  findByUserId(userId: string): Promise<Order[]>;
  update(order: Order): Promise<void>;
}
