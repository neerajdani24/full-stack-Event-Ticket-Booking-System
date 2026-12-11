import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../src/app';
import { createTestDb, type TestDbContext } from '../helpers/testDb';
import { createAuthenticatedUser, type SeededUser } from '../helpers/authHelper';

describe('Bookings API (Integration)', () => {
  let db: TestDbContext;
  let app: Express;
  let adminUser: SeededUser;
  let alice: SeededUser;
  let bob: SeededUser;

  const offsetIso = (days: number): string =>
    new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

  beforeAll(async () => {
    db = await createTestDb('bookings-api');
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
      email: 'admin@bookings.test',
      role: 'ADMIN',
    });
    alice = await createAuthenticatedUser(app, db.prisma, {
      name: 'Alice',
      email: 'alice@bookings.test',
      role: 'USER',
    });
    bob = await createAuthenticatedUser(app, db.prisma, {
      name: 'Bob',
      email: 'bob@bookings.test',
      role: 'USER',
    });
  });

  afterAll(async () => {
    await db.cleanup();
  });

  async function seedEvent(overrides: Partial<{
    eventCode: string;
    name: string;
    dateTime: string;
    ticketPrice: number;
    seatsAvailable: number;
  }> = {}) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({
        eventCode: overrides.eventCode ?? 'LIVE-101',
        name: overrides.name ?? 'Live Stadium Show',
        venue: 'City Arena',
        category: 'concert',
        dateTime: overrides.dateTime ?? offsetIso(7),
        ticketPrice: overrides.ticketPrice ?? 75,
        seatsAvailable: overrides.seatsAvailable ?? 10,
      });
    return res.body.event as { id: string; seatsAvailable: number; ticketPrice: number };
  }

  it('books tickets, records totalPrice and status, and decrements seatsAvailable', async () => {
    const evt = await seedEvent({ ticketPrice: 45, seatsAvailable: 8 });

    const bookRes = await request(app)
      .post(`/api/events/${evt.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 3 });

    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking).toMatchObject({
      userId: alice.id,
      eventId: evt.id,
      tickets: 3,
      totalPrice: 135,
      status: 'confirmed',
    });
    expect(bookRes.body.booking.bookedAt).toBeDefined();
    expect(bookRes.body.event.seatsAvailable).toBe(5);

    const myBookings = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(myBookings.status).toBe(200);
    expect(myBookings.body.bookings).toHaveLength(1);
    expect(myBookings.body.bookings[0].event.name).toBe('Live Stadium Show');
  });

  it('rejects invalid ticket counts or overbooking without altering seatsAvailable', async () => {
    const evt = await seedEvent({ seatsAvailable: 4 });

    for (const bad of [0, -1, 1.5, 'two']) {
      const badRes = await request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ tickets: bad });
      expect(badRes.status).toBe(400);
    }

    const overRes = await request(app)
      .post(`/api/events/${evt.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 5 });
    expect(overRes.status).toBe(409);

    const eventsRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(eventsRes.body.events[0].seatsAvailable).toBe(4);
  });

  it('rejects booking a past event', async () => {
    const pastEvt = await seedEvent({
      eventCode: 'PAST-101',
      dateTime: offsetIso(-1),
      seatsAvailable: 20,
    });

    const res = await request(app)
      .post(`/api/events/${pastEvt.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/past|started/i);
  });

  it('enforces cancellation ownership, restores seats, prevents double cancellation, and blocks post-start cancellation', async () => {
    const evt = await seedEvent({ seatsAvailable: 10 });

    const booked = await request(app)
      .post(`/api/events/${evt.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 4 });
    const bookingId = booked.body.booking.id as string;

    // Another user cannot cancel Alice's booking
    const bobAttempt = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${bob.token}`);
    expect(bobAttempt.status).toBe(403);

    // Alice cancels successfully -> seats return to 10
    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');
    expect(cancelRes.body.event.seatsAvailable).toBe(10);

    // Cannot cancel twice
    const secondCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(secondCancel.status).toBe(409);

    // Booking for an event that then becomes in the past cannot be cancelled
    const soonBooking = await request(app)
      .post(`/api/events/${evt.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 2 });
    await db.prisma.event.update({
      where: { id: evt.id },
      data: { dateTime: new Date(Date.now() - 60_000) },
    });

    const lateCancel = await request(app)
      .post(`/api/bookings/${soonBooking.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(lateCancel.status).toBe(400);
  });

  it('allows Admin to add seats to an event and forbids regular users from adding seats', async () => {
    const evt = await seedEvent({ seatsAvailable: 5 });

    const forbidden = await request(app)
      .post(`/api/events/${evt.id}/add-seats`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ seats: 50 });
    expect(forbidden.status).toBe(403);

    const invalid = await request(app)
      .post(`/api/events/${evt.id}/add-seats`)
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({ seats: -10 });
    expect(invalid.status).toBe(400);

    const added = await request(app)
      .post(`/api/events/${evt.id}/add-seats`)
      .set('Authorization', `Bearer ${adminUser.token}`)
      .send({ seats: 50 });
    expect(added.status).toBe(200);
    expect(added.body.event.seatsAvailable).toBe(55);
  });

  it('rejects booking when event becomes sold out and returns 404 for unknown IDs', async () => {
    const evt = await seedEvent({ eventCode: 'LAST-2', seatsAvailable: 2 });

    const ok = await request(app)
      .post(`/api/events/${evt.id}/book`)
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 2 });
    expect(ok.status).toBe(201);
    expect(ok.body.event.seatsAvailable).toBe(0);

    const soldOut = await request(app)
      .post(`/api/events/${evt.id}/book`)
      .set('Authorization', `Bearer ${bob.token}`)
      .send({ tickets: 1 });
    expect(soldOut.status).toBe(409);
    expect(soldOut.body.error).toMatch(/sold out/i);

    const missingEvent = await request(app)
      .post('/api/events/non-existent-id/book')
      .set('Authorization', `Bearer ${alice.token}`)
      .send({ tickets: 1 });
    expect(missingEvent.status).toBe(404);

    const missingBooking = await request(app)
      .post('/api/bookings/non-existent-id/cancel')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(missingBooking.status).toBe(404);
  });

  it('prevents overbooking when two concurrent requests compete for the last remaining seats', async () => {
    const evt = await seedEvent({ eventCode: 'RACE-2', seatsAvailable: 2 });

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ tickets: 2 }),
      request(app)
        .post(`/api/events/${evt.id}/book`)
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ tickets: 2 }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const refreshed = await db.prisma.event.findUnique({ where: { id: evt.id } });
    expect(refreshed?.seatsAvailable).toBe(0);

    const confirmedBookings = await db.prisma.booking.findMany({
      where: { eventId: evt.id, status: 'confirmed' },
    });
    expect(confirmedBookings).toHaveLength(1);
    expect(confirmedBookings[0].tickets).toBe(2);
  });
});
