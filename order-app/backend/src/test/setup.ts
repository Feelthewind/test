import { Pool } from 'pg';

const poolConfig = {
  host: 'localhost',
  port: 5433,
  user: 'test',
  password: 'test',
  database: 'testdb',
};

export let testPool = new Pool(poolConfig);

export async function setupTestDB() {
  await testPool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id VARCHAR(50) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      price INTEGER NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS coupons (
      code VARCHAR(50) PRIMARY KEY,
      percent INTEGER NOT NULL,
      expires_at TIMESTAMP NOT NULL,
      used BOOLEAN DEFAULT FALSE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id VARCHAR(50) PRIMARY KEY,
      user_id VARCHAR(50) NOT NULL,
      total_amount INTEGER NOT NULL,
      discount INTEGER DEFAULT 0,
      final_amount INTEGER NOT NULL,
      status VARCHAR(20) NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id VARCHAR(50) REFERENCES orders(id) ON DELETE CASCADE,
      product_id VARCHAR(50) NOT NULL,
      name VARCHAR(255) NOT NULL,
      price INTEGER NOT NULL,
      quantity INTEGER NOT NULL
    );
  `);
}

export async function cleanupTestDB() {
  await testPool.query('TRUNCATE order_items, orders, products, coupons CASCADE');
}

export async function closeTestDB() {
  await testPool.end();
  testPool = new Pool(poolConfig);
}
