import { z } from "zod";
import { emailSchema, passwordSchema } from "./modules/auth/schemas";

const optionalString = z
  .string()
  .optional()
  .transform((value) => (value && value.trim() !== "" ? value.trim() : undefined));

const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);
const exampleJwtSecret = "change-me-to-a-long-random-string-at-least-32-chars";

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: positiveInt(4000),
    CORS_ORIGINS: z.string().default("http://localhost:3000"),
    TRUST_PROXY: optionalString,
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    REDIS_URL: optionalString,
    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_EXPIRES_IN: z.string().default("7d"),
    ADMIN_EMAIL: optionalString,
    ADMIN_PASSWORD: optionalString,
    SIM_BALL_INTERVAL_MS: z.coerce
      .number()
      .int()
      .positive()
      .max(3000, "SIM_BALL_INTERVAL_MS must be <= 3000 (one ball at least every 3 s)")
      .default(3000),
    CHAT_RATE_LIMIT_MAX: positiveInt(5),
    CHAT_RATE_LIMIT_WINDOW_MS: positiveInt(10_000),
    ASK_RATE_LIMIT_MAX: positiveInt(10),
    ASK_RATE_LIMIT_WINDOW_MS: positiveInt(60_000),
    GROQ_API_KEY: optionalString,
    GROQ_MODEL: optionalString,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && env.JWT_SECRET.trim() === exampleJwtSecret) {
      ctx.addIssue({
        code: "custom",
        path: ["JWT_SECRET"],
        message: "Replace the example JWT_SECRET for production",
      });
    }
    if (env.GROQ_API_KEY && !env.GROQ_MODEL) {
      ctx.addIssue({
        code: "custom",
        path: ["GROQ_MODEL"],
        message: "GROQ_MODEL is required when GROQ_API_KEY is set",
      });
    }
    // Same rules as signup/login, otherwise the seeded admin could never log in.
    if (env.ADMIN_EMAIL && !emailSchema.safeParse(env.ADMIN_EMAIL).success) {
      ctx.addIssue({ code: "custom", path: ["ADMIN_EMAIL"], message: "Invalid email address" });
    }
    if (env.ADMIN_PASSWORD && !passwordSchema.safeParse(env.ADMIN_PASSWORD).success) {
      ctx.addIssue({
        code: "custom",
        path: ["ADMIN_PASSWORD"],
        message: "ADMIN_PASSWORD must be at least 8 characters and at most 72 bytes",
      });
    }
    if (Boolean(env.ADMIN_EMAIL) !== Boolean(env.ADMIN_PASSWORD)) {
      ctx.addIssue({
        code: "custom",
        path: ["ADMIN_EMAIL"],
        message: "ADMIN_EMAIL and ADMIN_PASSWORD must be set together",
      });
    }
  });

export interface Config {
  nodeEnv: "development" | "test" | "production";
  port: number;
  corsOrigins: string[];
  trustProxy?: string;
  databaseUrl: string;
  redisUrl?: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  adminEmail?: string;
  adminPassword?: string;
  simBallIntervalMs: number;
  chatRateLimit: { max: number; windowMs: number };
  askRateLimit: { max: number; windowMs: number };
  groqApiKey?: string;
  groqModel?: string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  const e = parsed.data;
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    corsOrigins: e.CORS_ORIGINS.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    trustProxy: e.TRUST_PROXY,
    databaseUrl: e.DATABASE_URL,
    redisUrl: e.REDIS_URL,
    jwtSecret: e.JWT_SECRET,
    jwtExpiresIn: e.JWT_EXPIRES_IN,
    adminEmail: e.ADMIN_EMAIL,
    adminPassword: e.ADMIN_PASSWORD,
    simBallIntervalMs: e.SIM_BALL_INTERVAL_MS,
    chatRateLimit: { max: e.CHAT_RATE_LIMIT_MAX, windowMs: e.CHAT_RATE_LIMIT_WINDOW_MS },
    askRateLimit: { max: e.ASK_RATE_LIMIT_MAX, windowMs: e.ASK_RATE_LIMIT_WINDOW_MS },
    groqApiKey: e.GROQ_API_KEY,
    groqModel: e.GROQ_MODEL,
  };
}
