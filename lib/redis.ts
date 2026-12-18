import { Redis } from '@upstash/redis';
import { requireEnv } from './env';

let client: Redis | null = null;

// تكامل Upstash في Vercel يضيف متغيرات KV_REST_API_*
const env = (primary: string, fallback: string) => process.env[primary] || requireEnv(fallback);

export function redis(): Redis {
  client ??= new Redis({
    url: env('UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL'),
    token: env('UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN'),
  });
  return client;
}
