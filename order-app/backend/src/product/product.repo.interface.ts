import { Product } from "./product.js";

export interface ProductRepository {
  create(product: Product): Promise<void>;
  findById(id: string): Promise<Product | null>;
  update(product: Product): Promise<void>;
}
