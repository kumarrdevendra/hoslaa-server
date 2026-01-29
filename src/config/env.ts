import { config as loadEnv } from "dotenv";
import { z } from "zod";

loadEnv();

const isProd = process.env.NODE_ENV === "production";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  PORT: z.coerce.number().default(4000),
  APP_NAME: z.string(),
  APP_URL: z.url(),
  CORS_ORIGIN: z.url(),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_EMAIL_VERIFY_SECRET: z.string().min(10),
  JWT_PASSWORD_RESET_SECRET: z.string().min(10),
  JWT_ACCESS_EXPIRES_IN: z.string(),
  JWT_REFRESH_EXPIRES_IN: z.string(),
  JWT_EMAIL_VERIFY_EXPIRES_IN: z.string(),
  JWT_PASSWORD_RESET_EXPIRES_IN: z.string(),
  BCRYPT_SALT_ROUNDS: z.string().regex(/^\d+$/).transform(Number),
  COOKIE_SECURE: z.string().transform((v) => v === "true"),
  COOKIE_DOMAIN: z.string(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z.string().url().optional(),
  SMTP_HOST: isProd ? z.string().min(1) : z.string().optional(),
  SMTP_PORT: isProd ? z.coerce.number() : z.coerce.number().optional(),
  SMTP_SECURE: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  SMTP_USER: isProd ? z.string().min(1) : z.string().optional(),
  SMTP_PASS: isProd ? z.string().min(1) : z.string().optional(),
  SMTP_FROM_NAME: isProd ? z.string().min(1) : z.string().optional(),
  SMTP_FROM_EMAIL: isProd ? z.email() : z.email().optional(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info")

});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type EnvType = z.infer<typeof envSchema>;