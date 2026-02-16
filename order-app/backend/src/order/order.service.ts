import { v4 as uuid } from "uuid";
import { EntityManager } from "@mikro-orm/postgresql";
import { Order, OrderItem, ErrOrderNotFound } from "./order.js";
import { OrderRepository } from "./order.repo.interface.js";
import { ErrCouponNotFound } from "../coupon/coupon.js";
import { CouponRepository } from "../coupon/coupon.repo.interface.js";
import { ErrProductNotFound } from "../product/product.js";
import { ProductRepository } from "../product/product.repo.interface.js";

export interface OrderItemInput {
  productId: string;
  quantity: number;
}

export class OrderService {
  constructor(
    private repo: OrderRepository,
    private productRepo: ProductRepository,
    private couponRepo: CouponRepository,
    private em: EntityManager,
  ) {}

  async placeOrder(userId: string, items: OrderItemInput[]): Promise<Order> {
    return this.em.transactional(async () => {
      const orderItems = await this.resolveItems(items);
      const order = Order.create(uuid(), userId, orderItems);
      await this.repo.create(order);
      return order;
    });
  }

  async placeOrderWithCoupon(userId: string, items: OrderItemInput[], couponCode: string): Promise<Order> {
    return this.em.transactional(async () => {
      const coupon = await this.couponRepo.findByCodeAndUserId(couponCode, userId);
      if (!coupon) {
        throw ErrCouponNotFound();
      }

      const orderItems = await this.resolveItems(items);
      const order = Order.create(uuid(), userId, orderItems);
      coupon.use();
      order.applyDiscount(coupon.percent);

      await this.repo.create(order);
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
    await this.repo.update();
  }

  private async resolveItems(items: OrderItemInput[]): Promise<OrderItem[]> {
    const orderItems: OrderItem[] = [];
    for (const item of items) {
      const product = await this.productRepo.findById(item.productId);
      if (!product) {
        throw ErrProductNotFound();
      }
      product.decreaseStock(item.quantity);
      orderItems.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: item.quantity,
      });
    }
    return orderItems;
  }
}
