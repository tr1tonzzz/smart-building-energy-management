import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';

import { database } from '../infra/database.js';

const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@sbems.local').toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD ?? 'change-me-now';
if (password.length < 10) throw new Error('SEED_ADMIN_PASSWORD must contain at least 10 characters.');
const client = await database.connect();
try {
  await client.query('BEGIN');
  await client.query(`INSERT INTO users (id, email, password_hash, role) VALUES ($1, $2, $3, 'ADMIN') ON CONFLICT (email) DO NOTHING`,
    [randomUUID(), email, await bcrypt.hash(password, 12)]);
  const building = await client.query<{ id: number }>(`INSERT INTO buildings (name, address) VALUES ('SBEMS Demo Building', 'Local demo') ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`);
  const buildingId = building.rows[0]!.id;
  const floor = await client.query<{ id: number }>(`INSERT INTO floors (building_id, floor_number) VALUES ($1, 1) ON CONFLICT (building_id, floor_number) DO UPDATE SET floor_number = EXCLUDED.floor_number RETURNING id`, [buildingId]);
  const floorId = floor.rows[0]!.id;
  const rooms = [{ code: '101', mac: 'AA:BB:CC:11:22:33' }, { code: '102', mac: 'AA:BB:CC:11:22:34' }, { code: '103', mac: 'AA:BB:CC:11:22:35' }];
  for (const room of rooms) {
    const insertedRoom = await client.query<{ id: number }>(`INSERT INTO rooms (floor_id, room_code, area_m2) VALUES ($1, $2, 25) ON CONFLICT (floor_id, room_code) DO UPDATE SET room_code = EXCLUDED.room_code RETURNING id`, [floorId, room.code]);
    await client.query(`INSERT INTO devices (mac_address, room_id, device_type) VALUES ($1, $2, 'ESP32_GW') ON CONFLICT (mac_address) DO UPDATE SET room_id = EXCLUDED.room_id`, [room.mac, insertedRoom.rows[0]!.id]);
  }
  await client.query('COMMIT');
  console.log(`Seeded ${email}; rooms 101-103; device MACs AA:BB:CC:11:22:33-35.`);
} catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); await database.end(); }
