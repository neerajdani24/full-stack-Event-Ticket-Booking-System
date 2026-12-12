import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { createApp } from './app';

const port = Number(process.env.PORT ?? 4000);
const jwtSecret = process.env.JWT_SECRET ?? 'dev-event-ticket-booking-secret-key';
const jwtExpiresIn = process.env.JWT_EXPIRES_IN ?? '24h';
const corsOrigin =
  process.env.CORS_ORIGIN ?? process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:5173';

const prisma = new PrismaClient();
const app = createApp({
  prisma,
  jwtSecret,
  jwtExpiresIn,
  corsOrigin,
});

const server = app.listen(port, () => {
  console.log(`Event Ticket Booking API listening on http://localhost:${port}`);
});

const shutdown = async (): Promise<void> => {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
