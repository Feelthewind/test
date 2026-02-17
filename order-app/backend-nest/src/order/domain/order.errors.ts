import { AppError } from "../../shared/error/app-error.js";

export class OrderError extends AppError {}

export const ErrEmptyOrder = () =>
  new OrderError("Order must have at least one item", "EMPTY_ORDER");
export const ErrInvalidQuantity = () =>
  new OrderError("Quantity must be greater than 0", "INVALID_QUANTITY");
export const ErrInvalidDiscount = () =>
  new OrderError("Discount must be between 0 and 100", "INVALID_DISCOUNT");
export const ErrOrderNotFound = () =>
  new OrderError("Order not found", "ORDER_NOT_FOUND");
export const ErrInvalidOrderStatus = (current: string, target: string) =>
  new OrderError(`Cannot transition from ${current} to ${target}`, "INVALID_ORDER_STATUS");
