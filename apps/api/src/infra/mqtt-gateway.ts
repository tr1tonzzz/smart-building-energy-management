import { connect, type MqttClient } from 'mqtt';
import { z } from 'zod';

import { config } from '../config.js';

export const telemetryPayloadSchema = z.object({
  timestamp: z.coerce.date(),
  device_id: z.string().regex(/^[\dA-F]{2}(:[\dA-F]{2}){5}$/i),
  metrics: z.object({
    temperature: z.number().optional(), humidity: z.number().min(0).max(100).optional(),
    lux: z.number().int().nonnegative().optional(),
    occupancy: z.union([z.boolean(), z.literal(0), z.literal(1)]).transform(Boolean),
    power_w: z.number().nonnegative(), energy_kwh: z.number().nonnegative().optional(),
  }),
});
export type TelemetryMessage = z.infer<typeof telemetryPayloadSchema>;

const ackPayloadSchema = z.object({
  command_id: z.string().uuid(), status: z.enum(['SUCCESS', 'FAILED']), error_msg: z.string().nullable().optional(),
});

export class MqttGateway {
  private readonly client: MqttClient;

  constructor(
    private readonly onTelemetry: (topic: string, message: TelemetryMessage) => Promise<void>,
    private readonly onAcknowledgement: (commandId: string, status: 'SUCCESS' | 'FAILED', error: string | null) => Promise<void>,
  ) {
    this.client = connect(config.MQTT_URL, { clientId: `sbems-api-${process.pid}`, clean: false, reconnectPeriod: 2_000 });
    this.client.on('connect', () => this.client.subscribe([config.MQTT_TELEMETRY_TOPIC, 'sbems/ack/+/+/+/relay'], { qos: 1 }));
    this.client.on('message', (topic, rawMessage) => this.dispatch(topic, rawMessage.toString()));
    this.client.on('error', (error) => console.error('MQTT error', error));
  }

  private dispatch(topic: string, rawMessage: string): void {
    try {
      const payload = JSON.parse(rawMessage) as unknown;
      if (topic.startsWith('sbems/telemetry/')) {
        void this.onTelemetry(topic, telemetryPayloadSchema.parse(payload)).catch((error: unknown) => console.error('Telemetry failed', error));
      } else if (topic.startsWith('sbems/ack/')) {
        const acknowledgement = ackPayloadSchema.parse(payload);
        void this.onAcknowledgement(acknowledgement.command_id, acknowledgement.status, acknowledgement.error_msg ?? null);
      }
    } catch (error) {
      console.warn('Dropped invalid MQTT message', { topic, error });
    }
  }

  publishRelayCommand(topic: string, payload: object): Promise<void> {
    return new Promise((resolve, reject) => {
      this.client.publish(topic, JSON.stringify(payload), { qos: 1, retain: false }, (error) => error ? reject(error) : resolve());
    });
  }
}
