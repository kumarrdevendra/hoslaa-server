// src/errors/validation.error.ts
import { AppError } from './app.error';

export class ValidationError extends AppError {
  constructor(
    message = 'Validation failed',
    code = 'VALIDATION_ERROR',
    public readonly details?: unknown
  ) {
    super(message, 422, code);
  }
}
