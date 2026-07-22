import 'dotenv/config';
import { z } from 'zod';

const environment = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().url(),
  MQTT_URL: z.string().url(),
  MQTT_TELEMETRY_TOPIC: z.string().default('sbems/telemetry/+/+/+'),
  JWT_SECRET: z.string().min(32),
  CORS_ORIGIN: z.string().url().default('http://localhost:5173'),
  EWR_STANDBY_WATTS: z.coerce.number().nonnegative().default(100),
  EWR_GRACE_PERIOD_SECONDS: z.coerce.number().int().nonnegative().default(600),
  ELECTRICITY_RATE_VND: z.coerce.number().nonnegative().default(3000),
});

export const config = environment.parse({
  NODE_ENV: process.env.NODE_ENV,
  PORT: process.env.PORT,
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://sbems:sbems@localhost:5432/sbems',
  MQTT_URL: process.env.MQTT_URL ?? 'mqtt://localhost:1883',
  MQTT_TELEMETRY_TOPIC: process.env.MQTT_TELEMETRY_TOPIC,
  JWT_SECRET: process.env.JWT_SECRET ?? 'development-only-secret-must-be-replaced-123',
  CORS_ORIGIN: process.env.CORS_ORIGIN,
  EWR_STANDBY_WATTS: process.env.EWR_STANDBY_WATTS,
  EWR_GRACE_PERIOD_SECONDS: process.env.EWR_GRACE_PERIOD_SECONDS,
  ELECTRICITY_RATE_VND: process.env.ELECTRICITY_RATE_VND,
});
