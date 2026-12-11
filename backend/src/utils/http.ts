import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { BadRequestError } from '../errors/AppError';

/**
 * Wraps an async Express route handler so rejected promises forward to error middleware.
 */
export function asyncHandler<TReq extends Request = Request>(
  fn: (req: TReq, res: Response, next: NextFunction) => Promise<void>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req as TReq, res, next)).catch(next);
  };
}

/**
 * Safely reads a single string route parameter from Express v5 params.
 */
export function getRouteParam(req: Request, name: string): string {
  const raw = req.params[name];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !value.trim()) {
    throw new BadRequestError(`Missing required route parameter "${name}"`);
  }
  return value.trim();
}
