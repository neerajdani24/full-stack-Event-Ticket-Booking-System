# EventPulse — Full-Stack Event Ticket Booking System

A full-stack Event Ticket Booking System built following **Test-Driven Development (TDD)** (`Red -> Green -> Refactor`), SOLID backend architecture, persistent PostgreSQL (Neon) storage with Prisma ORM (and isolated SQLite for offline tests), and a responsive React + Tailwind CSS SPA.

> **Live Demo:** https://eventpulse-tc1c.onrender.com

## Screenshot Gallery

Capture these locally after `npm run seed` + login with demo accounts.

| View | Screenshot |
|---|---|
| 1. Login & Registration | ![Login](./docs/screenshots/login.png) |
| 2. Events Dashboard | ![Events Dashboard](./docs/screenshots/events-dashboard.png) |
| 3. Search & Filters | ![Search & Filters](./docs/screenshots/search-filters.png) |
| 4. Booking Modal | ![Booking Modal](./docs/screenshots/booking-modal.png) |
| 5. My Bookings (Cancel) | ![My Bookings View](./docs/screenshots/my-bookings.png) |
| 6. Admin Panel (Create / Edit / Add Seats) | ![Admin Panel](./docs/screenshots/admin-panel.png) |

## 2-Minute Demo Walkthrough

Seeded demo accounts (also available as 1-click quick-fill buttons on `/login`):
- **Demo User**: `alex@eventpulse.com` / `User@123`
- **Demo Admin**: `admin@eventpulse.com` / `Admin@123`
- **Walkthrough demo**: [project walkthrough](docs/screenshots/walkthrough-demo.mp4)

### User Flow (~60s)
1. Open `http://localhost:5173`, click **Demo User**, and click **Sign In** to land on the **Events** dashboard.
2. Notice upcoming events sorted chronologically, with **Sold Out** disabled on `Midnight Acoustic Sessions`.
3. Type `Summit` in **Search event name...** (or choose a **Category** / **Min $** / **Max $**) and click **Apply Filters**, then click **Reset**.
4. Click **Book** on `Neon Skyline Synthwave Live`, set **Number of Tickets** to `2`, verify the live total updates, and click **Confirm Booking** (remaining seats decrement immediately).
5. Click **My Bookings** in the top navbar, confirm the new `confirmed` booking appears, and click **Cancel Booking** to verify status changes to `cancelled` and seats return to inventory.
6. Click **Sign Out**.

### Admin Flow (~60s)
1. On `/login`, click **Demo Admin** and click **Sign In**, then click **Admin Panel** in the top navbar.
2. Fill **Create New Event** (`Event Code`, `Event Name`, `Venue`, `Category`, `Date & Time`, `Ticket Price`, `Seats Available`) and click **Create Event**.
3. Click **Edit** on an event row to update details and click **Save Changes**.
4. Enter `25` in the **Add Seats** input for any event and click **Add** to replenish capacity.
5. Click **Delete** on a test event and confirm the browser confirmation prompt to remove it.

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

## My AI Usage

- **AI Tools Used**: Antigravity (powered by Gemini) for architecture planning, TDD Red-Green-Refactor implementation, test generation, debugging, live browser verification, and deployment configuration.
- **How AI Was Used**:
  - Designed the layered SOLID backend (`repositories`, `services`, `controllers`, `middleware`, `errors`) and Prisma data model (PostgreSQL in production via Neon, with `prisma/schema.test.prisma` for isolated offline SQLite tests).
  - Wrote failing unit and integration tests first (`Red`), implemented minimal passing code (`Green`), and extracted shared validation, HTTP error-wrapping, and pricing utilities (`Refactor`) across Auth, Events, and Bookings — including a concurrent booking race-condition integration test (`Promise.all`).
  - Built the React + Tailwind CSS SPA and React Testing Library UI tests, catching a ticket-quantity input state bug during TDD, adding a delete confirmation guard in the Admin Panel, and fixing a desktop navbar wrap during live browser verification.
  - Captured live application screenshots in [`docs/screenshots/`](./docs/screenshots/) and a captioned demo walkthrough, and configured single-service Render deployment (`render.yaml`) serving the built SPA from Express.
  - Raw unedited session transcripts are stored in [`prompts/`](./prompts/).
- **Reflection**: Using AI within a strict TDD loop accelerated boilerplate and test authoring while keeping business rules (atomic seat locking, unique `eventCode`, ownership-checked cancellation) deterministic and verified by automated tests at every commit.
