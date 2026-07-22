import { connect } from 'mqtt';

const mqttUrl = process.env.MQTT_URL ?? 'mqtt://localhost:1883';
const messages = [
  { room: '101', mac: 'AA:BB:CC:11:22:33', power: 180, occupancy: true },
  { room: '102', mac: 'AA:BB:CC:11:22:34', power: 4, occupancy: false },
  { room: '103', mac: 'AA:BB:CC:11:22:35', power: 160, occupancy: false },
];
const client = connect(mqttUrl);
client.on('connect', () => {
  const timestamp = Math.floor(Date.now() / 1_000);
  for (const item of messages) {
    const payload = { timestamp, device_id: item.mac, metrics: { temperature: 25.5, humidity: 58, lux: 350, occupancy: item.occupancy, power_w: item.power } };
    client.publish(`sbems/telemetry/b1/f1/r${item.room}`, JSON.stringify(payload), { qos: 1 });
  }
  console.log('Published 3 demo telemetry messages.');
  client.end();
});
client.on('error', (error) => { console.error(error); process.exitCode = 1; });
