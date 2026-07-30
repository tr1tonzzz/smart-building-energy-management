import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';

import { createAccessToken, passwordsMatch, requireAuth, type AuthenticatedRequest } from './auth.js';
import { config } from './config.js';
import { SbemsRepository } from './infra/sbems-repository.js';
import { ControlService } from './services/control-service.js';

interface AppDependencies { repository?: SbemsRepository; controls?: ControlService; }
const roomIdSchema = z.coerce.number().int().positive();
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const controlSchema = z.object({ device_type: z.enum(['HVAC', 'LIGHT']), action: z.enum(['ON', 'OFF']) });

export function createApp(dependencies: AppDependencies = {}) {
  const app = express();
  app.use(cors({ origin: config.CORS_ORIGIN }));
  app.use(express.json());
  const repository = () => {
    if (!dependencies.repository) throw new Error('Repository not configured.');
    return dependencies.repository;
  };

  app.get('/health', (_request, response) => response.json({ status: 'ok' }));
  app.get('/api/v1', (_request, response) => response.json({ service: 'SBEMS API', version: '1.0.0' }));

  app.post('/api/v1/auth/login', async (request, response, next) => {
    try {
      const credentials = loginSchema.parse(request.body);
      const user = await repository().findUser(credentials.email);
      if (!user || !(await passwordsMatch(credentials.password, user.password_hash))) {
        response.status(401).json({ status: 'error', code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
        return;
      }
      response.json({ status: 'success', data: { access_token: createAccessToken(user), role: user.role, email: user.email } });
    } catch (error) { next(error); }
  });

  app.get('/api/v1/rooms', requireAuth, async (_request: AuthenticatedRequest, response, next) => {
    try { response.json({ status: 'success', data: await repository().listRooms() }); } catch (error) { next(error); }
  });
  app.get('/api/v1/rooms/:roomId/telemetry/latest', requireAuth, async (request, response, next) => {
    try {
      const roomId = roomIdSchema.parse(request.params.roomId); const telemetry = await repository().latestTelemetry(roomId);
      if (!telemetry) { response.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'No telemetry found.' }); return; }
      const waste = await repository().currentEwr(roomId);
      response.json({ status: 'success', data: { room_id: roomId, timestamp: telemetry.time, temperature: telemetry.temp_c,
        humidity: telemetry.hum_pct, lux: telemetry.lux, occupancy: telemetry.occupancy, power_w: telemetry.power_w, is_wasting: waste !== null } });
    } catch (error) { next(error); }
  });
  app.get('/api/v1/rooms/:roomId/telemetry/history', requireAuth, async (request, response, next) => {
    try {
      const roomId = roomIdSchema.parse(request.params.roomId); const range = z.enum(['1h', '24h', '7d', '30d']).catch('24h').parse(request.query.range);
      const data = await repository().history(roomId, range);
      response.json({ status: 'success', meta: { range, total_points: data.length }, data });
    } catch (error) { next(error); }
  });
  app.get('/api/v1/analytics/ewr/rooms/:roomId/current', requireAuth, async (request, response, next) => {
    try {
      const event = await repository().currentEwr(roomIdSchema.parse(request.params.roomId));
      response.json({ status: 'success', data: event ? { is_wasting_now: true, ongoing_wasted_time_minutes: Math.floor((Date.now() - event.start_time.getTime()) / 60_000), ongoing_wasted_kwh: event.wasted_kwh, estimated_cost_lost_vnd: event.calculated_cost_vnd } : { is_wasting_now: false, ongoing_wasted_time_minutes: 0, ongoing_wasted_kwh: 0, estimated_cost_lost_vnd: 0 } });
    } catch (error) { next(error); }
  });
  app.get('/api/v1/analytics/reports/monthly', requireAuth, async (request, response, next) => {
    try {
      const now = new Date();
      const month = z.coerce.number().int().min(1).max(12).catch(now.getMonth() + 1).parse(request.query.month);
      const year = z.coerce.number().int().min(2020).max(2100).catch(now.getFullYear()).parse(request.query.year);
      const data = await repository().monthlyReport(month, year);
      response.json({ status: 'success', data });
    } catch (error) { next(error); }
  });
  app.post('/api/v1/rooms/:roomId/control', requireAuth, async (request, response, next) => {
    try {
      const roomId = roomIdSchema.parse(request.params.roomId); const command = controlSchema.parse(request.body);
      if (!dependencies.controls) throw new Error('Control service not configured.');
      const result = await dependencies.controls.sendRelayCommand(roomId, command.device_type, command.action, 'MANUAL_WEB');
      response.status(202).json({ status: 'success', data: result, message: 'Command queued; wait for device ACK.' });
    } catch (error) { next(error); }
  });

  app.post('/api/v1/rooms', requireAuth, async (request, response, next) => {
    try {
      const createRoomSchema = z.object({
        room_code: z.string().min(1),
        floor_number: z.coerce.number().int().min(1),
        area_m2: z.coerce.number().positive().optional(),
      });
      const body = createRoomSchema.parse(request.body);
      const newRoom = await repository().createRoom({ roomCode: body.room_code, floorNumber: body.floor_number, areaM2: body.area_m2 });
      response.status(201).json({ status: 'success', data: newRoom });
    } catch (error) { next(error); }
  });

  app.get('/api/v1/devices', requireAuth, async (_request: AuthenticatedRequest, response, next) => {
    try {
      const devices = await repository().listDevices();
      response.json({ status: 'success', data: devices });
    } catch (error) { next(error); }
  });

  app.post('/api/v1/devices', requireAuth, async (request, response, next) => {
    try {
      const createDeviceSchema = z.object({
        mac_address: z.string().min(12),
        room_id: z.coerce.number().int().positive(),
        device_type: z.string().default('ESP32_NODE_GATEWAY'),
      });
      const body = createDeviceSchema.parse(request.body);
      await repository().createDevice({ macAddress: body.mac_address, roomId: body.room_id, deviceType: body.device_type });
      response.status(201).json({ status: 'success', message: 'Device bound successfully.' });
    } catch (error) { next(error); }
  });

  app.use((error: unknown, _request: Request, response: Response, _next: NextFunction) => {
    if (error instanceof z.ZodError) { response.status(400).json({ status: 'error', code: 'VALIDATION_ERROR', message: error.issues[0]?.message }); return; }
    console.error(error); response.status(500).json({ status: 'error', code: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  });
  return app;
}
