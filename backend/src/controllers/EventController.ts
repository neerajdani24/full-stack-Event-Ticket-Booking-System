import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import type { EventService } from '../services/EventService';
import { asyncHandler, getRouteParam } from '../utils/http';

/**
 * HTTP controller for protected Event CRUD and search endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const event = await this.eventService.createEvent(req.body);
    res.status(201).json({ event });
  });

  list = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const includePast = req.user?.role === 'ADMIN' && req.query.includePast === 'true';
    const events = await this.eventService.listUpcomingEvents(includePast);
    res.status(200).json({ events });
  });

  search = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const allowPast = req.user?.role === 'ADMIN';
    const events = await this.eventService.searchEvents(req.query, allowPast);
    res.status(200).json({ events });
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const event = await this.eventService.updateEvent(getRouteParam(req, 'id'), req.body);
    res.status(200).json({ event });
  });

  delete = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await this.eventService.deleteEvent(getRouteParam(req, 'id'));
    res.status(200).json({ message: 'Event deleted successfully' });
  });
}
