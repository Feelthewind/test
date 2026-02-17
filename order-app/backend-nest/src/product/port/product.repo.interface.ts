import { Product } from "../domain/product.js";

export const PRODUCT_REPOSITORY = Symbol("PRODUCT_REPOSITORY");

/** Repository port for the Product aggregate. */
export interface ProductRepository {
  create(product: Product): Promise<void>;
  findById(id: string): Promise<Product | null>;
  update(product: Product): Promise<void>;
}
