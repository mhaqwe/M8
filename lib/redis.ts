import { Redis } from '@upstash/redis';
import { requireEnv } from './env';

let client: Redis | null = null;

export function redis(): Redis {
  client ??= new Redis({
    url: requireEnv('UPSTASH_REDIS_REST_URL'),
    token: requireEnv('UPSTASH_REDIS_REST_TOKEN'),
  });
  return client;
}
