require('dotenv').config();
const express = require('express');
const healthRoute = require('./routes/health.route');
const progressRoute = require('./routes/progress.route');
const { connectWithRetry } = require('./db/mongoose');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/', healthRoute);
app.use('/', progressRoute);

async function start() {
  await connectWithRetry();

  app.listen(PORT, () => {
    console.log(`progress-service listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('progress-service failed to start:', err.message);
  process.exit(1);
});
