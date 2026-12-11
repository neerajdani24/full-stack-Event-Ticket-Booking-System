import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

/**
 * Centralized Express error handler mapping domain errors to clean JSON HTTP responses.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error';
  res.status(500).json({
    error: message,
    code: 'INTERNAL_ERROR',
  });
}
