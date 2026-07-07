require('dotenv').config();
const express = require('express');
const healthRoute = require('./routes/health.route');
const notificationsRoute = require('./routes/notifications.route');
const { connectWithRetry } = require('./db/redis');
const { client: mqttClient } = require('./mqtt');
const { handleEvent } = require('./notifications');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use('/', healthRoute);
app.use('/', notificationsRoute);

mqttClient.on('message', (topic, message) => {
  handleEvent(topic, message).catch((err) => console.error('handleEvent error:', err.message));
});

async function start() {
  await connectWithRetry();

  app.listen(PORT, () => {
    console.log(`notification-service listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('notification-service failed to start:', err.message);
  process.exit(1);
});
