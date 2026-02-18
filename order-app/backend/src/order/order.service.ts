import { v4 as uuid } from "uuid";
import { Order, OrderItem, ErrOrderNotFound } from "./order.js";
import { OrderRepository } from "./order.repo.interface.js";
import { ProductInfoReader } from "../shared/port/product-info-reader.port.js";
import { StockDecreaser } from "../shared/port/stock-decreaser.port.js";
import { CouponUser } from "../shared/port/coupon-user.port.js";
import { TransactionManager } from "../transaction.js";

export interface OrderItemInput {
  productId: string;
  quantity: number;
}

export class OrderService {
  constructor(
    private repo: OrderRepository,
    private productInfoReader: ProductInfoReader,
    private stockDecreaser: StockDecreaser,
    private couponUser: CouponUser,
    private txManager: TransactionManager,
  ) {}

  async placeOrder(userId: string, items: OrderItemInput[], couponCode?: string): Promise<Order> {
    return this.txManager.transactional(async () => {
      const orderItems = await this.resolveItems(items);
      const order = Order.create(uuid(), userId, orderItems, couponCode);

      if (couponCode) {
        const percent = await this.couponUser.useCoupon(couponCode, userId);
        order.applyDiscount(percent);
      }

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
      const productInfo = await this.productInfoReader.readProduct(item.productId);
      await this.stockDecreaser.decreaseStock(item.productId, item.quantity);
      orderItems.push({
        productId: productInfo.id,
        name: productInfo.name,
        price: productInfo.price,
        quantity: item.quantity,
      });
    }
    return orderItems;
  }
}
