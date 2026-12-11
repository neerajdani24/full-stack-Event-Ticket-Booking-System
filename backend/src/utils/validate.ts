import type { ZodType } from 'zod';
import { BadRequestError } from '../errors/AppError';

/**
 * Validates unknown input against a Zod schema and throws BadRequestError on failure.
 */
export function parseOrThrow<T>(
  schema: ZodType<T>,
  input: unknown,
  fallbackMessage = 'Invalid request data'
): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestError(result.error.issues[0]?.message ?? fallbackMessage);
  }
  return result.data;
}
