export class ProductError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = "ProductError";
  }
}

export const ErrProductNotFound = () =>
  new ProductError("Product not found", "PRODUCT_NOT_FOUND");
export const ErrOutOfStock = () =>
  new ProductError("Product out of stock", "OUT_OF_STOCK");
export const ErrInvalidAmount = () =>
  new ProductError("Invalid amount", "INVALID_AMOUNT");

export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
}

export function decreaseStock(product: Product, amount: number): Product {
  if (amount < 0) {
    throw ErrInvalidAmount();
  }
  const newStock = product.stock - amount;
  if (newStock < 0) {
    throw ErrOutOfStock();
  }
  return {
    ...product,
    stock: newStock,
  };
}
