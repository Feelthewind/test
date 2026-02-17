import { Controller, Post, Get, Param, Body, Query, Res, UsePipes } from "@nestjs/common";
import { Response } from "express";
import { OrderService } from "../application/order.service.js";
import { PlaceOrderSchema, toOrderResponse } from "../application/dto/order.dto.js";
import { ZodValidationPipe } from "../../shared/pipe/zod-validation.pipe.js";

@Controller("orders")
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(PlaceOrderSchema))
  async create(
    @Body() body: { userId: string; items: { productId: string; quantity: number }[]; couponCode?: string },
    @Res() res: Response,
  ) {
    const order = await this.orderService.placeOrder(body.userId, body.items, body.couponCode);
    res.status(201).json(toOrderResponse(order));
  }

  @Get()
  async findByUser(@Query("userId") userId: string, @Res() res: Response) {
    const orders = await this.orderService.getOrdersByUser(userId);
    res.json(orders.map(toOrderResponse));
  }

  @Get(":id")
  async findOne(@Param("id") id: string, @Res() res: Response) {
    const order = await this.orderService.getOrder(id);
    res.json(toOrderResponse(order));
  }

  @Post(":id/cancel")
  async cancel(@Param("id") id: string, @Res() res: Response) {
    await this.orderService.cancelOrder(id);
    res.status(204).end();
  }
}
