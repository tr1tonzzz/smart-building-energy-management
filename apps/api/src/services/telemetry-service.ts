import type { Pool } from 'pg';

import { config } from '../config.js';
import { evaluateEwr } from '../domain/ewr.js';
import type { TelemetryMessage } from '../infra/mqtt-gateway.js';
import { SbemsRepository } from '../infra/sbems-repository.js';

export class TelemetryService {
  constructor(
    private readonly pool: Pool,
    private readonly repository: SbemsRepository,
    private readonly onWasteStarted: (roomId: number) => Promise<void>,
  ) {}

  async ingest(topic: string, message: TelemetryMessage): Promise<void> {
    const topicParts = topic.split('/');
    if (topicParts.length !== 5 || topicParts[0] !== 'sbems' || topicParts[1] !== 'telemetry') {
      throw new Error(`Invalid telemetry topic: ${topic}`);
    }
    const [, , building, floor, room] = topicParts;
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const roomId = await this.repository.roomForTopic(building, floor, room, message.device_id, client);
      if (roomId === null) throw new Error(`Unregistered device or room for topic ${topic}`);
      const occurredAt = message.timestamp;
      await this.repository.recordTelemetry({
        occurredAt, deviceMac: message.device_id, roomId, temperature: message.metrics.temperature,
        humidity: message.metrics.humidity, lux: message.metrics.lux, occupancy: message.metrics.occupancy,
        powerWatts: message.metrics.power_w, energyKwh: message.metrics.energy_kwh,
      }, client);

      const state = await this.repository.runtimeState(roomId, client);
      const unoccupiedSince = message.metrics.occupancy ? null : state?.unoccupied_since ?? occurredAt;
      const ongoingWaste = await this.repository.ongoingWaste(roomId, client);
      const decision = evaluateEwr({
        occurredAt, unoccupiedSince, occupied: message.metrics.occupancy, powerWatts: message.metrics.power_w,
        standbyWatts: config.EWR_STANDBY_WATTS, gracePeriodSeconds: config.EWR_GRACE_PERIOD_SECONDS,
        hasOngoingEvent: ongoingWaste !== null,
      });
      if (decision.startWaste) await this.repository.startWaste(roomId, occurredAt, client);
      if (ongoingWaste && state?.last_telemetry_at) {
        const seconds = Math.max(0, (occurredAt.getTime() - state.last_telemetry_at.getTime()) / 1_000);
        const intervalKwh = state.last_power_w === null ? 0 : (state.last_power_w * seconds) / 3_600_000;
        await this.repository.updateWaste(ongoingWaste.id, intervalKwh, config.ELECTRICITY_RATE_VND, client);
      }
      if (decision.endWaste && ongoingWaste) await this.repository.endWaste(ongoingWaste.id, occurredAt, client);
      await this.repository.saveRuntimeState(roomId, {
        unoccupiedSince, lastTelemetryAt: occurredAt, lastPowerWatts: message.metrics.power_w,
      }, client);
      await client.query('COMMIT');
      if (decision.startWaste) await this.onWasteStarted(roomId);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
