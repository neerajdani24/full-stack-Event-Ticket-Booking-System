import { z } from 'zod';
import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import type {
  EventRecord,
  EventSearchQuery,
  IEventRepository,
  UpdateEventInput,
} from '../repositories/EventRepository';
import { parseOrThrow } from '../utils/validate';

const createEventSchema = z.object({
  eventCode: z.string().trim().min(2, 'Event code must be at least 2 characters'),
  name: z.string().trim().min(2, 'Event name must be at least 2 characters'),
  venue: z.string().trim().min(2, 'Venue must be at least 2 characters'),
  category: z.string().trim().min(2, 'Category is required'),
  dateTime: z.coerce.date({ message: 'Valid event date and time is required' }),
  ticketPrice: z.coerce
    .number({ message: 'Ticket price must be a valid number' })
    .finite()
    .min(0, 'Ticket price cannot be negative'),
  seatsAvailable: z.coerce
    .number({ message: 'Seats available must be a valid whole number' })
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
});

const updateEventSchema = createEventSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'At least one field must be provided for update' }
);

const searchQuerySchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  includePast: z.enum(['true', 'false']).optional(),
});

/**
 * Encapsulates business rules for event management, uniqueness checks, and filtering.
 */
export class EventService {
  constructor(
    private readonly eventRepo: IEventRepository,
    private readonly now: () => Date = () => new Date()
  ) {}

  async createEvent(input: unknown): Promise<EventRecord> {
    const data = parseOrThrow(createEventSchema, input, 'Invalid event payload');
    const normalizedCode = data.eventCode.toUpperCase();

    const existing = await this.eventRepo.findByEventCode(normalizedCode);
    if (existing) {
      throw new ConflictError(`Event code "${normalizedCode}" is already in use`);
    }

    return this.eventRepo.create({
      eventCode: normalizedCode,
      name: data.name,
      venue: data.venue,
      category: data.category.toLowerCase(),
      dateTime: data.dateTime,
      ticketPrice: data.ticketPrice,
      seatsAvailable: data.seatsAvailable,
    });
  }

  async listUpcomingEvents(includePast = false): Promise<EventRecord[]> {
    if (includePast) {
      return this.eventRepo.findAll();
    }
    return this.eventRepo.findUpcoming(this.now());
  }

  async searchEvents(rawQuery: unknown, allowPast = false): Promise<EventRecord[]> {
    const parsed = parseOrThrow(searchQuerySchema, rawQuery ?? {}, 'Invalid search parameters');

    if (
      parsed.minPrice !== undefined &&
      parsed.maxPrice !== undefined &&
      parsed.minPrice > parsed.maxPrice
    ) {
      throw new BadRequestError('minPrice cannot be greater than maxPrice');
    }

    if (parsed.startDate && parsed.endDate && parsed.startDate > parsed.endDate) {
      throw new BadRequestError('startDate cannot be after endDate');
    }

    const query: EventSearchQuery = {
      name: parsed.name || undefined,
      venue: parsed.venue || undefined,
      category: parsed.category ? parsed.category.toLowerCase() : undefined,
      startDate: parsed.startDate,
      endDate: parsed.endDate,
      minPrice: parsed.minPrice,
      maxPrice: parsed.maxPrice,
      includePast: allowPast && parsed.includePast === 'true',
    };

    return this.eventRepo.search(query, this.now());
  }

  async updateEvent(id: string, input: unknown): Promise<EventRecord> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const data = parseOrThrow(updateEventSchema, input, 'Invalid event update payload');
    const updatePayload: UpdateEventInput = {
      name: data.name,
      venue: data.venue,
      category: data.category?.toLowerCase(),
      dateTime: data.dateTime,
      ticketPrice: data.ticketPrice,
      seatsAvailable: data.seatsAvailable,
    };

    if (data.eventCode !== undefined) {
      const normalizedCode = data.eventCode.toUpperCase();
      if (normalizedCode !== existing.eventCode) {
        const collision = await this.eventRepo.findByEventCode(normalizedCode);
        if (collision && collision.id !== id) {
          throw new ConflictError(`Event code "${normalizedCode}" is already in use`);
        }
      }
      updatePayload.eventCode = normalizedCode;
    }

    return this.eventRepo.update(id, updatePayload);
  }

  async deleteEvent(id: string): Promise<void> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }
    await this.eventRepo.delete(id);
  }
}
