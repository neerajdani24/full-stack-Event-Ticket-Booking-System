# Test Report — EventPulse (Event Ticket Booking System)

Generated from live test runs after final code edits.

## Summary

| Suite | Runner | Test Files | Tests Passed | Status |
|---|---|---|---|---|
| Backend Unit & Integration | Vitest `3.2.7` + Supertest | 6 | 34 / 34 | PASS |
| Frontend SPA (Component/UI) | Vitest `3.2.7` + React Testing Library | 1 | 5 / 5 | PASS |
| **Total** | **Vitest** | **7** | **39 / 39** | **PASS** |

## Backend Coverage (`vitest run --coverage` with V8)

| Scope | % Stmts | % Branch | % Funcs | % Lines |
|---|---:|---:|---:|---:|
| **All files** | **96.35%** | **87.13%** | **98.55%** | **96.35%** |
| `src/app.ts` | 97.95% | 50.00% | 100.00% | 97.95% |
| `src/controllers` | 100.00% | 96.00% | 100.00% | 100.00% |
| `src/errors/AppError.ts` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/middleware` | 88.46% | 73.33% | 100.00% | 88.46% |
| `src/repositories` | 96.05% | 90.00% | 95.23% | 96.05% |
| `src/routes` | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/services` | 96.15% | 86.44% | 100.00% | 96.15% |
| `src/utils` | 93.54% | 70.00% | 100.00% | 93.54% |

## Covered Scenarios

- **Authentication (`authService.test.ts`, `auth.test.ts`)**: Password hashing with bcrypt, duplicate email rejection (`409`), invalid payload validation (`400`), role escalation prevention on public registration, JWT issuance/verification, and protected `/api/auth/me`.
- **Events (`eventService.test.ts`, `events.test.ts`)**: Admin-only create/update/delete RBAC (`403` for regular users), unique `eventCode` enforcement on create & update (`409`), chronological upcoming-only listing, and multi-criteria search (`name`, `venue`, `category`, `startDate`/`endDate`, `minPrice`/`maxPrice`).
- **Bookings (`bookingService.test.ts`, `bookings.test.ts`)**: Atomic SQLite transaction seat decrement, concurrent last-seat booking race-condition protection (`201` + `409`, 0 overselling), total price calculation (`ticketPrice * tickets`), whole-number validation (`>= 1`), overbooking & sold-out rejection (`409`) without mutating seats, past-event booking rejection (`400`), ownership-enforced cancellation (`403`), seat restoration on cancel, double-cancel prevention (`409`), post-start cancellation block (`400`), and admin-only `add-seats`.
- **Frontend SPA (`App.test.tsx`)**: Login/register form switching, event list rendering, disabled `Sold Out` and `Event Started` buttons, booking modal live total calculation, event search filtering, `My Bookings` cancellation, Admin event creation, and delete confirmation guard.
