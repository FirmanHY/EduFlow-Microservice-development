require('dotenv').config();
const express = require('express');
const healthRoute = require('./routes/health.route');
const authRoute = require('./routes/auth.route');
const { connectWithRetry: connectPostgres } = require('./db/pool');
const { connectWithRetry: connectRedis } = require('./db/redis');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/', healthRoute);
app.use('/', authRoute);

async function start() {
  await connectPostgres();
  await connectRedis();

  app.listen(PORT, () => {
    console.log(`auth-service listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('auth-service failed to start:', err.message);
  process.exit(1);
});
