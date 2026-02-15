import { Order } from '../domain/order.js';
import { Product } from '../domain/product.js';
import { Coupon } from '../domain/coupon.js';

export interface OrderRepository {
  save(order: Order): Promise<void>;
  findById(id: string): Promise<Order | null>;
  findByUserId(userId: string): Promise<Order[]>;
  update(order: Order): Promise<void>;
}

export interface ProductRepository {
  create(product: Product): Promise<void>;
  findById(id: string): Promise<Product | null>;
  checkStock(productId: string): Promise<number>;
  decreaseStock(productId: string, amount: number): Promise<void>;
}

export interface CouponRepository {
  create(coupon: Coupon): Promise<void>;
  findByCode(code: string): Promise<Coupon | null>;
  markUsed(code: string): Promise<void>;
}
