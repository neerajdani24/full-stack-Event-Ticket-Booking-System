import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/BookingController';
import type { EventController } from '../controllers/EventController';
import { requireAdmin } from '../middleware/authMiddleware';

export function createEventRouter(
  eventController: EventController,
  bookingController: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  // All event endpoints require authentication
  router.use(authenticate);

  // Register /search before /:id so Express does not treat "search" as an :id parameter
  router.get('/search', eventController.search);
  router.get('/', eventController.list);

  // Event booking & seat replenishment endpoints
  router.post('/:id/book', bookingController.book);
  router.post('/:id/add-seats', requireAdmin, bookingController.addSeats);

  // Admin-only event management endpoints
  router.post('/', requireAdmin, eventController.create);
  router.put('/:id', requireAdmin, eventController.update);
  router.delete('/:id', requireAdmin, eventController.delete);

  return router;
}
