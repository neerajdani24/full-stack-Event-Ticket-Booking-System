import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../src/app';
import { createTestDb, type TestDbContext } from '../helpers/testDb';
import { createAuthenticatedUser, type SeededUser } from '../helpers/authHelper';

describe('Events API (Integration)', () => {
  let db: TestDbContext;
  let app: Express;
  let adminUser: SeededUser;
  let regularUser: SeededUser;

  const futureIso = (daysFromNow: number): string => {
    const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
    return d.toISOString();
  };

  beforeAll(async () => {
    db = await createTestDb('events-api');
    app = createApp({
      prisma: db.prisma,
      jwtSecret: 'integration-test-secret',
      jwtExpiresIn: '1h',
    });
  });

  beforeEach(async () => {
    await db.reset();
    adminUser = await createAuthenticatedUser(app, db.prisma, {
      name: 'Admin',
      email: 'admin@test.com',
      role: 'ADMIN',
    });
    regularUser = await createAuthenticatedUser(app, db.prisma, {
      name: 'Customer',
      email: 'user@test.com',
      role: 'USER',
    });
  });

  afterAll(async () => {
    await db.cleanup();
  });

  it('rejects unauthenticated access to GET /api/events', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('forbids non-admin users from creating, updating, or deleting events', async () => {
    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${regularUser.token}`)
      .send({
        eventCode: 'USER-TRY',
        name: 'Unauthorized Event',
        venue: 'Hall X',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 50,
        seatsAvailable: 100,
      });
    expect(createRes.status).toBe(403);

    const adminCreate = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: 'ADM-1',
        name: 'Admin Event',
        venue: 'Hall A',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 50,
        seatsAvailable: 100,
      });
    const eventId = adminCreate.body.event.id;

    const updateRes = await request(app)
      .put(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${regularUser.token}`)
      .send({ name: 'Hacked' });
    expect(updateRes.status).toBe(403);

    const deleteRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${regularUser.token}`);
    expect(deleteRes.status).toBe(403);
  });

  it('allows Admin to create, update, and delete events while enforcing unique eventCode', async () => {
    const res1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: 'SYMP-2026',
        name: 'Symphony Gala',
        venue: 'Grand Opera House',
        category: 'concert',
        dateTime: futureIso(10),
        ticketPrice: 120,
        seatsAvailable: 200,
      });
    expect(res1.status).toBe(201);
    expect(res1.body.event.eventCode).toBe('SYMP-2026');

    const dup = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: 'SYMP-2026',
        name: 'Duplicate Code Show',
        venue: 'Other Venue',
        category: 'concert',
        dateTime: futureIso(12),
        ticketPrice: 80,
        seatsAvailable: 100,
      });
    expect(dup.status).toBe(409);

    const updated = await request(app)
      .put(`/api/events/${res1.body.event.id}`)
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({ ticketPrice: 135, venue: 'Royal Opera Hall' });
    expect(updated.status).toBe(200);
    expect(updated.body.event.ticketPrice).toBe(135);
    expect(updated.body.event.venue).toBe('Royal Opera Hall');

    const deleted = await request(app)
      .delete(`/api/events/${res1.body.event.id}`)
      .set('Authorization', `Bearer ${adminUser.token}`);
    expect(deleted.status).toBe(200);

    const listAfter = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${regularUser.token}`);
    expect(listAfter.body.events).toHaveLength(0);
  });

  it('GET /api/events returns only upcoming events sorted chronologically', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: 'OLD-1',
        name: 'Yesterday Show',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: futureIso(-2),
        ticketPrice: 40,
        seatsAvailable: 50,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: 'LATER-1',
        name: 'Next Month Show',
        venue: 'Arena B',
        category: 'sports',
        dateTime: futureIso(30),
        ticketPrice: 90,
        seatsAvailable: 500,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: 'SOON-1',
        name: 'This Week Show',
        venue: 'Arena A',
        category: 'concert',
        dateTime: futureIso(3),
        ticketPrice: 60,
        seatsAvailable: 150,
      });

    const listRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${regularUser.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.events).toHaveLength(2);
    expect(listRes.body.events[0].eventCode).toBe('SOON-1');
    expect(listRes.body.events[1].eventCode).toBe('LATER-1');
  });

  it('GET /api/events/search filters by name, venue, category, date range, and price range', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: 'JAZZ-1',
        name: 'Midnight Jazz Festival',
        venue: 'Blue Note Club',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 45,
        seatsAvailable: 80,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: 'TECH-1',
        name: 'Cloud Engineering Summit',
        venue: 'Tech Hub Center',
        category: 'conference',
        dateTime: futureIso(20),
        ticketPrice: 250,
        seatsAvailable: 400,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: 'CUP-1',
        name: 'Championship Finals',
        venue: 'National Stadium',
        category: 'sports',
        dateTime: futureIso(10),
        ticketPrice: 120,
        seatsAvailable: 1000,
      });

    const byName = await request(app)
      .get('/api/events/search?name=Jazz')
      .set('Authorization', `Bearer ${regularUser.token}`);
    expect(byName.status).toBe(200);
    expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['JAZZ-1']);

    const byVenue = await request(app)
      .get('/api/events/search?venue=Stadium')
      .set('Authorization', `Bearer ${regularUser.token}`);
    expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CUP-1']);

    const byCategory = await request(app)
      .get('/api/events/search?category=conference')
      .set('Authorization', `Bearer ${regularUser.token}`);
    expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['TECH-1']);

    const byPrice = await request(app)
      .get('/api/events/search?minPrice=50&maxPrice=150')
      .set('Authorization', `Bearer ${regularUser.token}`);
    expect(byPrice.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CUP-1']);

    const byDateRange = await request(app)
      .get(`/api/events/search?startDate=${encodeURIComponent(futureIso(8))}&endDate=${encodeURIComponent(futureIso(15))}`)
      .set('Authorization', `Bearer ${regularUser.token}`);
    expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual(['CUP-1']);
  });
});
