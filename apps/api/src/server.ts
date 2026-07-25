import { createApp } from './app.js';
import { config } from './config.js';
import { database } from './infra/database.js';
import { MqttGateway } from './infra/mqtt-gateway.js';
import { SbemsRepository } from './infra/sbems-repository.js';
import { ControlService } from './services/control-service.js';
import { TelemetryService } from './services/telemetry-service.js';

const repository = new SbemsRepository(database);
let gateway: MqttGateway | undefined;
const controls = new ControlService(repository, async (topic, payload) => {
  if (!gateway) throw new Error('MQTT gateway is not ready.');
  await gateway.publishRelayCommand(topic, payload);
});
const telemetry = new TelemetryService(database, repository, (roomId) => controls.remediateWaste(roomId));
gateway = new MqttGateway((topic, message) => telemetry.ingest(topic, message), (id, status, error) => repository.acknowledgeCommand(id, status, error));
const app = createApp({ repository, controls });
app.listen(config.PORT, () => {
  console.log(`SBEMS API listening on http://localhost:${config.PORT}`);
});
