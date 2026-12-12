import cors from 'cors';
import express, { type Express } from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import type { PrismaClient } from '@prisma/client';
import { AuthController } from './controllers/AuthController';
import { BookingController } from './controllers/BookingController';
import { EventController } from './controllers/EventController';
import { createAuthMiddleware } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { PrismaBookingRepository } from './repositories/BookingRepository';
import { PrismaEventRepository } from './repositories/EventRepository';
import { PrismaUserRepository } from './repositories/UserRepository';
import { createAuthRouter } from './routes/authRoutes';
import { createBookingRouter } from './routes/bookingRoutes';
import { createEventRouter } from './routes/eventRoutes';
import { AuthService } from './services/AuthService';
import { BookingService } from './services/BookingService';
import { EventService } from './services/EventService';

export interface AppDependencies {
  prisma: PrismaClient;
  jwtSecret: string;
  jwtExpiresIn?: string;
  corsOrigin?: string;
  now?: () => Date;
}

/**
 * Express application factory using explicit dependency injection.
 */
export function createApp(deps: AppDependencies): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: deps.corsOrigin ?? '*',
      credentials: true,
    })
  );
  app.use(express.json());

  const userRepo = new PrismaUserRepository(deps.prisma);
  const eventRepo = new PrismaEventRepository(deps.prisma);
  const bookingRepo = new PrismaBookingRepository(deps.prisma);

  const authService = new AuthService(userRepo, {
    jwtSecret: deps.jwtSecret,
    jwtExpiresIn: deps.jwtExpiresIn ?? '24h',
  });
  const eventService = new EventService(eventRepo, deps.now);
  const bookingService = new BookingService(bookingRepo, deps.now);

  const authenticate = createAuthMiddleware(authService);
  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController, authenticate));
  app.use('/api/events', createEventRouter(eventController, bookingController, authenticate));
  app.use('/api/bookings', createBookingRouter(bookingController, authenticate));

  // Single-service deployment: serve the built React SPA when it exists.
  const clientDist = path.resolve(__dirname, '../../frontend/dist');
  const indexHtml = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(indexHtml);
    });
  }

  app.use(errorHandler);

  return app;
}
