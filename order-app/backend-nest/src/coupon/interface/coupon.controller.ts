import { Controller, Post, Get, Body, Query, HttpCode, UsePipes } from "@nestjs/common";
import { CouponService } from "../application/coupon.service.js";
import { CreateCouponSchema, toCouponResponse } from "../application/dto/coupon.dto.js";
import { ZodValidationPipe } from "../../shared/pipe/zod-validation.pipe.js";

@Controller("coupons")
export class CouponController {
  constructor(private readonly couponService: CouponService) {}

  @Post()
  @HttpCode(201)
  @UsePipes(new ZodValidationPipe(CreateCouponSchema))
  async create(
    @Body() body: { code: string; userId: string; percent: number; expiresAt: Date },
  ) {
    const coupon = await this.couponService.createCoupon(body.code, body.userId, body.percent, body.expiresAt);
    return toCouponResponse(coupon);
  }

  @Get()
  async findOne(
    @Query("code") code: string,
    @Query("userId") userId: string,
  ) {
    const coupon = await this.couponService.getCoupon(code, userId);
    return toCouponResponse(coupon);
  }
}
