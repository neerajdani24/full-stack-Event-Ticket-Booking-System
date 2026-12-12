import bcrypt from 'bcryptjs';
import request from 'supertest';
import type { Express } from 'express';
import type { PrismaClient } from '../../generated/test-client';

export interface SeededUser {
  id: string;
  email: string;
  token: string;
  role: string;
}

/**
 * Creates a user directly in the DB (supporting ADMIN role) and logs in via API to obtain a real JWT.
 */
export async function createAuthenticatedUser(
  app: Express,
  prisma: PrismaClient,
  options: {
    name?: string;
    email: string;
    password?: string;
    role?: 'USER' | 'ADMIN';
  }
): Promise<SeededUser> {
  const password = options.password ?? 'Password123!';
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      name: options.name ?? 'Test User',
      email: options.email.toLowerCase(),
      passwordHash,
      role: options.role ?? 'USER',
    },
  });

  const loginRes = await request(app).post('/api/auth/login').send({
    email: user.email,
    password,
  });

  return {
    id: user.id,
    email: user.email,
    token: loginRes.body.token as string,
    role: user.role,
  };
}
