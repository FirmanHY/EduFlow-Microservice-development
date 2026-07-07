require('dotenv').config();
const express = require('express');
const healthRoute = require('./routes/health.route');
const coursesRoute = require('./routes/courses.route');
const { connectWithRetry } = require('./db/mongoose');
const { seedIfEmpty } = require('./db/seed');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/', healthRoute);
app.use('/', coursesRoute);

async function start() {
  await connectWithRetry();
  await seedIfEmpty();

  app.listen(PORT, () => {
    console.log(`course-service listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('course-service failed to start:', err.message);
  process.exit(1);
});
