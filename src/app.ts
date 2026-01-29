import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { env } from "@/config/env";
import { logger } from "@/utils/logger";
import { errorMiddleware } from "@/middlewares/error.middleware";
import apiRoutes from "./routes"; // ✅ IMPORTANT

export const app = express();

// Middlewares
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

if (env.NODE_ENV !== "test") {
  app.use(morgan("dev"));
}

// Health
app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// ✅ Mount API routes
app.use("/api/v1", apiRoutes);

// Global error handler
app.use(errorMiddleware);

logger.info("Express app initialized");
