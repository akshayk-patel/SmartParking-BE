const { createRedisClient } = require('../config/redis');

let client = null;

function init() {
  if (client) return client;
  client = createRedisClient();
  client.on('error', (err) => console.error('Redis error:', err));
  client.on('connect', () => console.log('Redis connected'));
  return client;
}

function getClient() {
  if (!client) throw new Error('Redis client not initialized. Call init() at server start.');
  return client;
}

async function close() {
  if (client) {
    await client.quit();
    client = null;
  }
}

module.exports = {
  init,
  getClient,
  close,
};
