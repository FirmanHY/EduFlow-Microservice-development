const { createClient } = require('redis');

const client = createClient({
  socket: {
    host: process.env.REDIS_HOST,
    port: Number(process.env.REDIS_PORT) || 6379,
  },
});

client.on('error', (err) => console.error('redis client error:', err.message));

async function connectWithRetry(retries = 10, delayMs = 3000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      if (!client.isOpen) {
        await client.connect();
      }
      await client.ping();
      console.log('redis connected');
      return;
    } catch (err) {
      console.error(`redis connection failed (attempt ${attempt}/${retries}): ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

module.exports = { client, connectWithRetry };
