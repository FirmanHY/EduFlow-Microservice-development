const mqtt = require('mqtt');

const MQTT_URL = process.env.MQTT_URL || 'mqtt://mosquitto:1883';

const client = mqtt.connect(MQTT_URL, {
  reconnectPeriod: 2000,
});

client.on('connect', () => console.log('mqtt connected:', MQTT_URL));
client.on('reconnect', () => console.log('mqtt reconnecting...'));
client.on('error', (err) => console.error('mqtt error:', err.message));

function publish(topic, payload) {
  client.publish(topic, JSON.stringify(payload));
}

module.exports = { client, publish };
