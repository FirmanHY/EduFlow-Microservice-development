const mqtt = require('mqtt');

const MQTT_URL = process.env.MQTT_URL || 'mqtt://mosquitto:1883';
const EVENTS_TOPIC = 'eduflow/events/#';

const client = mqtt.connect(MQTT_URL, {
  reconnectPeriod: 2000,
});

client.on('connect', () => {
  console.log('mqtt connected:', MQTT_URL);
  client.subscribe(EVENTS_TOPIC, (err) => {
    if (err) {
      console.error('mqtt subscribe error:', err.message);
    } else {
      console.log(`subscribed to ${EVENTS_TOPIC}`);
    }
  });
});

client.on('reconnect', () => console.log('mqtt reconnecting...'));
client.on('error', (err) => console.error('mqtt error:', err.message));

module.exports = { client };
