import type { PrismaClient } from '@prisma/client';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError';
import type { EventRecord } from './EventRepository';
import { calculateTotalPrice } from '../utils/pricing';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: Date;
  status: string;
}

export interface BookingWithEvent extends BookingRecord {
  event: EventRecord;
}

export interface BookTicketsParams {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export interface CancelBookingParams {
  bookingId: string;
  userId: string;
  now: Date;
}

export interface BookingMutationResult {
  booking: BookingWithEvent;
  event: EventRecord;
}

export interface IBookingRepository {
  bookTickets(params: BookTicketsParams): Promise<BookingMutationResult>;
  addSeats(eventId: string, seats: number): Promise<EventRecord>;
  findByUserId(userId: string): Promise<BookingWithEvent[]>;
  cancelBooking(params: CancelBookingParams): Promise<BookingMutationResult>;
}

/**
 * Prisma-backed repository performing atomic SQLite transactions for ticket bookings and cancellations.
 */
export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async bookTickets(params: BookTicketsParams): Promise<BookingMutationResult> {
    const { userId, eventId, tickets, now } = params;

    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (event.dateTime <= now) {
        throw new BadRequestError(
          'Cannot book tickets for an event that has already started or passed'
        );
      }

      // Conditional decrement guarantees seatsAvailable never drops below zero under concurrent bookings
      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          seatsAvailable: { gte: tickets },
        },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      if (updated.count === 0) {
        throw new ConflictError(
          event.seatsAvailable === 0
            ? 'This event is sold out'
            : `Only ${event.seatsAvailable} seat(s) available`
        );
      }

      const totalPrice = calculateTotalPrice(event.ticketPrice, tickets);

      const booking = await tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          bookedAt: now,
          status: 'confirmed',
        },
        include: {
          event: true,
        },
      });

      return { booking, event: booking.event };
    });
  }

  async addSeats(eventId: string, seats: number): Promise<EventRecord> {
    const existing = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    return this.prisma.event.update({
      where: { id: eventId },
      data: {
        seatsAvailable: { increment: seats },
      },
    });
  }

  async findByUserId(userId: string): Promise<BookingWithEvent[]> {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async cancelBooking(params: CancelBookingParams): Promise<BookingMutationResult> {
    const { bookingId, userId, now } = params;

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!existing) {
        throw new NotFoundError('Booking not found');
      }

      if (existing.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }

      if (existing.status === 'cancelled') {
        throw new ConflictError('Booking is already cancelled');
      }

      if (existing.event.dateTime <= now) {
        throw new BadRequestError('Cannot cancel a booking after the event has started');
      }

      // Guard against concurrent double-cancellation
      const transitioned = await tx.booking.updateMany({
        where: {
          id: bookingId,
          status: 'confirmed',
        },
        data: { status: 'cancelled' },
      });

      if (transitioned.count === 0) {
        throw new ConflictError('Booking is already cancelled');
      }

      const updatedEvent = await tx.event.update({
        where: { id: existing.eventId },
        data: {
          seatsAvailable: { increment: existing.tickets },
        },
      });

      const updatedBooking: BookingWithEvent = {
        ...existing,
        status: 'cancelled',
        event: updatedEvent,
      };

      return { booking: updatedBooking, event: updatedEvent };
    });
  }
}
