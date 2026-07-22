import bcrypt from 'bcryptjs';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import type { NextFunction, Request, Response } from 'express';

import { config } from './config.js';

export interface AuthenticatedRequest extends Request {
  user?: { id: string; role: 'ADMIN' | 'MANAGER' };
}

export function createAccessToken(user: { id: string; role: 'ADMIN' | 'MANAGER' }): string {
  return jwt.sign(user, config.JWT_SECRET, { expiresIn: '8h', issuer: 'sbems-api' });
}

export function requireAuth(request: AuthenticatedRequest, response: Response, next: NextFunction): void {
  const token = request.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) {
    response.status(401).json({ status: 'error', code: 'UNAUTHORIZED', message: 'Missing bearer token.' });
    return;
  }
  try {
    const payload = jwt.verify(token, config.JWT_SECRET, { issuer: 'sbems-api' }) as JwtPayload;
    if (typeof payload.id !== 'string' || (payload.role !== 'ADMIN' && payload.role !== 'MANAGER')) throw new Error();
    request.user = { id: payload.id, role: payload.role };
    next();
  } catch {
    response.status(401).json({ status: 'error', code: 'UNAUTHORIZED', message: 'Invalid or expired token.' });
  }
}

export async function passwordsMatch(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
