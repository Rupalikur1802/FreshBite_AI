import 'dotenv/config';
import { z } from 'zod';

const isTest = process.env.NODE_ENV === 'test';

// In tests, Atlas/JWT values are not needed (tests use an in-memory DB).
const requiredInApp = (schema) => (isTest ? schema.optional() : schema);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().url().default('http://localhost:5180'),

  MONGO_URI: requiredInApp(z.string().min(1, 'MONGO_URI is required')),
  JWT_SECRET: isTest
    ? z.string().default('test-only-jwt-secret-not-for-real-use-0123456789')
    : z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // Needed from later phases; optional for now.
  // Never use the real key in tests: no quota spent, no network needed (tests mock the AI).
  GEMINI_API_KEY: isTest ? z.any().transform(() => undefined) : z.string().optional(),
  // gemini-2.5-flash is no longer available to new users (checked 2026-12-18)
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_EMBED_MODEL: z.string().default('gemini-embedding-001'),
  EMBED_DIMENSIONS: z.coerce.number().int().positive().default(1536),

  DEFAULT_TIMEZONE: z.string().default('Asia/Kolkata'),
});

// Treat empty strings in .env as "not set".
const raw = Object.fromEntries(
  Object.entries(process.env).map(([k, v]) => [k, v === '' ? undefined : v]),
);

const parsed = envSchema.safeParse(raw);

if (!parsed.success) {
  console.error('❌ Invalid environment configuration (check .env):');
  for (const issue of parsed.error.issues) {
    console.error(`   - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = Object.freeze({
  ...parsed.data,
  isProd: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
});
