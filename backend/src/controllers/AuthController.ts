import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/authMiddleware';
import type { AuthService } from '../services/AuthService';
import { asyncHandler } from '../utils/http';

/**
 * HTTP controller for authentication endpoints.
 */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register(req.body);
    res.status(201).json(result);
  });

  login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body);
    res.status(200).json(result);
  });

  me = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = await this.authService.getProfile(req.user!.userId);
    res.status(200).json({ user });
  });
}
