// src/middlewares/validate.middleware.ts
import { ZodSchema } from 'zod';
import { Request, Response, NextFunction } from 'express';

export const validate =
  <T>(schema: ZodSchema<T>) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.parse(req.body);

    // 🔥 overwrite body with validated & typed data
    req.body = parsed as unknown as typeof req.body;

    next();
  };
