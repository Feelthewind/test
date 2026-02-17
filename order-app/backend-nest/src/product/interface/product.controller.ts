import { Controller, Post, Get, Param, Body, HttpCode, UsePipes } from "@nestjs/common";
import { ProductService } from "../application/product.service.js";
import { CreateProductSchema, DecreaseStockSchema, toProductResponse } from "../application/dto/product.dto.js";
import { ZodValidationPipe } from "../../shared/pipe/zod-validation.pipe.js";

@Controller("products")
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Post()
  @HttpCode(201)
  @UsePipes(new ZodValidationPipe(CreateProductSchema))
  async create(@Body() body: { name: string; price: number; stock: number }) {
    const product = await this.productService.createProduct(body.name, body.price, body.stock);
    return toProductResponse(product);
  }

  @Get(":id")
  async findOne(@Param("id") id: string) {
    const product = await this.productService.getProduct(id);
    return toProductResponse(product);
  }

  @Post(":id/decrease-stock")
  @HttpCode(200)
  async decreaseStock(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(DecreaseStockSchema)) body: { amount: number },
  ) {
    await this.productService.decreaseStock(id, body.amount);
    const product = await this.productService.getProduct(id);
    return toProductResponse(product);
  }
}
