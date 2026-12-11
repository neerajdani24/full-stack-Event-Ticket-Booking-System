import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { PrismaClient } from '@prisma/client';
import { AuthController } from './controllers/AuthController';
import { EventController } from './controllers/EventController';
import { createAuthMiddleware } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { PrismaEventRepository } from './repositories/EventRepository';
import { PrismaUserRepository } from './repositories/UserRepository';
import { createAuthRouter } from './routes/authRoutes';
import { createEventRouter } from './routes/eventRoutes';
import { AuthService } from './services/AuthService';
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

  const authService = new AuthService(userRepo, {
    jwtSecret: deps.jwtSecret,
    jwtExpiresIn: deps.jwtExpiresIn ?? '24h',
  });
  const eventService = new EventService(eventRepo, deps.now);

  const authenticate = createAuthMiddleware(authService);
  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController, authenticate));
  app.use('/api/events', createEventRouter(eventController, authenticate));

  app.use(errorHandler);

  return app;
}
