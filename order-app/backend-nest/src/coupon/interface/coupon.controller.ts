import { Controller, Post, Get, Body, Query, Res, UsePipes } from "@nestjs/common";
import { Response } from "express";
import { CouponService } from "../application/coupon.service.js";
import { CreateCouponSchema, toCouponResponse } from "../application/dto/coupon.dto.js";
import { ZodValidationPipe } from "../../shared/pipe/zod-validation.pipe.js";

@Controller("coupons")
export class CouponController {
  constructor(private readonly couponService: CouponService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(CreateCouponSchema))
  async create(
    @Body() body: { code: string; userId: string; percent: number; expiresAt: Date },
    @Res() res: Response,
  ) {
    const coupon = await this.couponService.createCoupon(body.code, body.userId, body.percent, body.expiresAt);
    res.status(201).json(toCouponResponse(coupon));
  }

  @Get()
  async findOne(
    @Query("code") code: string,
    @Query("userId") userId: string,
    @Res() res: Response,
  ) {
    const coupon = await this.couponService.getCoupon(code, userId);
    res.json(toCouponResponse(coupon));
  }
}
