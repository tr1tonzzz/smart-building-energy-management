import type { Pool } from 'pg';

export interface LatestTelemetry {
  timestamp: Date;
  temperature: number | null;
  humidity: number | null;
  lux: number | null;
  occupancy: boolean;
  powerWatts: number;
}

export class TelemetryRepository {
  constructor(private readonly database: Pool) {}

  async latest(roomId: number): Promise<LatestTelemetry | null> {
    const result = await this.database.query<{
      time: Date;
      temp_c: number | null;
      hum_pct: number | null;
      lux: number | null;
      occupancy: boolean;
      power_w: number;
    }>(
      `SELECT time, temp_c, hum_pct, lux, occupancy, power_w
       FROM sensor_telemetry
       WHERE room_id = $1
       ORDER BY time DESC
       LIMIT 1`,
      [roomId],
    );
    const row = result.rows[0];
    return row === undefined ? null : {
      timestamp: row.time,
      temperature: row.temp_c,
      humidity: row.hum_pct,
      lux: row.lux,
      occupancy: row.occupancy,
      powerWatts: row.power_w,
    };
  }
}
