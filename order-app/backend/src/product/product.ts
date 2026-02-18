import { AppError } from "../error.js";
import { AggregateRoot } from "../shared/domain/aggregate-root.js";

export class ProductError extends AppError {}

export const ErrProductNotFound = () =>
  new ProductError("Product not found", "PRODUCT_NOT_FOUND");
export const ErrOutOfStock = () =>
  new ProductError("Product out of stock", "OUT_OF_STOCK");
export const ErrInvalidAmount = () =>
  new ProductError("Invalid amount", "INVALID_AMOUNT");

export class Product extends AggregateRoot {
  constructor(
    public id: string,
    public name: string,
    public price: number,
    public stock: number,
  ) {
    super();
  }

  decreaseStock(amount: number): void {
    if (amount < 0) {
      throw ErrInvalidAmount();
    }
    if (this.stock - amount < 0) {
      throw ErrOutOfStock();
    }
    this.stock -= amount;
  }
}
