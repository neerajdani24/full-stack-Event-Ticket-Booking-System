/**
 * Computes exact booking total rounded to 2 decimal places to avoid IEEE-754 rounding drift.
 */
export function calculateTotalPrice(ticketPrice: number, tickets: number): number {
  return Math.round(ticketPrice * tickets * 100) / 100;
}
