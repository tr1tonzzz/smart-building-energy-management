import { randomUUID } from 'node:crypto';

import { SbemsRepository } from '../infra/sbems-repository.js';

export class ControlService {
  constructor(
    private readonly repository: SbemsRepository,
    private readonly publish: (topic: string, payload: object) => Promise<void>,
  ) {}

  async sendRelayCommand(roomId: number, deviceType: 'HVAC' | 'LIGHT', action: 'ON' | 'OFF', source: string) {
    const target = await this.repository.commandTarget(roomId);
    if (!target) throw new Error('Room not found.');
    const commandId = randomUUID();
    const payload = {
      command_id: commandId, timestamp: Math.floor(Date.now() / 1_000),
      relay_1_hvac: deviceType === 'HVAC' ? action : 'IGNORE',
      relay_2_light: deviceType === 'LIGHT' ? action : 'IGNORE', trigger_source: source, priority: source === 'AUTO_EWR' ? 'HIGH' : 'NORMAL',
    };
    await this.repository.createCommand({ id: commandId, roomId, payload, source });
    const topic = `sbems/cmd/b${target.building_id}/f${target.floor_number}/r${target.room_code}/relay`;
    try {
      await this.publish(topic, payload);
    } catch (error) {
      await this.repository.acknowledgeCommand(commandId, 'FAILED', error instanceof Error ? error.message : 'MQTT publish failed');
      throw error;
    }
    return { commandId };
  }

  async remediateWaste(roomId: number): Promise<void> {
    await Promise.all([
      this.sendRelayCommand(roomId, 'HVAC', 'OFF', 'AUTO_EWR'),
      this.sendRelayCommand(roomId, 'LIGHT', 'OFF', 'AUTO_EWR'),
    ]);
  }
}
