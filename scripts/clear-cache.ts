import { createClient } from 'redis';

const client = createClient({ url: process.env.REDIS_URL });
client.on('error', () => { });
await client.connect();

let deleted = 0;
for await (const keys of client.scanIterator({ MATCH: '*:v[0-9]*:*', COUNT: 100 })) {
  if (keys.length > 0) deleted += await client.unlink(keys);
}

console.log(`Deleted ${deleted} cached entries`);
await client.close();