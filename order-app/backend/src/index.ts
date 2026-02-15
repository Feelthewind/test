import express from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import { PostgresOrderRepository } from './repository/order.repo.js';
import { PostgresProductRepository } from './repository/product.repo.js';
import { PostgresCouponRepository } from './repository/coupon.repo.js';
import { OrderService } from './service/order.service.js';
import { createOrderController } from './controller/order.controller.js';

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  user: 'dev',
  password: 'dev',
  database: 'orderdb',
});

const orderRepo = new PostgresOrderRepository(pool);
const productRepo = new PostgresProductRepository(pool);
const couponRepo = new PostgresCouponRepository(pool);
const orderService = new OrderService(orderRepo, productRepo, couponRepo);

const app = express();
app.use(cors());
app.use(express.json());
app.use(createOrderController(orderService));

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
