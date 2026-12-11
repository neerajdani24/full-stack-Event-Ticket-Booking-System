import { Router, type RequestHandler } from 'express';
import type { EventController } from '../controllers/EventController';
import { requireAdmin } from '../middleware/authMiddleware';

export function createEventRouter(
  controller: EventController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  // All event endpoints require authentication
  router.use(authenticate);

  // Register /search before /:id so Express does not treat "search" as an :id parameter
  router.get('/search', controller.search);
  router.get('/', controller.list);

  // Admin-only event management endpoints
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.delete('/:id', requireAdmin, controller.delete);

  return router;
}
