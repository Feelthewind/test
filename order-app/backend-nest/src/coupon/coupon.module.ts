import { Module } from "@nestjs/common";
import { CouponController } from "./interface/coupon.controller.js";
import { CouponService } from "./application/coupon.service.js";
import { MikroCouponRepository } from "./infrastructure/coupon.repo.mikro.js";
import { COUPON_REPOSITORY } from "./port/coupon.repo.interface.js";
import { COUPON_USER } from "../shared/port/coupon-user.port.js";
import { COUPON_RESTORER } from "../shared/port/coupon-restorer.port.js";

@Module({
  controllers: [CouponController],
  providers: [
    CouponService,
    {
      provide: COUPON_REPOSITORY,
      useClass: MikroCouponRepository,
    },
    {
      provide: COUPON_USER,
      useExisting: CouponService,
    },
    {
      provide: COUPON_RESTORER,
      useExisting: CouponService,
    },
  ],
  exports: [COUPON_USER, COUPON_RESTORER],
})
export class CouponModule {}
