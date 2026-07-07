require('dotenv').config();
const express = require('express');
const healthRoute = require('./routes/health.route');
const enrollmentsRoute = require('./routes/enrollments.route');
const { connectWithRetry } = require('./db/pool');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/', healthRoute);
app.use('/', enrollmentsRoute);

async function start() {
  await connectWithRetry();

  app.listen(PORT, () => {
    console.log(`enrollment-service listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('enrollment-service failed to start:', err.message);
  process.exit(1);
});
