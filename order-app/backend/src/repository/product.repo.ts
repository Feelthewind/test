import { Pool } from 'pg';
import { Product } from '../domain/product.js';
import { ProductRepository } from './interfaces.js';

export class PostgresProductRepository implements ProductRepository {
  constructor(private pool: Pool) {}

  async create(product: Product): Promise<void> {
    await this.pool.query(
      'INSERT INTO products (id, name, price, stock) VALUES ($1, $2, $3, $4)',
      [product.id, product.name, product.price, product.stock]
    );
  }

  async findById(id: string): Promise<Product | null> {
    const result = await this.pool.query(
      'SELECT id, name, price, stock FROM products WHERE id = $1',
      [id]
    );
    if (result.rows.length === 0) return null;
    const row = result.rows[0];
    return { id: row.id, name: row.name, price: row.price, stock: row.stock };
  }

  async checkStock(productId: string): Promise<number> {
    const result = await this.pool.query(
      'SELECT stock FROM products WHERE id = $1',
      [productId]
    );
    if (result.rows.length === 0) return 0;
    return result.rows[0].stock;
  }

  async decreaseStock(productId: string, amount: number): Promise<void> {
    await this.pool.query(
      'UPDATE products SET stock = stock - $1 WHERE id = $2',
      [amount, productId]
    );
  }
}
