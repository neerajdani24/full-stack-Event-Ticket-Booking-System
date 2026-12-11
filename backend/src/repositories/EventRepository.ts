import type { Prisma, PrismaClient } from '@prisma/client';

export interface EventRecord {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventInput {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  seatsAvailable: number;
}

export interface UpdateEventInput {
  eventCode?: string;
  name?: string;
  venue?: string;
  category?: string;
  dateTime?: Date;
  ticketPrice?: number;
  seatsAvailable?: number;
}

export interface EventSearchQuery {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: Date;
  endDate?: Date;
  minPrice?: number;
  maxPrice?: number;
  includePast?: boolean;
}

export interface IEventRepository {
  create(data: CreateEventInput): Promise<EventRecord>;
  findById(id: string): Promise<EventRecord | null>;
  findByEventCode(eventCode: string): Promise<EventRecord | null>;
  findUpcoming(now: Date): Promise<EventRecord[]>;
  findAll(): Promise<EventRecord[]>;
  search(query: EventSearchQuery, now: Date): Promise<EventRecord[]>;
  update(id: string, data: UpdateEventInput): Promise<EventRecord>;
  delete(id: string): Promise<void>;
}

/**
 * Prisma-backed persistence repository for Event entities.
 */
export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateEventInput): Promise<EventRecord> {
    return this.prisma.event.create({ data });
  }

  async findById(id: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({ where: { id } });
  }

  async findByEventCode(eventCode: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({
      where: { eventCode: eventCode.trim().toUpperCase() },
    });
  }

  async findUpcoming(now: Date): Promise<EventRecord[]> {
    return this.prisma.event.findMany({
      where: { dateTime: { gt: now } },
      orderBy: { dateTime: 'asc' },
    });
  }

  async findAll(): Promise<EventRecord[]> {
    return this.prisma.event.findMany({
      orderBy: { dateTime: 'asc' },
    });
  }

  async search(query: EventSearchQuery, now: Date): Promise<EventRecord[]> {
    const where: Prisma.EventWhereInput = {};

    const dateFilter: Prisma.DateTimeFilter = {};
    if (!query.includePast) {
      dateFilter.gt = now;
    }
    if (query.startDate) {
      dateFilter.gte = query.startDate > now || query.includePast ? query.startDate : now;
    }
    if (query.endDate) {
      dateFilter.lte = query.endDate;
    }
    if (Object.keys(dateFilter).length > 0) {
      where.dateTime = dateFilter;
    }

    if (query.name) {
      where.name = { contains: query.name };
    }
    if (query.venue) {
      where.venue = { contains: query.venue };
    }
    if (query.category) {
      where.category = query.category.trim().toLowerCase();
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      where.ticketPrice = {};
      if (query.minPrice !== undefined) where.ticketPrice.gte = query.minPrice;
      if (query.maxPrice !== undefined) where.ticketPrice.lte = query.maxPrice;
    }

    return this.prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
    });
  }

  async update(id: string, data: UpdateEventInput): Promise<EventRecord> {
    return this.prisma.event.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.event.delete({ where: { id } });
  }
}
