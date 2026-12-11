import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../src/app';
import { createTestDb, type TestDbContext } from '../helpers/testDb';

describe('Auth API (Integration)', () => {
  let db: TestDbContext;
  let app: Express;

  beforeAll(async () => {
    db = await createTestDb('auth-api');
    app = createApp({
      prisma: db.prisma,
      jwtSecret: 'integration-test-secret',
      jwtExpiresIn: '1h',
    });
  });

  beforeEach(async () => {
    await db.reset();
  });

  afterAll(async () => {
    await db.cleanup();
  });

  it('POST /api/auth/register creates a USER account and returns a JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Neeraj Dani',
      email: 'neeraj@example.com',
      password: 'StrongPassword123',
      role: 'ADMIN', // Must be ignored; public registration always assigns USER
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Neeraj Dani',
      email: 'neeraj@example.com',
      role: 'USER',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(typeof res.body.token).toBe('string');
  });

  it('POST /api/auth/register returns 409 on duplicate email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'dup@example.com',
      password: 'Password123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'dup@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it('POST /api/auth/register returns 400 for invalid fields', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'invalid-email',
      password: '12',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('POST /api/auth/login authenticates user and returns token', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'Password123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'Password123',
    });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('login@example.com');
    expect(typeof res.body.token).toBe('string');
  });

  it('POST /api/auth/login rejects invalid credentials with 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'Password123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'WrongPassword',
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid/i);
  });

  it('GET /api/auth/me enforces JWT authentication', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const invalid = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-real-token');
    expect(invalid.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Me User',
      email: 'me@example.com',
      password: 'Password123',
    });

    const ok = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe('me@example.com');
  });
});
