import { z } from "../../schema.js";
import { ERROR_CODES, type ErrorCode } from "../../error.js";

export { z };

const errorCodeValues = Object.keys(ERROR_CODES) as [ErrorCode, ...ErrorCode[]];

export const ErrorCodeSchema = z.enum(errorCodeValues).openapi("ErrorCode");

export const ErrorResponseSchema = z.object({
  code: ErrorCodeSchema,
  message: z.string(),
}).openapi("ErrorResponse");
