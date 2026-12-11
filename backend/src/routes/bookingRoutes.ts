import { Router, type RequestHandler } from 'express';
import type { BookingController } from '../controllers/BookingController';

export function createBookingRouter(
  controller: BookingController,
  authenticate: RequestHandler
): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/me', controller.myBookings);
  router.post('/:id/cancel', controller.cancel);

  return router;
}
