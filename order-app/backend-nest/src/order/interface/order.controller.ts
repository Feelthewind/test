import { Controller, Post, Get, Param, Body, Query, HttpCode, UsePipes } from "@nestjs/common";
import { OrderService } from "../application/order.service.js";
import { PlaceOrderSchema, toOrderResponse } from "../application/dto/order.dto.js";
import { ZodValidationPipe } from "../../shared/pipe/zod-validation.pipe.js";

@Controller("orders")
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @HttpCode(201)
  @UsePipes(new ZodValidationPipe(PlaceOrderSchema))
  async create(
    @Body() body: { userId: string; items: { productId: string; quantity: number }[]; couponCode?: string },
  ) {
    const order = await this.orderService.placeOrder(body.userId, body.items, body.couponCode);
    return toOrderResponse(order);
  }

  @Get()
  async findByUser(@Query("userId") userId: string) {
    const orders = await this.orderService.getOrdersByUser(userId);
    return orders.map(toOrderResponse);
  }

  @Get(":id")
  async findOne(@Param("id") id: string) {
    const order = await this.orderService.getOrder(id);
    return toOrderResponse(order);
  }

  @Post(":id/cancel")
  @HttpCode(204)
  async cancel(@Param("id") id: string) {
    await this.orderService.cancelOrder(id);
  }
}
