import { v4 as uuid } from "uuid";
import { Product, ErrProductNotFound } from "./product.js";
import { ProductRepository } from "./product.repo.interface.js";
import { ProductInfoReader, ProductInfo } from "../shared/port/product-info-reader.port.js";
import { StockDecreaser } from "../shared/port/stock-decreaser.port.js";

export class ProductService implements ProductInfoReader, StockDecreaser {
  constructor(private repo: ProductRepository) {}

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
    const product = await this.repo.findById(id);
    if (!product) {
      throw ErrProductNotFound();
    }
    return { id: product.id, name: product.name, price: product.price, stock: product.stock };
  }

  async decreaseStock(id: string, amount: number): Promise<Product> {
    const product = await this.repo.findById(id);
    if (!product) {
      throw ErrProductNotFound();
    }
    product.decreaseStock(amount);
    await this.repo.update();
    return product;
  }
}
