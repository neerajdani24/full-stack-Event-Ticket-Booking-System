import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function daysFromNow(days: number, hour = 19): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function main(): Promise<void> {
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const userPasswordHash = await bcrypt.hash('User@123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@eventpulse.com' },
    update: {},
    create: {
      name: 'EventPulse Admin',
      email: 'admin@eventpulse.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  await prisma.user.upsert({
    where: { email: 'alex@eventpulse.com' },
    update: {},
    create: {
      name: 'Alex Rivera',
      email: 'alex@eventpulse.com',
      passwordHash: userPasswordHash,
      role: 'USER',
    },
  });

  const sampleEvents = [
    {
      eventCode: 'CONC-2027-01',
      name: 'Neon Skyline Synthwave Live',
      venue: 'Grand Echo Arena, Mumbai',
      category: 'concert',
      dateTime: daysFromNow(10, 20),
      ticketPrice: 79,
      seatsAvailable: 140,
    },
    {
      eventCode: 'CONF-2027-02',
      name: 'Full-Stack Architecture Summit',
      venue: 'Apex Convention Center, Bengaluru',
      category: 'conference',
      dateTime: daysFromNow(18, 9),
      ticketPrice: 149,
      seatsAvailable: 260,
    },
    {
      eventCode: 'SPRT-2027-03',
      name: 'Premier Night T20 Clash',
      venue: 'National Cricket Stadium, Pune',
      category: 'sports',
      dateTime: daysFromNow(6, 19),
      ticketPrice: 65,
      seatsAvailable: 8,
    },
    {
      eventCode: 'THTR-2027-04',
      name: 'The Glass Orchestra: Stage Revival',
      venue: 'Royal Lyric Theatre, Delhi',
      category: 'theatre',
      dateTime: daysFromNow(14, 18),
      ticketPrice: 55,
      seatsAvailable: 45,
    },
    {
      eventCode: 'CONC-2027-05',
      name: 'Midnight Acoustic Sessions',
      venue: 'Blue Note Pavilion, Goa',
      category: 'concert',
      dateTime: daysFromNow(25, 21),
      ticketPrice: 42,
      seatsAvailable: 0,
    },
    {
      eventCode: 'CONF-2027-06',
      name: 'AI & Distributed Systems Forum',
      venue: 'Tech Park Auditorium, Hyderabad',
      category: 'conference',
      dateTime: daysFromNow(32, 10),
      ticketPrice: 120,
      seatsAvailable: 180,
    },
  ];

  for (const evt of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: evt.eventCode },
      update: {},
      create: evt,
    });
  }

  console.log('Seeded users (admin@eventpulse.com / alex@eventpulse.com) and 6 sample events.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
