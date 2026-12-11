import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from '../App';
import { api } from '../api/client';
import type { BookingItem, EventItem, User } from '../types';

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client')>();
  return {
    ...actual,
    api: {
      login: vi.fn(),
      register: vi.fn(),
      getMe: vi.fn(),
      getEvents: vi.fn(),
      searchEvents: vi.fn(),
      createEvent: vi.fn(),
      updateEvent: vi.fn(),
      deleteEvent: vi.fn(),
      bookEvent: vi.fn(),
      addSeats: vi.fn(),
      getMyBookings: vi.fn(),
      cancelBooking: vi.fn(),
    },
  };
});

const mockedApi = vi.mocked(api);

const futureDate = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const sampleUser: User = {
  id: 'u-1',
  name: 'Alex Rivera',
  email: 'alex@eventpulse.com',
  role: 'USER',
};

const adminUser: User = {
  id: 'u-admin',
  name: 'Admin User',
  email: 'admin@eventpulse.com',
  role: 'ADMIN',
};

const sampleEvents: EventItem[] = [
  {
    id: 'e-1',
    eventCode: 'CONC-01',
    name: 'Neon Skyline Live',
    venue: 'Grand Echo Arena',
    category: 'concert',
    dateTime: futureDate(10),
    ticketPrice: 50,
    seatsAvailable: 12,
  },
  {
    id: 'e-2',
    eventCode: 'SOLD-02',
    name: 'Sold Out Acoustic',
    venue: 'Blue Note Club',
    category: 'concert',
    dateTime: futureDate(15),
    ticketPrice: 40,
    seatsAvailable: 0,
  },
  {
    id: 'e-3',
    eventCode: 'PAST-03',
    name: 'Yesterday Theatre',
    venue: 'Old Lyric Hall',
    category: 'theatre',
    dateTime: futureDate(-2),
    ticketPrice: 30,
    seatsAvailable: 20,
  },
];

describe('EventPulse SPA', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders login form, allows switching to register, and signs in user', async () => {
    const user = userEvent.setup();
    mockedApi.login.mockResolvedValue({ user: sampleUser, token: 'jwt-token-1' });
    mockedApi.getEvents.mockResolvedValue([sampleEvents[0]]);

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();

    // Switch to Register and back to Login
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByRole('heading', { name: /create your account/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign in instead/i }));
    await user.type(screen.getByLabelText(/email address/i), 'alex@eventpulse.com');
    await user.type(screen.getByLabelText(/password/i), 'User@123');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(mockedApi.login).toHaveBeenCalledWith({
        email: 'alex@eventpulse.com',
        password: 'User@123',
      });
    });

    expect(await screen.findByText('Neon Skyline Live')).toBeInTheDocument();
  });

  it('displays events, disables Book button when sold out or past, and books tickets', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventpulse_token', 'jwt-token-1');
    mockedApi.getMe.mockResolvedValue(sampleUser);
    mockedApi.getEvents.mockResolvedValue(sampleEvents);
    mockedApi.bookEvent.mockResolvedValue({
      booking: {
        id: 'b-1',
        userId: sampleUser.id,
        eventId: 'e-1',
        tickets: 2,
        totalPrice: 100,
        bookedAt: new Date().toISOString(),
        status: 'confirmed',
        event: { ...sampleEvents[0], seatsAvailable: 10 },
      },
      event: { ...sampleEvents[0], seatsAvailable: 10 },
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await screen.findByText('Neon Skyline Live');

    const neonCard = screen.getByTestId('event-card-e-1');
    const soldOutCard = screen.getByTestId('event-card-e-2');
    const pastCard = screen.getByTestId('event-card-e-3');

    expect(within(neonCard).getByRole('button', { name: /book/i })).toBeEnabled();
    expect(within(soldOutCard).getByRole('button', { name: /sold out/i })).toBeDisabled();
    expect(within(pastCard).getByRole('button', { name: /event started/i })).toBeDisabled();

    // Regular user should NOT see Admin navigation
    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();

    // Open booking modal and book 2 tickets
    await user.click(within(neonCard).getByRole('button', { name: /book/i }));
    const modal = screen.getByRole('dialog');
    const qtyInput = within(modal).getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '2');
    expect(within(modal).getByText('$100.00')).toBeInTheDocument();

    await user.click(within(modal).getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(mockedApi.bookEvent).toHaveBeenCalledWith('e-1', 2);
    });
    expect(within(neonCard).getByText(/10 seats left/i)).toBeInTheDocument();
  });

  it('supports searching events and cancelling bookings on My Bookings page', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventpulse_token', 'jwt-token-1');
    mockedApi.getMe.mockResolvedValue(sampleUser);
    mockedApi.getEvents.mockResolvedValue([sampleEvents[0]]);
    mockedApi.searchEvents.mockResolvedValue([sampleEvents[0]]);

    const bookings: BookingItem[] = [
      {
        id: 'b-upcoming',
        userId: sampleUser.id,
        eventId: 'e-1',
        tickets: 2,
        totalPrice: 100,
        bookedAt: new Date().toISOString(),
        status: 'confirmed',
        event: sampleEvents[0],
      },
      {
        id: 'b-cancelled',
        userId: sampleUser.id,
        eventId: 'e-2',
        tickets: 1,
        totalPrice: 40,
        bookedAt: new Date().toISOString(),
        status: 'cancelled',
        event: sampleEvents[1],
      },
    ];
    mockedApi.getMyBookings.mockResolvedValue(bookings);
    mockedApi.cancelBooking.mockResolvedValue({
      booking: { ...bookings[0], status: 'cancelled' },
      event: { ...sampleEvents[0], seatsAvailable: 14 },
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    );

    await screen.findByText('Neon Skyline Live');

    // Trigger search filter
    await user.type(screen.getByPlaceholderText(/search event name/i), 'Neon');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));
    await waitFor(() => {
      expect(mockedApi.searchEvents).toHaveBeenCalled();
    });

    // Navigate to My Bookings
    await user.click(screen.getByRole('link', { name: /my bookings/i }));
    const upcomingCard = await screen.findByTestId('booking-card-b-upcoming');
    const cancelledCard = screen.getByTestId('booking-card-b-cancelled');

    expect(within(upcomingCard).getByRole('button', { name: /cancel booking/i })).toBeEnabled();
    expect(within(cancelledCard).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();

    await user.click(within(upcomingCard).getByRole('button', { name: /cancel booking/i }));
    await waitFor(() => {
      expect(mockedApi.cancelBooking).toHaveBeenCalledWith('b-upcoming');
    });
  });

  it('allows Admin users to create events and add seats in Admin Panel', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventpulse_token', 'jwt-admin');
    mockedApi.getMe.mockResolvedValue(adminUser);
    mockedApi.getEvents.mockResolvedValue([sampleEvents[0]]);
    mockedApi.createEvent.mockResolvedValue({
      id: 'e-new',
      eventCode: 'TECH-99',
      name: 'React Conf',
      venue: 'Expo Hall',
      category: 'conference',
      dateTime: futureDate(20),
      ticketPrice: 199,
      seatsAvailable: 150,
    });
    mockedApi.addSeats.mockResolvedValue({
      ...sampleEvents[0],
      seatsAvailable: 62,
    });

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    await screen.findByRole('heading', { name: /admin event management/i });

    await user.type(screen.getByLabelText(/event code/i), 'TECH-99');
    await user.type(screen.getByLabelText(/event name/i), 'React Conf');
    await user.type(screen.getByLabelText(/venue/i), 'Expo Hall');
    await user.selectOptions(screen.getByLabelText(/category/i), 'conference');
    await user.type(screen.getByLabelText(/date & time/i), '2027-05-01T10:00');
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '199');
    await user.clear(screen.getByLabelText(/seats available/i));
    await user.type(screen.getByLabelText(/seats available/i), '150');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(mockedApi.createEvent).toHaveBeenCalled();
    });
    expect(await screen.findByText('React Conf')).toBeInTheDocument();
  });

  it('requires confirmation before deleting an event in Admin Panel', async () => {
    const user = userEvent.setup();
    localStorage.setItem('eventpulse_token', 'jwt-admin');
    mockedApi.getMe.mockResolvedValue(adminUser);
    mockedApi.getEvents.mockResolvedValue([sampleEvents[0]]);
    mockedApi.deleteEvent.mockResolvedValue();

    const confirmSpy = vi.spyOn(window, 'confirm');

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>
    );

    await screen.findByText('Neon Skyline Live');

    confirmSpy.mockReturnValueOnce(false);
    await user.click(screen.getByRole('button', { name: /delete/i }));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(mockedApi.deleteEvent).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    await user.click(screen.getByRole('button', { name: /delete/i }));
    await waitFor(() => {
      expect(mockedApi.deleteEvent).toHaveBeenCalledWith('e-1');
    });

    confirmSpy.mockRestore();
  });
});
