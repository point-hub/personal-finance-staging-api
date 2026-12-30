/**
 * Configuration options for the Redis integration.
 */
export interface IRedisConfig {
  /** Redis API key used to authenticate with Redis. */
  url: string;
}

/** Redis API key loaded from the `REDIS_URL` environment variable. */
export const url = process.env['REDIS_URL'] ?? '';

/** Default Redis configuration. */
const redisConfig: IRedisConfig = { url };

export default redisConfig;