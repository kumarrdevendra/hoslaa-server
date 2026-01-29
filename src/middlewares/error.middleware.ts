import { type NextFunction, type Request, type Response } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@/generated/prisma/client';
import { env } from '@/config/env';
import { logger } from '@/utils/logger';
import { AppError } from '@/errors';
import { ErrorCodes } from '@/shared/error-codes';

export interface ApiErrorResponse {
  success: false;
  message: string;
  code?: string;
  details?: unknown;
}

export const errorMiddleware = (
  error: unknown,
  _req: Request,
  res: Response<ApiErrorResponse>,
  _next: NextFunction
): void => {
  let statusCode = 500;
  let message = 'Internal server error';
  let code: string | undefined;
  let details: unknown;

  // ✅ Custom typed errors
  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.code;
  }

  // Zod
  else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    code = ErrorCodes.VALIDATION_ERROR;
    details = error.flatten();
  }

  // Prisma
  else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      statusCode = 409;
      message = 'Unique constraint failed';
      code = ErrorCodes.CONFLICT;
      details = error.meta;
    }
  }

  // JWT
  else if (error instanceof Error) {
    if (error.name === 'JsonWebTokenError') {
      statusCode = 401;
      message = 'Invalid token';
      code = ErrorCodes.INVALID_TOKEN;
    }
  }

  logger.error('API Error', {
    statusCode,
    message,
    code,
    error,
  });

  res.status(statusCode).json({
    success: false,
    message,
    code,
    details: env.NODE_ENV === 'development' ? details : undefined,
  });
};
