import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BookingService } from '../../src/services/BookingService';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../src/errors/AppError';
import type { EventRecord } from '../../src/repositories/EventRepository';
import type {
  BookingWithEvent,
  IBookingRepository,
} from '../../src/repositories/BookingRepository';

function createMockBookingRepo(initialEvents: EventRecord[]): IBookingRepository & {
  _events: EventRecord[];
  _bookings: BookingWithEvent[];
} {
  const events = initialEvents.map((e) => ({ ...e }));
  const bookings: BookingWithEvent[] = [];
  let seq = 1;

  return {
    _events: events,
    _bookings: bookings,

    bookTickets: vi.fn(async ({ userId, eventId, tickets, now }) => {
      const event = events.find((e) => e.id === eventId);
      if (!event) throw new NotFoundError('Event not found');
      if (event.dateTime <= now) {
        throw new BadRequestError('Cannot book tickets for an event that has already started or passed');
      }
      if (tickets > event.seatsAvailable) {
        throw new ConflictError(`Only ${event.seatsAvailable} seat(s) available`);
      }

      event.seatsAvailable -= tickets;
      const totalPrice = Math.round(event.ticketPrice * tickets * 100) / 100;
      const booking: BookingWithEvent = {
        id: `bkg-${seq++}`,
        userId,
        eventId,
        tickets,
        totalPrice,
        bookedAt: now,
        status: 'confirmed',
        event: { ...event },
      };
      bookings.push(booking);
      return { booking, event: { ...event } };
    }),

    addSeats: vi.fn(async (eventId, seats) => {
      const event = events.find((e) => e.id === eventId);
      if (!event) throw new NotFoundError('Event not found');
      event.seatsAvailable += seats;
      return { ...event };
    }),

    findByUserId: vi.fn(async (userId) => {
      return bookings
        .filter((b) => b.userId === userId)
        .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime());
    }),

    cancelBooking: vi.fn(async ({ bookingId, userId, now }) => {
      const booking = bookings.find((b) => b.id === bookingId);
      if (!booking) throw new NotFoundError('Booking not found');
      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }
      if (booking.status === 'cancelled') {
        throw new ConflictError('Booking is already cancelled');
      }
      const event = events.find((e) => e.id === booking.eventId)!;
      if (event.dateTime <= now) {
        throw new BadRequestError('Cannot cancel a booking after the event has started');
      }

      booking.status = 'cancelled';
      event.seatsAvailable += booking.tickets;
      booking.event = { ...event };
      return { booking: { ...booking }, event: { ...event } };
    }),
  };
}

describe('BookingService (Unit)', () => {
  const fixedNow = new Date('2026-12-10T12:00:00.000Z');
  let bookingRepo: ReturnType<typeof createMockBookingRepo>;
  let bookingService: BookingService;

  beforeEach(() => {
    bookingRepo = createMockBookingRepo([
      {
        id: 'evt-future',
        eventCode: 'FUT-1',
        name: 'Future Concert',
        venue: 'Arena 1',
        category: 'concert',
        dateTime: new Date('2026-12-20T18:00:00.000Z'),
        ticketPrice: 49.99,
        seatsAvailable: 10,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        id: 'evt-past',
        eventCode: 'PAST-1',
        name: 'Past Show',
        venue: 'Old Hall',
        category: 'theatre',
        dateTime: new Date('2026-12-01T18:00:00.000Z'),
        ticketPrice: 30,
        seatsAvailable: 10,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
    ]);
    bookingService = new BookingService(bookingRepo, () => fixedNow);
  });

  it('books whole-number tickets, calculates exact totalPrice, and decrements seatsAvailable', async () => {
    const result = await bookingService.bookTickets('user-1', 'evt-future', { tickets: 3 });

    expect(result.booking.tickets).toBe(3);
    expect(result.booking.totalPrice).toBe(149.97);
    expect(result.booking.status).toBe('confirmed');
    expect(result.event.seatsAvailable).toBe(7);
  });

  it('rejects non-integer, zero, negative, or excessive ticket counts without changing seats', async () => {
    await expect(
      bookingService.bookTickets('user-1', 'evt-future', { tickets: 0 })
    ).rejects.toThrow(BadRequestError);
    await expect(
      bookingService.bookTickets('user-1', 'evt-future', { tickets: -2 })
    ).rejects.toThrow(BadRequestError);
    await expect(
      bookingService.bookTickets('user-1', 'evt-future', { tickets: 1.5 })
    ).rejects.toThrow(BadRequestError);
    await expect(
      bookingService.bookTickets('user-1', 'evt-future', { tickets: 11 })
    ).rejects.toThrow(ConflictError);

    expect(bookingRepo._events[0].seatsAvailable).toBe(10);
  });

  it('rejects booking a past event', async () => {
    await expect(
      bookingService.bookTickets('user-1', 'evt-past', { tickets: 1 })
    ).rejects.toThrow(BadRequestError);
  });

  it('allows owner to cancel before event starts, restores seats, and blocks double cancel', async () => {
    const booked = await bookingService.bookTickets('user-1', 'evt-future', { tickets: 4 });
    expect(bookingRepo._events[0].seatsAvailable).toBe(6);

    await expect(
      bookingService.cancelBooking('user-2', booked.booking.id)
    ).rejects.toThrow(ForbiddenError);

    const cancelled = await bookingService.cancelBooking('user-1', booked.booking.id);
    expect(cancelled.booking.status).toBe('cancelled');
    expect(cancelled.event.seatsAvailable).toBe(10);

    await expect(
      bookingService.cancelBooking('user-1', booked.booking.id)
    ).rejects.toThrow(ConflictError);
  });

  it('validates addSeats as a positive whole integer', async () => {
    await expect(bookingService.addSeats('evt-future', { seats: 0 })).rejects.toThrow(
      BadRequestError
    );
    await expect(bookingService.addSeats('evt-future', { seats: 2.5 })).rejects.toThrow(
      BadRequestError
    );

    const updated = await bookingService.addSeats('evt-future', { seats: 25 });
    expect(updated.seatsAvailable).toBe(35);
  });
});
