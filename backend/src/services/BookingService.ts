import { z } from 'zod';
import type { EventRecord } from '../repositories/EventRepository';
import type {
  BookingMutationResult,
  BookingWithEvent,
  IBookingRepository,
} from '../repositories/BookingRepository';
import { parseOrThrow } from '../utils/validate';

const bookTicketsSchema = z.object({
  tickets: z
    .number({ message: 'Ticket count must be a whole number' })
    .int('Ticket count must be a whole number')
    .min(1, 'At least 1 ticket must be booked'),
});

const addSeatsSchema = z.object({
  seats: z
    .number({ message: 'Seats must be a whole number' })
    .int('Seats must be a whole number')
    .min(1, 'At least 1 seat must be added'),
});

/**
 * Coordinates ticket booking, seat replenishment, and booking cancellation rules.
 */
export class BookingService {
  constructor(
    private readonly bookingRepo: IBookingRepository,
    private readonly now: () => Date = () => new Date()
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    input: unknown
  ): Promise<BookingMutationResult> {
    const data = parseOrThrow(bookTicketsSchema, input, 'Invalid booking request');
    return this.bookingRepo.bookTickets({
      userId,
      eventId,
      tickets: data.tickets,
      now: this.now(),
    });
  }

  async addSeats(eventId: string, input: unknown): Promise<EventRecord> {
    const data = parseOrThrow(addSeatsSchema, input, 'Invalid seat addition request');
    return this.bookingRepo.addSeats(eventId, data.seats);
  }

  async getMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepo.findByUserId(userId);
  }

  async cancelBooking(userId: string, bookingId: string): Promise<BookingMutationResult> {
    return this.bookingRepo.cancelBooking({
      bookingId,
      userId,
      now: this.now(),
    });
  }
}
