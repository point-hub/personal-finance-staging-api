import { createHash } from 'node:crypto';

import { createClient } from 'redis';

import redisConfig from '@/config/redis';

export interface ICacheService {
  buildKey(namespace: string, params: unknown): Promise<string | null>
  get<T>(key: string): Promise<T | null>
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>
  invalidate(namespace: string): Promise<void>
  clearAll(): Promise<number>
}

const DEFAULT_TTL_SECONDS = 300; // 5 minutes

const stableStringify = (value: unknown): string =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );

const client = createClient({
  url: redisConfig.url,
  disableOfflineQueue: true,
});

let hasLoggedError = false;
client.on('error', err => {
  if (hasLoggedError) return;
  hasLoggedError = true;
  console.log('Redis unavailable:', err.message);
});
client.on('ready', () => { hasLoggedError = false; });
client.connect().catch(() => { });

// Runs a Redis operation; returns the fallback instead of throwing
const safe = async <T>(operation: () => Promise<T>, fallback: T): Promise<T> => {
  if (!client.isReady) return fallback;
  try {
    return await operation();
  } catch (error) {
    console.log('Cache error:', String(error));
    return fallback;
  }
};

export const cacheService: ICacheService = {
  buildKey: (namespace, params) =>
    safe<string | null>(async () => {
      const version = (await client.get(`${namespace}:version`)) ?? '0';
      const hash = createHash('sha256').update(stableStringify(params)).digest('hex');
      return `${namespace}:v${version}:${hash}`;
    }, null),

  get: <T>(key: string) =>
    safe<T | null>(async () => {
      const value = await client.get(key);
      return value ? (JSON.parse(value) as T) : null;
    }, null),

  set: (key, value, ttlSeconds = DEFAULT_TTL_SECONDS) =>
    safe<void>(async () => {
      await client.set(key, JSON.stringify(value), { expiration: { type: 'EX', value: ttlSeconds } });
    }, undefined),

  invalidate: async namespace => {
    const bumped = await safe(async () => (await client.incr(`${namespace}:version`)) > 0, false);
    if (bumped) return;

    await safe<void>(async () => {
      for await (const keys of client.scanIterator({ MATCH: `${namespace}:v[0-9]*`, COUNT: 100 })) {
        if (keys.length > 0) await client.unlink(keys);
      }
    }, undefined);
  },

  clearAll: async () => {
    // No safe() here: a panic button should report failure
    if (!client.isReady) throw new Error('Redis is not connected');

    let deleted = 0;
    // Matches keys like "roles:v2:<hash>", but not "roles:version"
    for await (const keys of client.scanIterator({ MATCH: '*:v[0-9]*:*', COUNT: 100 })) {
      if (keys.length > 0) deleted += await client.unlink(keys);
    }
    return deleted;
  },
};