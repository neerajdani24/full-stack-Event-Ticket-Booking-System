import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '../../generated/test-client';

const TMP_DIR = path.resolve(__dirname, '../.tmp');

export interface TestDbContext {
  prisma: PrismaClient;
  dbPath: string;
  reset: () => Promise<void>;
  cleanup: () => Promise<void>;
}

/**
 * Creates an isolated, file-backed SQLite database for a test suite.
 * Ensures tests run against a real persistent SQLite database without cross-suite interference.
 */
export async function createTestDb(suiteName: string): Promise<TestDbContext> {
  if (!fs.existsSync(TMP_DIR)) {
    fs.mkdirSync(TMP_DIR, { recursive: true });
  }

  const dbPath = path.join(TMP_DIR, `${suiteName}-${Date.now()}.db`);
  const url = `file:${dbPath.replace(/\\/g, '/')}`;

  const prisma = new PrismaClient({
    datasources: {
      db: { url },
    },
  });

  await prisma.$connect();
  await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "User" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "name" TEXT NOT NULL,
      "email" TEXT NOT NULL,
      "passwordHash" TEXT NOT NULL,
      "role" TEXT NOT NULL DEFAULT 'USER',
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");'
  );

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Event" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "eventCode" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "venue" TEXT NOT NULL,
      "category" TEXT NOT NULL,
      "dateTime" DATETIME NOT NULL,
      "ticketPrice" REAL NOT NULL,
      "seatsAvailable" INTEGER NOT NULL,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await prisma.$executeRawUnsafe(
    'CREATE UNIQUE INDEX IF NOT EXISTS "Event_eventCode_key" ON "Event"("eventCode");'
  );

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Booking" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "userId" TEXT NOT NULL,
      "eventId" TEXT NOT NULL,
      "tickets" INTEGER NOT NULL,
      "totalPrice" REAL NOT NULL,
      "bookedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "status" TEXT NOT NULL DEFAULT 'confirmed',
      CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "Booking_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event" ("id") ON DELETE CASCADE ON UPDATE CASCADE
    );
  `);

  const reset = async (): Promise<void> => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  };

  const cleanup = async (): Promise<void> => {
    await prisma.$disconnect();
    for (const suffix of ['', '-journal', '-wal', '-shm']) {
      const target = `${dbPath}${suffix}`;
      if (fs.existsSync(target)) {
        fs.rmSync(target, { force: true });
      }
    }
  };

  return { prisma, dbPath, reset, cleanup };
}
