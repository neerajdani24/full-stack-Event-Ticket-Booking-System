import React, { useState } from 'react';
import { Minus, Plus, Ticket, X } from 'lucide-react';
import type { EventItem } from '../types';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (tickets: number) => Promise<void>;
}

export function BookingModal({ event, onClose, onConfirm }: BookingModalProps) {
  const [ticketsInput, setTicketsInput] = useState<string>('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxSeats = event.seatsAvailable;
  const parsedTickets = Number(ticketsInput);
  const validTickets = Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 0;
  const totalPrice = (event.ticketPrice * validTickets).toFixed(2);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(parsedTickets) || parsedTickets < 1 || parsedTickets > maxSeats) {
      setError(`Please select between 1 and ${maxSeats} tickets.`);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(parsedTickets);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              {event.eventCode} · {event.category}
            </span>
            <h2 id="booking-modal-title" className="mt-1 text-lg font-bold text-slate-900">
              {event.name}
            </h2>
            <p className="text-xs text-slate-500">
              {event.venue} · {new Date(event.dateTime).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="ticket-quantity"
              className="block text-sm font-medium text-slate-700"
            >
              Number of Tickets
            </label>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease tickets"
                onClick={() =>
                  setTicketsInput(String(Math.max(1, (validTickets || 1) - 1)))
                }
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                id="ticket-quantity"
                type="number"
                min={1}
                max={maxSeats}
                step={1}
                value={ticketsInput}
                onChange={(e) => setTicketsInput(e.target.value)}
                className="w-24 rounded-xl border border-slate-300 px-3 py-2 text-center text-base font-semibold text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase tickets"
                onClick={() =>
                  setTicketsInput(String(Math.min(maxSeats, (validTickets || 0) + 1)))
                }
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" />
              </button>
              <span className="ml-auto text-xs font-medium text-slate-500">
                {maxSeats} available
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Price per ticket</span>
              <span>${event.ticketPrice.toFixed(2)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Total Amount</span>
              <span className="text-indigo-600">${totalPrice}</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Ticket className="h-4 w-4" />
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
