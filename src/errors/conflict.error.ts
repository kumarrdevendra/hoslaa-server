// src/errors/conflict.error.ts
import { AppError } from './app.error';

export class ConflictError extends AppError {
  constructor(
    message = 'Conflict',
    code = 'CONFLICT'
  ) {
    super(message, 409, code);
  }
}
