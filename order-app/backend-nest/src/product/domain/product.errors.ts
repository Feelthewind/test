import { AppError } from "../../shared/error/app-error.js";

export class ProductError extends AppError {}

export const ErrProductNotFound = () =>
  new ProductError("Product not found", "PRODUCT_NOT_FOUND");
export const ErrOutOfStock = () =>
  new ProductError("Product out of stock", "OUT_OF_STOCK");
export const ErrInvalidAmount = () =>
  new ProductError("Invalid amount", "INVALID_AMOUNT");
