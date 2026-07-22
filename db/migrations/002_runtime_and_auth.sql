CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'MANAGER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE room_runtime_state (
  room_id INTEGER PRIMARY KEY REFERENCES rooms(id),
  unoccupied_since TIMESTAMPTZ,
  last_telemetry_at TIMESTAMPTZ,
  last_power_w DOUBLE PRECISION,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE device_commands (
  id UUID PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id),
  command_type VARCHAR(30) NOT NULL,
  payload JSONB NOT NULL,
  source VARCHAR(30) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ
);
CREATE INDEX idx_device_commands_room_created ON device_commands (room_id, created_at DESC);
