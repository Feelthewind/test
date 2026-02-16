import { EntityManager } from "@mikro-orm/postgresql";
import { Order, OrderItem, ErrOrderNotFound } from "./order.js";
import { OrderRepository } from "./order.repo.interface.js";
import { ErrCouponNotFound } from "../coupon/coupon.js";
import { CouponRepository } from "../coupon/coupon.repo.interface.js";

export class OrderService {
  constructor(
    private repo: OrderRepository,
    private couponRepo: CouponRepository,
    private em: EntityManager,
  ) {}

  async placeOrder(userId: string, items: OrderItem[]): Promise<Order> {
    const order = Order.create(userId, items);
    await this.repo.save(order);
    return order;
  }

  async placeOrderWithCoupon(userId: string, items: OrderItem[], couponCode: string): Promise<Order> {
    return this.em.transactional(async () => {
      const coupon = await this.couponRepo.findByCodeAndUserId(couponCode, userId);
      if (!coupon) {
        throw ErrCouponNotFound();
      }

      const order = Order.create(userId, items);
      coupon.use();
      order.applyDiscount(coupon.percent);

      await this.repo.save(order);
      return order;
    });
  }

  async getOrder(id: string): Promise<Order> {
    const order = await this.repo.findById(id);
    if (!order) {
      throw ErrOrderNotFound();
    }
    return order;
  }

  async getOrdersByUser(userId: string): Promise<Order[]> {
    return this.repo.findByUserId(userId);
  }

  async cancelOrder(id: string): Promise<void> {
    const order = await this.repo.findById(id);
    if (!order) {
      throw ErrOrderNotFound();
    }
    order.cancel();
    await this.repo.update(order);
  }
}
