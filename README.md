# EventPulse — Full-Stack Event Ticket Booking System

A full-stack Event Ticket Booking System built following **Test-Driven Development (TDD)** (`Red -> Green -> Refactor`), SOLID backend architecture, persistent SQLite storage with Prisma ORM, and a responsive React + Tailwind CSS SPA.

## Features

- **JWT Authentication & Role-Based Access Control**: Register and sign in securely with `bcryptjs` password hashing and JWT bearer tokens (`USER` and `ADMIN` roles).
- **Event Discovery & Multi-Criteria Search**: View upcoming events sorted chronologically and filter by event name, venue, category, date range, and price range.
- **Transactional Ticket Booking**: Atomic database transactions decrement `seatsAvailable`, compute `totalPrice` at booking time, reject invalid/past/overbooked requests, and prevent race conditions.
- **Self-Service Cancellations**: Users can view their booking history (`confirmed` / `cancelled`) and cancel eligible upcoming bookings to automatically return seats to inventory.
- **Admin Management Console**: Admins can create, update, and delete events (enforcing unique `eventCode`) and replenish seats (`POST /api/events/:id/add-seats`).

## Tech Stack

- **Backend**: Node.js, TypeScript, Express, Prisma ORM, SQLite, Zod, JSON Web Tokens, Vitest, Supertest
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons, React Testing Library

## Local Setup & Running

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/neerajdani24/full-stack-Event-Ticket-Booking-System.git
cd full-stack-Event-Ticket-Booking-System
npm run install:all
```

### 2. Configure & Initialize Backend Database

```bash
cp backend/.env.example backend/.env
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:push
npm run seed
```

Seeded demo accounts:
- **Demo User**: `alex@eventpulse.com` / `User@123`
- **Demo Admin**: `admin@eventpulse.com` / `Admin@123`

### 3. Run Backend & Frontend Locally

Open two terminals (or run in separate processes):

```bash
# Terminal 1 — Backend API (http://localhost:4000)
npm run dev:backend

# Terminal 2 — Frontend SPA (http://localhost:5173)
npm run dev:frontend
```

The Vite dev server proxies `/api/*` requests to `http://localhost:4000`.

### 4. Run Tests & Coverage

```bash
# Run all backend and frontend tests
npm test

# Backend tests with V8 coverage report
npm --prefix backend run test:coverage

# Production TypeScript & Vite build
npm run build
```

See [TEST_REPORT.md](./TEST_REPORT.md) for the full test and coverage summary.

## API Endpoints

- `POST /api/auth/register` — Register a new `USER` account
- `POST /api/auth/login` — Authenticate and receive JWT
- `GET /api/auth/me` — Fetch authenticated user profile
- `GET /api/events` — List upcoming events (protected)
- `GET /api/events/search` — Search events by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` (protected)
- `POST /api/events` — Create event (Admin only)
- `PUT /api/events/:id` — Update event (Admin only)
- `DELETE /api/events/:id` — Delete event (Admin only)
- `POST /api/events/:id/book` — Book tickets `{ "tickets": 2 }` (protected)
- `POST /api/events/:id/add-seats` — Add seats `{ "seats": 50 }` (Admin only)
- `GET /api/bookings/me` — List logged-in user's bookings (protected)
- `POST /api/bookings/:id/cancel` — Cancel booking owned by user before event starts (protected)

## Application Screenshot

![My Bookings View](./docs/screenshots/my-bookings.png)

## My AI Usage

- **AI Tools Used**: Antigravity (powered by Gemini) for architecture planning, TDD Red-Green-Refactor implementation, test generation, debugging, and live browser verification.
- **How AI Was Used**:
  - Designed the layered SOLID backend (`repositories`, `services`, `controllers`, `middleware`, `errors`) and Prisma SQLite schema.
  - Wrote failing unit and integration tests first (`Red`), implemented minimal passing code (`Green`), and extracted shared validation, HTTP error-wrapping, and pricing utilities (`Refactor`) across Auth, Events, and Bookings.
  - Built the React + Tailwind CSS SPA and React Testing Library UI tests, catching a ticket-quantity input state bug during TDD and fixing a desktop navbar wrap identified during live browser verification.
  - Raw unedited session transcripts are stored in [`prompts/`](./prompts/).
- **Reflection**: Using AI within a strict TDD loop accelerated boilerplate and test authoring while keeping business rules (atomic seat locking, unique `eventCode`, ownership-checked cancellation) deterministic and verified by automated tests at every commit.
