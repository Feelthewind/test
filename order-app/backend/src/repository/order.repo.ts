import { Pool } from 'pg';
import { Order, OrderItem, OrderStatus } from '../domain/order.js';
import { OrderRepository } from './interfaces.js';

export class PostgresOrderRepository implements OrderRepository {
  constructor(private pool: Pool) {}

  async save(order: Order): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      await client.query(
        `INSERT INTO orders (id, user_id, total_amount, discount, final_amount, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [order.id, order.userId, order.totalAmount, order.discount, order.finalAmount, order.status, order.createdAt]
      );

      for (const item of order.items) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, name, price, quantity)
           VALUES ($1, $2, $3, $4, $5)`,
          [order.id, item.productId, item.name, item.price, item.quantity]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async findById(id: string): Promise<Order | null> {
    const orderResult = await this.pool.query(
      'SELECT id, user_id, total_amount, discount, final_amount, status, created_at FROM orders WHERE id = $1',
      [id]
    );
    if (orderResult.rows.length === 0) return null;

    const row = orderResult.rows[0];

    const itemsResult = await this.pool.query(
      'SELECT product_id, name, price, quantity FROM order_items WHERE order_id = $1',
      [id]
    );

    const items: OrderItem[] = itemsResult.rows.map((r) => ({
      productId: r.product_id,
      name: r.name,
      price: r.price,
      quantity: r.quantity,
    }));

    return {
      id: row.id,
      userId: row.user_id,
      items,
      totalAmount: row.total_amount,
      discount: row.discount,
      finalAmount: row.final_amount,
      status: row.status as OrderStatus,
      createdAt: new Date(row.created_at),
    };
  }

  async findByUserId(userId: string): Promise<Order[]> {
    const orderResult = await this.pool.query(
      'SELECT id FROM orders WHERE user_id = $1',
      [userId]
    );

    const orders: Order[] = [];
    for (const row of orderResult.rows) {
      const order = await this.findById(row.id);
      if (order) orders.push(order);
    }
    return orders;
  }

  async update(order: Order): Promise<void> {
    await this.pool.query(
      `UPDATE orders SET status = $1, discount = $2, final_amount = $3 WHERE id = $4`,
      [order.status, order.discount, order.finalAmount, order.id]
    );
  }
}
