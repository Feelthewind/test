import pg from "pg";
import { Product } from "./product.js";
import { ProductRepository } from "./product.repo.interface.js";

export class PostgresProductRepository implements ProductRepository {
  constructor(private pool: pg.Pool) {}

  async create(product: Product): Promise<void> {
    await this.pool.query(
      "INSERT INTO products (id, name, price, stock) VALUES ($1, $2, $3, $4)",
      [product.id, product.name, product.price, product.stock]
    );
  }

  async findById(id: string): Promise<Product | null> {
    const result = await this.pool.query(
      "SELECT id, name, price, stock FROM products WHERE id = $1",
      [id]
    );
    if (result.rows.length === 0) {
      return null;
    }
    const row = result.rows[0];
    return {
      id: row.id,
      name: row.name,
      price: row.price,
      stock: row.stock,
    };
  }

  async update(product: Product): Promise<void> {
    await this.pool.query(
      "UPDATE products SET name = $1, price = $2, stock = $3 WHERE id = $4",
      [product.name, product.price, product.stock, product.id]
    );
  }
}
