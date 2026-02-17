import { ErrorCode } from "./error-codes.js";

export class AppError extends Error {
  constructor(message: string, public code: ErrorCode) {
    super(message);
  }
}
