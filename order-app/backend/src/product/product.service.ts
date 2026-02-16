import { v4 as uuid } from "uuid";
import { Product, ErrProductNotFound } from "./product.js";
import { ProductRepository } from "./product.repo.interface.js";

export class ProductService {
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

  async decreaseStock(id: string, amount: number): Promise<Product> {
    const product = await this.repo.findById(id);
    if (!product) {
      throw ErrProductNotFound();
    }
    product.decreaseStock(amount);
    await this.repo.update(product);
    return product;
  }
}
