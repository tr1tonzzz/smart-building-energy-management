import type { Pool, PoolClient } from 'pg';

export interface RoomSummary {
  id: number;
  roomCode: string;
  floorNumber: number;
  powerWatts: number | null;
  occupancy: boolean | null;
  isWasting: boolean;
}

export interface TelemetryInput {
  occurredAt: Date;
  deviceMac: string;
  roomId: number;
  temperature?: number;
  humidity?: number;
  lux?: number;
  occupancy: boolean;
  powerWatts: number;
  energyKwh?: number;
}

export class SbemsRepository {
  constructor(private readonly pool: Pool) {}

  async findUser(email: string) {
    const result = await this.pool.query<{ id: string; email: string; password_hash: string; role: 'ADMIN' | 'MANAGER' }>(
      'SELECT id, email, password_hash, role FROM users WHERE email = $1', [email.toLowerCase()],
    );
    return result.rows[0] ?? null;
  }

  async listRooms(): Promise<RoomSummary[]> {
    const result = await this.pool.query<{
      id: number; room_code: string; floor_number: number; power_w: number | null; occupancy: boolean | null; is_wasting: boolean;
    }>(`
      SELECT r.id, r.room_code, f.floor_number, latest.power_w, latest.occupancy,
        EXISTS(SELECT 1 FROM waste_events w WHERE w.room_id = r.id AND w.status = 'ONGOING') AS is_wasting
      FROM rooms r JOIN floors f ON f.id = r.floor_id
      LEFT JOIN LATERAL (
        SELECT power_w, occupancy FROM sensor_telemetry t WHERE t.room_id = r.id ORDER BY time DESC LIMIT 1
      ) latest ON true
      WHERE r.is_active = true ORDER BY f.floor_number, r.room_code
    `);
    return result.rows.map((row) => ({
      id: row.id, roomCode: row.room_code, floorNumber: row.floor_number, powerWatts: row.power_w,
      occupancy: row.occupancy, isWasting: row.is_wasting,
    }));
  }

  async latestTelemetry(roomId: number) {
    const result = await this.pool.query<{
      time: Date; temp_c: number | null; hum_pct: number | null; lux: number | null; occupancy: boolean; power_w: number;
    }>('SELECT time, temp_c, hum_pct, lux, occupancy, power_w FROM sensor_telemetry WHERE room_id = $1 ORDER BY time DESC LIMIT 1', [roomId]);
    return result.rows[0] ?? null;
  }

  async history(roomId: number, range: string) {
    const interval = { '1h': '1 hour', '24h': '24 hours', '7d': '7 days', '30d': '30 days' }[range] ?? '24 hours';
    const result = await this.pool.query<{
      time: Date; avg_temp: number | null; avg_power: number; max_power: number;
    }>(`
      SELECT time_bucket('5 minutes', time) AS time, AVG(temp_c) AS avg_temp,
        AVG(power_w) AS avg_power, MAX(power_w) AS max_power
      FROM sensor_telemetry WHERE room_id = $1 AND time >= NOW() - $2::interval
      GROUP BY 1 ORDER BY 1
    `, [roomId, interval]);
    return result.rows;
  }

  async currentEwr(roomId: number) {
    const result = await this.pool.query<{
      start_time: Date; wasted_kwh: number; calculated_cost_vnd: number;
    }>(`SELECT start_time, wasted_kwh, calculated_cost_vnd FROM waste_events
       WHERE room_id = $1 AND status = 'ONGOING' ORDER BY start_time DESC LIMIT 1`, [roomId]);
    return result.rows[0] ?? null;
  }

  async monthlyReport(month: number, year: number) {
    const result = await this.pool.query<{
      total_energy_kwh: number; total_energy_cost_vnd: number; wasted_energy_kwh: number; ewr_percentage: number; savings_from_automation_vnd: number;
    }>(`
      WITH energy_stats AS (
        SELECT COALESCE(SUM(power_w * 5.0 / 3600000.0), 0) AS total_kwh
        FROM sensor_telemetry
        WHERE EXTRACT(MONTH FROM time) = $1 AND EXTRACT(YEAR FROM time) = $2
      ), waste_stats AS (
        SELECT COALESCE(SUM(wasted_kwh), 0) AS wasted_kwh, COALESCE(SUM(calculated_cost_vnd), 0) AS wasted_cost
        FROM waste_events
        WHERE EXTRACT(MONTH FROM start_time) = $1 AND EXTRACT(YEAR FROM start_time) = $2
      )
      SELECT
        e.total_kwh AS total_energy_kwh,
        (e.total_kwh * 2500) AS total_energy_cost_vnd,
        w.wasted_kwh AS wasted_energy_kwh,
        CASE WHEN e.total_kwh > 0 THEN ROUND(((w.wasted_kwh / e.total_kwh) * 100)::numeric, 2) ELSE 0 END AS ewr_percentage,
        (w.wasted_cost * 0.85) AS savings_from_automation_vnd
      FROM energy_stats e, waste_stats w
    `, [month, year]);
    const row = result.rows[0];
    return {
      month: `${month}/${year}`,
      total_energy_kwh: Number(row?.total_energy_kwh ?? 0),
      total_energy_cost_vnd: Number(row?.total_energy_cost_vnd ?? 0),
      wasted_energy_kwh: Number(row?.wasted_energy_kwh ?? 0),
      ewr_percentage: Number(row?.ewr_percentage ?? 0),
      savings_from_automation_vnd: Number(row?.savings_from_automation_vnd ?? 0),
    };
  }

  async roomForTopic(building: string, floor: string, room: string, deviceMac: string, client: PoolClient) {
    const result = await client.query<{ id: number }>(`
      SELECT r.id FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id
      JOIN devices d ON d.room_id = r.id
      WHERE ('b' || b.id::text) = $1 AND ('f' || f.floor_number::text) = $2
        AND ('r' || r.room_code) = $3 AND UPPER(d.mac_address) = UPPER($4) AND r.is_active = true
    `, [building, floor, room, deviceMac]);
    return result.rows[0]?.id ?? null;
  }

  async recordTelemetry(input: TelemetryInput, client: PoolClient): Promise<void> {
    await client.query(`INSERT INTO sensor_telemetry
      (time, device_mac, room_id, temp_c, hum_pct, lux, occupancy, power_w, energy_kwh)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING`,
    [input.occurredAt, input.deviceMac, input.roomId, input.temperature ?? null, input.humidity ?? null,
      input.lux ?? null, input.occupancy, input.powerWatts, input.energyKwh ?? null]);
    await client.query(`UPDATE devices SET current_status = 'ONLINE', last_seen = $1 WHERE mac_address = $2`,
      [input.occurredAt, input.deviceMac]);
  }

  async runtimeState(roomId: number, client: PoolClient) {
    const result = await client.query<{
      unoccupied_since: Date | null; last_telemetry_at: Date | null; last_power_w: number | null;
    }>('SELECT unoccupied_since, last_telemetry_at, last_power_w FROM room_runtime_state WHERE room_id = $1 FOR UPDATE', [roomId]);
    return result.rows[0] ?? null;
  }

  async saveRuntimeState(roomId: number, state: { unoccupiedSince: Date | null; lastTelemetryAt: Date; lastPowerWatts: number }, client: PoolClient) {
    await client.query(`INSERT INTO room_runtime_state (room_id, unoccupied_since, last_telemetry_at, last_power_w)
      VALUES ($1,$2,$3,$4) ON CONFLICT (room_id) DO UPDATE SET unoccupied_since = EXCLUDED.unoccupied_since,
      last_telemetry_at = EXCLUDED.last_telemetry_at, last_power_w = EXCLUDED.last_power_w, updated_at = NOW()`,
    [roomId, state.unoccupiedSince, state.lastTelemetryAt, state.lastPowerWatts]);
  }

  async ongoingWaste(roomId: number, client: PoolClient) {
    const result = await client.query<{ id: string; start_time: Date; wasted_kwh: number }>(
      `SELECT id, start_time, wasted_kwh FROM waste_events WHERE room_id = $1 AND status = 'ONGOING' FOR UPDATE`, [roomId]);
    return result.rows[0] ?? null;
  }

  async startWaste(roomId: number, time: Date, client: PoolClient) {
    await client.query(`INSERT INTO waste_events (id, room_id, start_time, status) VALUES (gen_random_uuid(), $1, $2, 'ONGOING')`, [roomId, time]);
  }

  async updateWaste(id: string, additionalKwh: number, rateVnd: number, client: PoolClient) {
    await client.query(`UPDATE waste_events SET wasted_kwh = wasted_kwh + $2,
      calculated_cost_vnd = calculated_cost_vnd + ($2 * $3) WHERE id = $1`, [id, additionalKwh, rateVnd]);
  }

  async endWaste(id: string, time: Date, client: PoolClient) {
    await client.query(`UPDATE waste_events SET end_time = $2, status = 'RESOLVED' WHERE id = $1`, [id, time]);
  }

  async createCommand(command: { id: string; roomId: number; payload: object; source: string }) {
    await this.pool.query(`INSERT INTO device_commands (id, room_id, command_type, payload, source)
      VALUES ($1, $2, 'RELAY_CONTROL', $3, $4)`, [command.id, command.roomId, command.payload, command.source]);
  }

  async commandTarget(roomId: number) {
    const result = await this.pool.query<{ building_id: number; floor_number: number; room_code: string }>(`
      SELECT b.id AS building_id, f.floor_number, r.room_code
      FROM rooms r JOIN floors f ON f.id = r.floor_id JOIN buildings b ON b.id = f.building_id WHERE r.id = $1
    `, [roomId]);
    return result.rows[0] ?? null;
  }

  async acknowledgeCommand(commandId: string, status: 'SUCCESS' | 'FAILED', error: string | null) {
    await this.pool.query(`UPDATE device_commands SET status = $2, error_message = $3, acknowledged_at = NOW() WHERE id = $1`,
      [commandId, status, error]);
  }

  async listDevices() {
    const result = await this.pool.query<{
      mac_address: string; room_id: number; room_code: string; floor_number: number; device_type: string; current_status: string; last_seen: Date | null;
    }>(`
      SELECT d.mac_address, d.room_id, r.room_code, f.floor_number, d.device_type, d.current_status, d.last_seen
      FROM devices d JOIN rooms r ON r.id = d.room_id JOIN floors f ON f.id = r.floor_id
      ORDER BY f.floor_number, r.room_code, d.mac_address
    `);
    return result.rows;
  }

  async createDevice(input: { macAddress: string; roomId: number; deviceType: string }) {
    await this.pool.query(`
      INSERT INTO devices (mac_address, room_id, device_type, current_status)
      VALUES ($1, $2, $3, 'OFFLINE')
      ON CONFLICT (mac_address) DO UPDATE SET room_id = EXCLUDED.room_id, device_type = EXCLUDED.device_type
    `, [input.macAddress.toUpperCase(), input.roomId, input.deviceType]);
  }

  async createRoom(input: { roomCode: string; floorNumber: number; areaM2?: number }) {
    // Get or create floor for building_id = 1
    const floorResult = await this.pool.query<{ id: number }>(`
      INSERT INTO floors (building_id, floor_number) VALUES (1, $1)
      ON CONFLICT (building_id, floor_number) DO UPDATE SET floor_number = EXCLUDED.floor_number
      RETURNING id
    `, [input.floorNumber]);
    const floorId = floorResult.rows[0].id;

    const roomResult = await this.pool.query<{ id: number; room_code: string; floor_number: number }>(`
      INSERT INTO rooms (floor_id, room_code, area_m2, is_active) VALUES ($1, $2, $3, true)
      ON CONFLICT (floor_id, room_code) DO UPDATE SET is_active = true, area_m2 = EXCLUDED.area_m2
      RETURNING id, room_code, $4::integer AS floor_number
    `, [floorId, input.roomCode, input.areaM2 ?? 30, input.floorNumber]);
    return roomResult.rows[0];
  }
}
