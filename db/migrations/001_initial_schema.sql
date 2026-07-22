-- Run once against a clean TimescaleDB database.
CREATE EXTENSION IF NOT EXISTS timescaledb;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE buildings (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  address VARCHAR(255)
);

CREATE TABLE floors (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  building_id INTEGER NOT NULL REFERENCES buildings(id),
  floor_number INTEGER NOT NULL,
  UNIQUE (building_id, floor_number)
);

CREATE TABLE rooms (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  floor_id INTEGER NOT NULL REFERENCES floors(id),
  room_code VARCHAR(50) NOT NULL,
  area_m2 DOUBLE PRECISION,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (floor_id, room_code)
);

CREATE TABLE devices (
  mac_address VARCHAR(17) PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id),
  device_type VARCHAR(30) NOT NULL,
  current_status VARCHAR(20) NOT NULL DEFAULT 'OFFLINE',
  last_seen TIMESTAMPTZ
);

CREATE TABLE sensor_telemetry (
  time TIMESTAMPTZ NOT NULL,
  device_mac VARCHAR(17) NOT NULL REFERENCES devices(mac_address),
  room_id INTEGER NOT NULL REFERENCES rooms(id),
  temp_c DOUBLE PRECISION,
  hum_pct DOUBLE PRECISION,
  lux INTEGER,
  occupancy BOOLEAN NOT NULL,
  power_w DOUBLE PRECISION NOT NULL CHECK (power_w >= 0),
  energy_kwh DOUBLE PRECISION CHECK (energy_kwh IS NULL OR energy_kwh >= 0),
  PRIMARY KEY (time, device_mac, room_id)
);
SELECT create_hypertable('sensor_telemetry', by_range('time'), if_not_exists => TRUE);
CREATE INDEX idx_sensor_telemetry_room_time ON sensor_telemetry (room_id, time DESC);

CREATE TABLE waste_events (
  id UUID PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ,
  wasted_kwh DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (wasted_kwh >= 0),
  calculated_cost_vnd DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (calculated_cost_vnd >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'ONGOING' CHECK (status IN ('ONGOING', 'RESOLVED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_waste_events_room_status ON waste_events (room_id, status);
CREATE UNIQUE INDEX one_ongoing_waste_event_per_room ON waste_events (room_id) WHERE status = 'ONGOING';
