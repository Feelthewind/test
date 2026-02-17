import { ExceptionFilter, Catch, ArgumentsHost, Logger } from "@nestjs/common";
import { Response } from "express";
import { ZodError } from "zod";
import { AppError } from "../error/app-error.js";
import { ERROR_CODES } from "../error/error-codes.js";

@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(AppExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof ZodError) {
      res.status(400).json({
        code: "VALIDATION_ERROR",
        message: exception.errors[0].message,
      });
      return;
    }

    if (exception instanceof AppError) {
      const status = ERROR_CODES[exception.code];
      res.status(status).json({
        code: exception.code,
        message: exception.message,
      });
      return;
    }

    this.logger.error("Unhandled exception", exception instanceof Error ? exception.stack : exception);
    res.status(500).json({
      code: "INTERNAL_ERROR",
      message: "Internal server error",
    });
  }
}
