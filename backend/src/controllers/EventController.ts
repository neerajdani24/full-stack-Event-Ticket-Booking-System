import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import type { EventService } from '../services/EventService';

/**
 * HTTP controller for protected Event CRUD and search endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.createEvent(req.body);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const includePast = req.user?.role === 'ADMIN' && req.query.includePast === 'true';
      const events = await this.eventService.listUpcomingEvents(includePast);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  search = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const allowPast = req.user?.role === 'ADMIN';
      const events = await this.eventService.searchEvents(req.query, allowPast);
      res.status(200).json({ events });
    } catch (err) {
      next(err);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.updateEvent(String(req.params.id), req.body);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  delete = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.eventService.deleteEvent(String(req.params.id));
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (err) {
      next(err);
    }
  };
}
