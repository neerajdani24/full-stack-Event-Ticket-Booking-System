import type { BookingItem, EventItem, EventSearchParams, User } from '../types';

const TOKEN_KEY = 'eventpulse_token';
const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof payload?.error === 'string'
        ? payload.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

export const api = {
  async register(data: { name: string; email: string; password: string }) {
    return request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async login(data: { email: string; password: string }) {
    return request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getMe(): Promise<User> {
    const res = await request<{ user: User }>('/auth/me');
    return res.user;
  },

  async getEvents(includePast = false): Promise<EventItem[]> {
    const qs = includePast ? '?includePast=true' : '';
    const res = await request<{ events: EventItem[] }>(`/events${qs}`);
    return res.events;
  },

  async searchEvents(params: EventSearchParams): Promise<EventItem[]> {
    const query = new URLSearchParams();
    if (params.name) query.set('name', params.name);
    if (params.venue) query.set('venue', params.venue);
    if (params.category) query.set('category', params.category);
    if (params.startDate) query.set('startDate', new Date(params.startDate).toISOString());
    if (params.endDate) query.set('endDate', new Date(params.endDate).toISOString());
    if (params.minPrice) query.set('minPrice', params.minPrice);
    if (params.maxPrice) query.set('maxPrice', params.maxPrice);
    if (params.includePast) query.set('includePast', 'true');

    const res = await request<{ events: EventItem[] }>(`/events/search?${query.toString()}`);
    return res.events;
  },

  async createEvent(data: {
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    dateTime: string;
    ticketPrice: number;
    seatsAvailable: number;
  }): Promise<EventItem> {
    const res = await request<{ event: EventItem }>('/events', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.event;
  },

  async updateEvent(
    id: string,
    data: Partial<{
      eventCode: string;
      name: string;
      venue: string;
      category: string;
      dateTime: string;
      ticketPrice: number;
      seatsAvailable: number;
    }>
  ): Promise<EventItem> {
    const res = await request<{ event: EventItem }>(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res.event;
  },

  async deleteEvent(id: string): Promise<void> {
    await request<{ message: string }>(`/events/${id}`, {
      method: 'DELETE',
    });
  },

  async bookEvent(eventId: string, tickets: number): Promise<{ booking: BookingItem; event: EventItem }> {
    return request<{ booking: BookingItem; event: EventItem }>(`/events/${eventId}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    });
  },

  async addSeats(eventId: string, seats: number): Promise<EventItem> {
    const res = await request<{ event: EventItem }>(`/events/${eventId}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    });
    return res.event;
  },

  async getMyBookings(): Promise<BookingItem[]> {
    const res = await request<{ bookings: BookingItem[] }>('/bookings/me');
    return res.bookings;
  },

  async cancelBooking(bookingId: string): Promise<{ booking: BookingItem; event: EventItem }> {
    return request<{ booking: BookingItem; event: EventItem }>(`/bookings/${bookingId}/cancel`, {
      method: 'POST',
    });
  },
};
