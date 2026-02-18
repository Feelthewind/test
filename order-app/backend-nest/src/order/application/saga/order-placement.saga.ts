import { Injectable, Inject, Logger, OnModuleInit } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { OrderPlacedEvent } from "../../domain/events/order-placed.event.js";
import { ORDER_REPOSITORY, OrderRepository } from "../../port/order.repo.interface.js";
import { ErrOrderNotFound } from "../../domain/order.errors.js";
import { STOCK_DECREASER, StockDecreaser } from "../../../shared/port/stock-decreaser.port.js";
import { STOCK_RESTORER, StockRestorer } from "../../../shared/port/stock-restorer.port.js";
import { COUPON_USER, CouponUser } from "../../../shared/port/coupon-user.port.js";
import { COUPON_RESTORER, CouponRestorer } from "../../../shared/port/coupon-restorer.port.js";

@Injectable()
export class OrderPlacementSaga implements OnModuleInit {
  private readonly logger = new Logger(OrderPlacementSaga.name);

  constructor(
    @Inject(STOCK_DECREASER) private readonly stockDecreaser: StockDecreaser,
    @Inject(STOCK_RESTORER) private readonly stockRestorer: StockRestorer,
    @Inject(COUPON_USER) private readonly couponUser: CouponUser,
    @Inject(COUPON_RESTORER) private readonly couponRestorer: CouponRestorer,
    @Inject(ORDER_REPOSITORY) private readonly orderRepo: OrderRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  onModuleInit(): void {
    this.eventEmitter.on("order.placed", (event: OrderPlacedEvent) => this.handle(event));
  }

  async handle(event: OrderPlacedEvent): Promise<void> {
    const decreasedProducts: { productId: string; quantity: number }[] = [];
    let couponUsed = false;

    try {
      for (const item of event.items) {
        await this.stockDecreaser.decreaseStock(item.productId, item.quantity);
        decreasedProducts.push({ productId: item.productId, quantity: item.quantity });
      }

      if (event.couponCode) {
        const percent = await this.couponUser.useCoupon(event.couponCode, event.userId);
        couponUsed = true;
        await this.applyDiscountAndConfirm(event.orderId, percent);
      } else {
        await this.confirmOrder(event.orderId);
      }
    } catch (error) {
      await this.compensate(decreasedProducts, couponUsed ? { code: event.couponCode!, userId: event.userId } : null);
      await this.failOrder(event.orderId);
      throw error;
    }
  }

  private async compensate(
    decreasedProducts: { productId: string; quantity: number }[],
    usedCoupon: { code: string; userId: string } | null,
  ): Promise<void> {
    for (const item of decreasedProducts) {
      try {
        await this.stockRestorer.restoreStock(item.productId, item.quantity);
      } catch (compensationError) {
        this.logger.error(
          `Failed to restore stock for product ${item.productId} (qty: ${item.quantity})`,
          compensationError instanceof Error ? compensationError.stack : compensationError,
        );
      }
    }

    if (usedCoupon) {
      try {
        await this.couponRestorer.restoreCoupon(usedCoupon.code, usedCoupon.userId);
      } catch (compensationError) {
        this.logger.error(
          `Failed to restore coupon ${usedCoupon.code} for user ${usedCoupon.userId}`,
          compensationError instanceof Error ? compensationError.stack : compensationError,
        );
      }
    }
  }

  private async confirmOrder(orderId: string): Promise<void> {
    const order = await this.orderRepo.findById(orderId);
    if (!order) throw ErrOrderNotFound();
    order.confirm();
    await this.orderRepo.update(order);
    this.logger.log(`Order ${orderId} confirmed`);
  }

  private async applyDiscountAndConfirm(orderId: string, percent: number): Promise<void> {
    const order = await this.orderRepo.findById(orderId);
    if (!order) throw ErrOrderNotFound();
    order.applyDiscount(percent);
    order.confirm();
    await this.orderRepo.update(order);
    this.logger.log(`Order ${orderId} confirmed with ${percent}% discount`);
  }

  private async failOrder(orderId: string): Promise<void> {
    try {
      const order = await this.orderRepo.findById(orderId);
      if (!order) throw ErrOrderNotFound();
      order.fail();
      await this.orderRepo.update(order);
      this.logger.warn(`Order ${orderId} failed`);
    } catch (failError) {
      this.logger.error(
        `Failed to mark order ${orderId} as FAILED`,
        failError instanceof Error ? failError.stack : failError,
      );
    }
  }
}
