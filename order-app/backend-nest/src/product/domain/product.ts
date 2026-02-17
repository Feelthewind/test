import { AggregateRoot } from "../../shared/domain/aggregate-root.js";
import { ErrInvalidAmount, ErrOutOfStock } from "./product.errors.js";

const MAX_STOCK = 1_000_000;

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

  restoreStock(amount: number): void {
    if (amount < 0) {
      throw ErrInvalidAmount();
    }
    if (this.stock + amount > MAX_STOCK) {
      throw ErrInvalidAmount();
    }
    this.stock += amount;
  }
}
