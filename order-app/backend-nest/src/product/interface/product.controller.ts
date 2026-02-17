import { Controller, Post, Get, Param, Body, Res, UsePipes } from "@nestjs/common";
import { Response } from "express";
import { ProductService } from "../application/product.service.js";
import { CreateProductSchema, DecreaseStockSchema, toProductResponse } from "../application/dto/product.dto.js";
import { ZodValidationPipe } from "../../shared/pipe/zod-validation.pipe.js";

@Controller("products")
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Post()
  @UsePipes(new ZodValidationPipe(CreateProductSchema))
  async create(@Body() body: { name: string; price: number; stock: number }, @Res() res: Response) {
    const product = await this.productService.createProduct(body.name, body.price, body.stock);
    res.status(201).json(toProductResponse(product));
  }

  @Get(":id")
  async findOne(@Param("id") id: string, @Res() res: Response) {
    const product = await this.productService.getProduct(id);
    res.json(toProductResponse(product));
  }

  @Post(":id/decrease-stock")
  async decreaseStock(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(DecreaseStockSchema)) body: { amount: number },
    @Res() res: Response,
  ) {
    await this.productService.decreaseStock(id, body.amount);
    const product = await this.productService.getProduct(id);
    res.status(200).json(toProductResponse(product));
  }
}
