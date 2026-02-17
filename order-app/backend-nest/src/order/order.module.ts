import { Module } from "@nestjs/common";
import { ProductModule } from "../product/product.module.js";
import { CouponModule } from "../coupon/coupon.module.js";
import { OrderController } from "./interface/order.controller.js";
import { OrderService } from "./application/order.service.js";
import { OrderPlacementSaga } from "./application/saga/order-placement.saga.js";
import { MikroOrderRepository } from "./infrastructure/order.repo.mikro.js";
import { ORDER_REPOSITORY } from "./port/order.repo.interface.js";

@Module({
  imports: [ProductModule, CouponModule],
  controllers: [OrderController],
  providers: [
    OrderService,
    OrderPlacementSaga,
    {
      provide: ORDER_REPOSITORY,
      useClass: MikroOrderRepository,
    },
  ],
})
export class OrderModule {}
