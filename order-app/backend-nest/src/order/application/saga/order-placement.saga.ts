import { Injectable, Inject } from "@nestjs/common";
import { EntityManager } from "@mikro-orm/postgresql";
import { OrderPlacedEvent } from "../../domain/events/order-placed.event.js";
import { OrderSchema } from "../../infrastructure/order.entity.js";
import { STOCK_DECREASER, StockDecreaser } from "../../../shared/port/stock-decreaser.port.js";
import { STOCK_RESTORER, StockRestorer } from "../../../shared/port/stock-restorer.port.js";
import { COUPON_USER, CouponUser } from "../../../shared/port/coupon-user.port.js";

@Injectable()
export class OrderPlacementSaga {
  constructor(
    @Inject(STOCK_DECREASER) private stockDecreaser: StockDecreaser,
    @Inject(STOCK_RESTORER) private stockRestorer: StockRestorer,
    @Inject(COUPON_USER) private couponUser: CouponUser,
    private em: EntityManager,
  ) {}

  async handle(event: OrderPlacedEvent): Promise<void> {
    const decreasedProducts: { productId: string; quantity: number }[] = [];

    try {
      for (const item of event.items) {
        await this.stockDecreaser.decreaseStock(item.productId, item.quantity);
        decreasedProducts.push({ productId: item.productId, quantity: item.quantity });
      }

      if (event.couponCode) {
        const percent = await this.couponUser.useCoupon(event.couponCode, event.userId);
        await this.applyDiscountAndConfirm(event.orderId, percent);
      } else {
        await this.confirmOrder(event.orderId);
      }
    } catch (error) {
      for (const item of decreasedProducts) {
        try {
          await this.stockRestorer.restoreStock(item.productId, item.quantity);
        } catch {
          // log compensation failure - best effort
        }
      }

      await this.failOrder(event.orderId);

      throw error;
    }
  }

  private async confirmOrder(orderId: string): Promise<void> {
    await this.em.transactional(async (txEm) => {
      const order = await txEm.findOneOrFail(OrderSchema, { id: orderId });
      order.confirm();
      await txEm.flush();
    });
  }

  private async applyDiscountAndConfirm(orderId: string, percent: number): Promise<void> {
    await this.em.transactional(async (txEm) => {
      const order = await txEm.findOneOrFail(OrderSchema, { id: orderId });
      order.applyDiscount(percent);
      order.confirm();
      await txEm.flush();
    });
  }

  private async failOrder(orderId: string): Promise<void> {
    try {
      await this.em.transactional(async (txEm) => {
        const order = await txEm.findOneOrFail(OrderSchema, { id: orderId });
        order.fail();
        await txEm.flush();
      });
    } catch {
      // log failure - best effort
    }
  }
}
