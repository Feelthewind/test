export class ProductError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'ProductError';
  }
}

export const ErrProductNotFound = () =>
  new ProductError("Product not found", "PRODUCT_NOT_FOUND");
export const ErrOutOfStock = () =>
  new ProductError("Product out of stock", "OUT_OF_STOCK");

export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
}

export function decreaseStock(product: Product, amount: number): Product {
  throw new Error('Not implemented');
}
