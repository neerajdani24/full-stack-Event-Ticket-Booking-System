import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { PrismaClient } from '@prisma/client';
import { AuthController } from './controllers/AuthController';
import { createAuthMiddleware } from './middleware/authMiddleware';
import { errorHandler } from './middleware/errorHandler';
import { PrismaUserRepository } from './repositories/UserRepository';
import { createAuthRouter } from './routes/authRoutes';
import { AuthService } from './services/AuthService';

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
  const authService = new AuthService(userRepo, {
    jwtSecret: deps.jwtSecret,
    jwtExpiresIn: deps.jwtExpiresIn ?? '24h',
  });
  const authenticate = createAuthMiddleware(authService);
  const authController = new AuthController(authService);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(authController, authenticate));

  app.use(errorHandler);

  return app;
}
