import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import type { BookingService } from '../services/BookingService';
import { asyncHandler, getRouteParam } from '../utils/http';

/**
 * HTTP controller for booking, seat addition, and cancellation endpoints.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.bookingService.bookTickets(
      req.user!.userId,
      getRouteParam(req, 'id'),
      req.body
    );
    res.status(201).json(result);
  });

  addSeats = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const event = await this.bookingService.addSeats(getRouteParam(req, 'id'), req.body);
    res.status(200).json({ event });
  });

  myBookings = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const bookings = await this.bookingService.getMyBookings(req.user!.userId);
    res.status(200).json({ bookings });
  });

  cancel = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = await this.bookingService.cancelBooking(
      req.user!.userId,
      getRouteParam(req, 'id')
    );
    res.status(200).json(result);
  });
}
