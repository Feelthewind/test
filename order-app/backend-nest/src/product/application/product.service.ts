import { Injectable, Inject, Logger } from "@nestjs/common";
import { EntityManager } from "@mikro-orm/postgresql";
import { v4 as uuid } from "uuid";
import { Product } from "../domain/product.js";
import { ErrProductNotFound } from "../domain/product.errors.js";
import { PRODUCT_REPOSITORY, ProductRepository } from "../port/product.repo.interface.js";
import { ProductSchema } from "../infrastructure/product.entity.js";
import { StockDecreaser } from "../../shared/port/stock-decreaser.port.js";
import { StockRestorer } from "../../shared/port/stock-restorer.port.js";
import { ProductInfoReader, ProductInfo } from "../../shared/port/product-info-reader.port.js";

@Injectable()
export class ProductService implements StockDecreaser, StockRestorer, ProductInfoReader {
  private readonly logger = new Logger(ProductService.name);

  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly repo: ProductRepository,
    private readonly em: EntityManager,
  ) {}

  async createProduct(name: string, price: number, stock: number): Promise<Product> {
    const product = new Product(uuid(), name, price, stock);
    await this.repo.create(product);
    return product;
  }

  async getProduct(id: string): Promise<Product> {
    const product = await this.repo.findById(id);
    if (!product) {
      throw ErrProductNotFound();
    }
    return product;
  }

  async readProduct(id: string): Promise<ProductInfo> {
    const product = await this.getProduct(id);
    return { id: product.id, name: product.name, price: product.price, stock: product.stock };
  }

  async decreaseStock(productId: string, amount: number): Promise<void> {
    await this.em.transactional(async (txEm) => {
      const product = await txEm.findOne(ProductSchema, { id: productId });
      if (!product) {
        throw ErrProductNotFound();
      }
      product.decreaseStock(amount);
      await txEm.flush();
    });
    this.logger.log(`Decreased stock for product ${productId} by ${amount}`);
  }

  async restoreStock(productId: string, amount: number): Promise<void> {
    await this.em.transactional(async (txEm) => {
      const product = await txEm.findOne(ProductSchema, { id: productId });
      if (!product) {
        throw ErrProductNotFound();
      }
      product.restoreStock(amount);
      await txEm.flush();
    });
    this.logger.log(`Restored stock for product ${productId} by ${amount}`);
  }
}
