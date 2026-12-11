import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import type { EventItem } from '../types';

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

const emptyForm: EventFormState = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '50',
  seatsAvailable: '100',
};

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminEventsPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<EventFormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getEvents(true);
      setEvents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const payload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
    };

    try {
      if (editingId) {
        const updated = await api.updateEvent(editingId, payload);
        setEvents((prev) => prev.map((ev) => (ev.id === editingId ? updated : ev)));
        setEditingId(null);
        setForm(emptyForm);
        showNotice(`Updated "${updated.name}".`);
      } else {
        const created = await api.createEvent(payload);
        setEvents((prev) => [...prev, created]);
        setForm(emptyForm);
        showNotice(`Created "${created.name}".`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (evt: EventItem) => {
    setEditingId(evt.id);
    setForm({
      eventCode: evt.eventCode,
      name: evt.name,
      venue: evt.venue,
      category: evt.category,
      dateTime: toLocalDateTimeInput(evt.dateTime),
      ticketPrice: String(evt.ticketPrice),
      seatsAvailable: String(evt.seatsAvailable),
    });
    setError(null);
  };

  const handleDelete = async (evt: EventItem) => {
    if (!window.confirm(`Delete "${evt.name}" (${evt.eventCode})? This action cannot be undone.`)) {
      return;
    }

    setError(null);
    try {
      await api.deleteEvent(evt.id);
      setEvents((prev) => prev.filter((item) => item.id !== evt.id));
      showNotice(`Deleted "${evt.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    }
  };

  const handleAddSeats = async (eventId: string) => {
    const raw = seatInputs[eventId] ?? '25';
    const seats = parseInt(raw, 10);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Seats to add must be a whole number of at least 1.');
      return;
    }

    setError(null);
    try {
      const updated = await api.addSeats(eventId, seats);
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? updated : ev)));
      setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
      showNotice(`Added ${seats} seats to "${updated.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Admin Event Management</h1>
        <p className="mt-1 text-sm text-slate-500">
          Create new events, edit schedules and pricing, replenish seat inventory, or remove events.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-medium text-emerald-800"
        >
          {notice}
        </div>
      )}

      {/* Event Form */}
      <form
        onSubmit={handleSubmit}
        className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? 'Edit Event Details' : 'Create New Event'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
              className="text-sm font-medium text-slate-500 hover:text-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="evt-code" className="block text-xs font-semibold text-slate-600">
              Event Code
            </label>
            <input
              id="evt-code"
              type="text"
              required
              placeholder="CONC-2027-09"
              value={form.eventCode}
              onChange={(e) => setForm((f) => ({ ...f, eventCode: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="evt-name" className="block text-xs font-semibold text-slate-600">
              Event Name
            </label>
            <input
              id="evt-name"
              type="text"
              required
              placeholder="Summer Indie Fest"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="evt-venue" className="block text-xs font-semibold text-slate-600">
              Venue
            </label>
            <input
              id="evt-venue"
              type="text"
              required
              placeholder="Grand Arena"
              value={form.venue}
              onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="evt-category" className="block text-xs font-semibold text-slate-600">
              Category
            </label>
            <select
              id="evt-category"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </div>

          <div>
            <label htmlFor="evt-datetime" className="block text-xs font-semibold text-slate-600">
              Date &amp; Time
            </label>
            <input
              id="evt-datetime"
              type="datetime-local"
              required
              value={form.dateTime}
              onChange={(e) => setForm((f) => ({ ...f, dateTime: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="evt-price" className="block text-xs font-semibold text-slate-600">
              Ticket Price ($)
            </label>
            <input
              id="evt-price"
              type="number"
              min={0}
              step="0.01"
              required
              value={form.ticketPrice}
              onChange={(e) => setForm((f) => ({ ...f, ticketPrice: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="evt-seats" className="block text-xs font-semibold text-slate-600">
              Seats Available
            </label>
            <input
              id="evt-seats"
              type="number"
              min={0}
              step={1}
              required
              value={form.seatsAvailable}
              onChange={(e) => setForm((f) => ({ ...f, seatsAvailable: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" />
              {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </div>
      </form>

      {/* Events Inventory Table */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Schedule &amp; Venue</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Seats</th>
                <th className="px-5 py-3.5">Add Seats</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Loading event inventory...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    No events found. Create one above.
                  </td>
                </tr>
              ) : (
                events.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <span className="font-mono text-xs text-indigo-600">{evt.eventCode}</span>
                      <p className="font-semibold text-slate-900">{evt.name}</p>
                      <span className="text-xs capitalize text-slate-500">{evt.category}</span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      <p>{new Date(evt.dateTime).toLocaleString()}</p>
                      <p className="text-xs text-slate-400">{evt.venue}</p>
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      ${evt.ticketPrice.toFixed(2)}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {evt.seatsAvailable}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          step={1}
                          aria-label={`Add seats for ${evt.name}`}
                          placeholder="25"
                          value={seatInputs[evt.id] ?? ''}
                          onChange={(e) =>
                            setSeatInputs((prev) => ({ ...prev, [evt.id]: e.target.value }))
                          }
                          className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddSeats(evt.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(evt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(evt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
