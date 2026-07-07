const { publish } = require('./mqtt');

const TOPIC = 'eduflow/events/enrollment';

function publishEvent(eventName, payload) {
  const message = {
    event: eventName,
    ...payload,
    timestamp: new Date().toISOString(),
  };

  publish(TOPIC, message);
  console.log(`[mqtt publish] ${TOPIC} ->`, JSON.stringify(message));
}

module.exports = { publishEvent };
