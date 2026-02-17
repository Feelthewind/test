import { Module } from "@nestjs/common";
import { ProductController } from "./interface/product.controller.js";
import { ProductService } from "./application/product.service.js";
import { MikroProductRepository } from "./infrastructure/product.repo.mikro.js";
import { PRODUCT_REPOSITORY } from "./port/product.repo.interface.js";
import { STOCK_DECREASER } from "../shared/port/stock-decreaser.port.js";
import { STOCK_RESTORER } from "../shared/port/stock-restorer.port.js";
import { PRODUCT_INFO_READER } from "../shared/port/product-info-reader.port.js";

@Module({
  controllers: [ProductController],
  providers: [
    ProductService,
    {
      provide: PRODUCT_REPOSITORY,
      useClass: MikroProductRepository,
    },
    {
      provide: STOCK_DECREASER,
      useExisting: ProductService,
    },
    {
      provide: STOCK_RESTORER,
      useExisting: ProductService,
    },
    {
      provide: PRODUCT_INFO_READER,
      useExisting: ProductService,
    },
  ],
  exports: [STOCK_DECREASER, STOCK_RESTORER, PRODUCT_INFO_READER],
})
export class ProductModule {}
