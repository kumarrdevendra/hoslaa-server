// src/modules/auth/auth.validators.ts
import { z } from 'zod';

// Register DTO Validation
export const registerSchema = z
  .object({
    firstName: z.string().min(2, 'First name must be at least 2 characters'),
    lastName: z.string().min(2, 'Last name must be at least 2 characters'),
    email: z.email('Invalid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'Password must contain one special character'),

    role: z.enum(['FREELANCER', 'CLIENT', 'SERVICE_PROVIDER']),

    clientType: z.enum(['INDIVIDUAL', 'COMPANY']).optional(),
  })
  .superRefine((data, ctx) => {
    // CLIENT → clientType required
    if (data.role === 'CLIENT' && !data.clientType) {
      ctx.addIssue({
        path: ['clientType'],
        message: 'clientType is required for CLIENT role',
        code: 'custom',
      });
    }

    // Non-CLIENT → clientType not allowed
    if (data.role !== 'CLIENT' && data.clientType) {
      ctx.addIssue({
        path: ['clientType'],
        message: 'clientType is only allowed for CLIENT role',
        code: 'custom',
      });
    }
  });

// Login DTO Validation
export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

// Refresh Token Validation
export const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

// Type inference for TS
export type RegisterDTO = z.infer<typeof registerSchema>;
export type LoginDTO = z.infer<typeof loginSchema>;
export type RefreshDTO = z.infer<typeof refreshSchema>;
