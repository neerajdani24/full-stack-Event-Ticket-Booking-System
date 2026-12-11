import { describe, it, expect, beforeEach, vi } from 'vitest';
import { EventService } from '../../src/services/EventService';
import { BadRequestError, ConflictError, NotFoundError } from '../../src/errors/AppError';
import type {
  CreateEventInput,
  EventRecord,
  EventSearchQuery,
  IEventRepository,
  UpdateEventInput,
} from '../../src/repositories/EventRepository';

function createMockEventRepo(): IEventRepository {
  const events: EventRecord[] = [];
  let seq = 1;

  return {
    create: vi.fn(async (data: CreateEventInput) => {
      const record: EventRecord = {
        id: `evt-${seq++}`,
        eventCode: data.eventCode,
        name: data.name,
        venue: data.venue,
        category: data.category,
        dateTime: data.dateTime,
        ticketPrice: data.ticketPrice,
        seatsAvailable: data.seatsAvailable,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      events.push(record);
      return record;
    }),
    findById: vi.fn(async (id: string) => events.find((e) => e.id === id) ?? null),
    findByEventCode: vi.fn(
      async (eventCode: string) =>
        events.find((e) => e.eventCode.toLowerCase() === eventCode.toLowerCase()) ?? null
    ),
    findUpcoming: vi.fn(async (now: Date) =>
      events
        .filter((e) => e.dateTime > now)
        .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime())
    ),
    findAll: vi.fn(async () =>
      [...events].sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime())
    ),
    search: vi.fn(async (query: EventSearchQuery, now: Date) => {
      return events.filter((e) => {
        if (!query.includePast && e.dateTime <= now) return false;
        if (query.name && !e.name.toLowerCase().includes(query.name.toLowerCase())) return false;
        if (query.venue && !e.venue.toLowerCase().includes(query.venue.toLowerCase())) return false;
        if (query.category && e.category.toLowerCase() !== query.category.toLowerCase()) return false;
        if (query.startDate && e.dateTime < query.startDate) return false;
        if (query.endDate && e.dateTime > query.endDate) return false;
        if (query.minPrice !== undefined && e.ticketPrice < query.minPrice) return false;
        if (query.maxPrice !== undefined && e.ticketPrice > query.maxPrice) return false;
        return true;
      });
    }),
    update: vi.fn(async (id: string, data: UpdateEventInput) => {
      const idx = events.findIndex((e) => e.id === id);
      if (idx === -1) throw new Error('Not found');
      events[idx] = { ...events[idx], ...data, updatedAt: new Date() };
      return events[idx];
    }),
    delete: vi.fn(async (id: string) => {
      const idx = events.findIndex((e) => e.id === id);
      if (idx !== -1) events.splice(idx, 1);
    }),
  };
}

describe('EventService (Unit)', () => {
  const fixedNow = new Date('2026-12-01T12:00:00.000Z');
  let eventRepo: IEventRepository;
  let eventService: EventService;

  beforeEach(() => {
    eventRepo = createMockEventRepo();
    eventService = new EventService(eventRepo, () => fixedNow);
  });

  it('creates an event with normalized eventCode and category', async () => {
    const created = await eventService.createEvent({
      eventCode: '  conc-001  ',
      name: 'Indie Rock Night',
      venue: 'Blue Note Arena',
      category: 'Concert',
      dateTime: '2026-12-20T19:30:00.000Z',
      ticketPrice: 49.5,
      seatsAvailable: 120,
    });

    expect(created.eventCode).toBe('CONC-001');
    expect(created.category).toBe('concert');
    expect(created.seatsAvailable).toBe(120);
  });

  it('rejects duplicate eventCode on creation with ConflictError', async () => {
    await eventService.createEvent({
      eventCode: 'CONF-100',
      name: 'Tech Summit',
      venue: 'Convention Center',
      category: 'conference',
      dateTime: '2026-12-25T09:00:00.000Z',
      ticketPrice: 199,
      seatsAvailable: 300,
    });

    await expect(
      eventService.createEvent({
        eventCode: 'conf-100',
        name: 'Another Summit',
        venue: 'Hall B',
        category: 'conference',
        dateTime: '2026-12-26T09:00:00.000Z',
        ticketPrice: 99,
        seatsAvailable: 100,
      })
    ).rejects.toThrow(ConflictError);
  });

  it('rejects negative seatsAvailable or negative ticketPrice with BadRequestError', async () => {
    await expect(
      eventService.createEvent({
        eventCode: 'BAD-1',
        name: 'Broken Event',
        venue: 'Hall A',
        category: 'theatre',
        dateTime: '2026-12-20T18:00:00.000Z',
        ticketPrice: -10,
        seatsAvailable: 50,
      })
    ).rejects.toThrow(BadRequestError);

    await expect(
      eventService.createEvent({
        eventCode: 'BAD-2',
        name: 'Broken Seats',
        venue: 'Hall A',
        category: 'theatre',
        dateTime: '2026-12-20T18:00:00.000Z',
        ticketPrice: 25,
        seatsAvailable: -5,
      })
    ).rejects.toThrow(BadRequestError);
  });

  it('lists only upcoming events by default', async () => {
    await eventService.createEvent({
      eventCode: 'PAST-1',
      name: 'Past Show',
      venue: 'Old Theatre',
      category: 'theatre',
      dateTime: '2026-11-15T18:00:00.000Z',
      ticketPrice: 30,
      seatsAvailable: 20,
    });
    await eventService.createEvent({
      eventCode: 'FUT-1',
      name: 'Future Show',
      venue: 'New Theatre',
      category: 'theatre',
      dateTime: '2026-12-15T18:00:00.000Z',
      ticketPrice: 40,
      seatsAvailable: 50,
    });

    const upcoming = await eventService.listUpcomingEvents();
    expect(upcoming).toHaveLength(1);
    expect(upcoming[0].eventCode).toBe('FUT-1');
  });

  it('rejects updating an event with another event’s eventCode', async () => {
    const first = await eventService.createEvent({
      eventCode: 'EVT-1',
      name: 'First Event',
      venue: 'Venue 1',
      category: 'sports',
      dateTime: '2026-12-18T18:00:00.000Z',
      ticketPrice: 50,
      seatsAvailable: 100,
    });
    const second = await eventService.createEvent({
      eventCode: 'EVT-2',
      name: 'Second Event',
      venue: 'Venue 2',
      category: 'sports',
      dateTime: '2026-12-19T18:00:00.000Z',
      ticketPrice: 60,
      seatsAvailable: 100,
    });

    // Updating same event with its own eventCode is allowed
    const updatedSame = await eventService.updateEvent(first.id, {
      eventCode: 'EVT-1',
      name: 'First Event Updated',
    });
    expect(updatedSame.name).toBe('First Event Updated');

    // Updating second event with first event's code must throw ConflictError
    await expect(
      eventService.updateEvent(second.id, { eventCode: 'EVT-1' })
    ).rejects.toThrow(ConflictError);
  });

  it('throws NotFoundError when updating or deleting a non-existent event', async () => {
    await expect(eventService.updateEvent('missing-id', { name: 'X' })).rejects.toThrow(
      NotFoundError
    );
    await expect(eventService.deleteEvent('missing-id')).rejects.toThrow(NotFoundError);
  });
});
