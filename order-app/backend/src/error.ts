export const ERROR_CODES = {
  VALIDATION_ERROR: 400,
  PRODUCT_NOT_FOUND: 404,
  OUT_OF_STOCK: 409,
  INVALID_AMOUNT: 400,
  COUPON_NOT_FOUND: 404,
  COUPON_EXPIRED: 409,
  COUPON_USED: 409,
  ORDER_NOT_FOUND: 404,
  EMPTY_ORDER: 400,
  INVALID_QUANTITY: 400,
  INVALID_DISCOUNT: 400,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export class AppError extends Error {
  constructor(message: string, public code: ErrorCode) {
    super(message);
  }
}
