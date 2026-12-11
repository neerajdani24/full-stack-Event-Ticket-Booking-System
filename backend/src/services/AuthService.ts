import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import {
  BadRequestError,
  ConflictError,
  UnauthorizedError,
} from '../errors/AppError';
import type { IUserRepository, UserRecord } from '../repositories/UserRepository';

export interface AuthConfig {
  jwtSecret: string;
  jwtExpiresIn: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: Date;
}

export interface AuthTokenPayload {
  userId: string;
  email: string;
  role: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

/**
 * Handles user registration, credential verification, and JWT token management.
 */
export class AuthService {
  private static readonly SALT_ROUNDS = 10;

  constructor(
    private readonly userRepo: IUserRepository,
    private readonly config: AuthConfig
  ) {}

  async register(input: unknown): Promise<AuthResult> {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
      throw new BadRequestError(parsed.error.issues[0]?.message ?? 'Invalid registration data');
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const existing = await this.userRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, AuthService.SALT_ROUNDS);
    const created = await this.userRepo.create({
      name: parsed.data.name,
      email: normalizedEmail,
      passwordHash,
      role: 'USER',
    });

    const user = this.toPublicUser(created);
    const token = this.signToken(user);
    return { user, token };
  }

  async login(input: unknown): Promise<AuthResult> {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
      throw new BadRequestError(parsed.error.issues[0]?.message ?? 'Invalid login credentials');
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const userRecord = await this.userRepo.findByEmail(normalizedEmail);
    if (!userRecord) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(parsed.data.password, userRecord.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const user = this.toPublicUser(userRecord);
    const token = this.signToken(user);
    return { user, token };
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const userRecord = await this.userRepo.findById(userId);
    if (!userRecord) {
      throw new UnauthorizedError('User account no longer exists');
    }
    return this.toPublicUser(userRecord);
  }

  verifyToken(token: string): AuthTokenPayload {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret) as jwt.JwtPayload;
      if (!decoded.userId || !decoded.email || !decoded.role) {
        throw new UnauthorizedError('Invalid authentication token');
      }
      return {
        userId: String(decoded.userId),
        email: String(decoded.email),
        role: String(decoded.role),
      };
    } catch {
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  }

  private signToken(user: PublicUser): string {
    const payload: AuthTokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
    };
    return jwt.sign(payload, this.config.jwtSecret, {
      expiresIn: this.config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
  }

  private toPublicUser(record: UserRecord): PublicUser {
    return {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role,
      createdAt: record.createdAt,
    };
  }
}
