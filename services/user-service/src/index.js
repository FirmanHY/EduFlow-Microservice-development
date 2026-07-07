require('dotenv').config();
const express = require('express');
const healthRoute = require('./routes/health.route');
const usersRoute = require('./routes/users.route');
const { connectWithRetry } = require('./db/pool');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/', healthRoute);
app.use('/', usersRoute);

async function start() {
  await connectWithRetry();

  app.listen(PORT, () => {
    console.log(`user-service listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('user-service failed to start:', err.message);
  process.exit(1);
});
