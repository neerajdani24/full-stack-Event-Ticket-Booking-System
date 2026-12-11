import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthService } from '../../src/services/AuthService';
import { ConflictError, UnauthorizedError, BadRequestError } from '../../src/errors/AppError';
import type { IUserRepository, UserRecord } from '../../src/repositories/UserRepository';

function createMockUserRepo(): IUserRepository {
  const users: UserRecord[] = [];
  let idCounter = 1;

  return {
    findByEmail: vi.fn(async (email: string) => {
      return users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
    }),
    findById: vi.fn(async (id: string) => {
      return users.find((u) => u.id === id) ?? null;
    }),
    create: vi.fn(async (data) => {
      const record: UserRecord = {
        id: `user-${idCounter++}`,
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        role: data.role ?? 'USER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      users.push(record);
      return record;
    }),
  };
}

describe('AuthService (Unit)', () => {
  let userRepo: IUserRepository;
  let authService: AuthService;

  beforeEach(() => {
    userRepo = createMockUserRepo();
    authService = new AuthService(userRepo, {
      jwtSecret: 'unit-test-secret-key',
      jwtExpiresIn: '1h',
    });
  });

  it('registers a new user with hashed password, USER role, and JWT token', async () => {
    const result = await authService.register({
      name: 'Alice Johnson',
      email: 'Alice@Example.com',
      password: 'Password123!',
    });

    expect(result.user.id).toBeDefined();
    expect(result.user.name).toBe('Alice Johnson');
    expect(result.user.email).toBe('alice@example.com');
    expect(result.user.role).toBe('USER');
    expect((result.user as Record<string, unknown>).passwordHash).toBeUndefined();
    expect(typeof result.token).toBe('string');
    expect(result.token.split('.')).toHaveLength(3);

    const saved = await userRepo.findByEmail('alice@example.com');
    expect(saved).not.toBeNull();
    expect(saved!.passwordHash).not.toBe('Password123!');
  });

  it('rejects duplicate email registration with ConflictError', async () => {
    await authService.register({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    await expect(
      authService.register({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'Password123!',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('rejects invalid registration inputs with BadRequestError', async () => {
    await expect(
      authService.register({
        name: '',
        email: 'not-an-email',
        password: '123',
      })
    ).rejects.toThrow(BadRequestError);
  });

  it('logs in an existing user with valid credentials and returns JWT', async () => {
    await authService.register({
      name: 'Bob Smith',
      email: 'bob@example.com',
      password: 'SecretPassword99',
    });

    const result = await authService.login({
      email: 'bob@example.com',
      password: 'SecretPassword99',
    });

    expect(result.user.email).toBe('bob@example.com');
    expect(result.token).toBeTruthy();

    const verified = authService.verifyToken(result.token);
    expect(verified.userId).toBe(result.user.id);
    expect(verified.role).toBe('USER');
  });

  it('rejects login with incorrect password or unknown email', async () => {
    await authService.register({
      name: 'Bob Smith',
      email: 'bob@example.com',
      password: 'SecretPassword99',
    });

    await expect(
      authService.login({ email: 'bob@example.com', password: 'WrongPassword' })
    ).rejects.toThrow(UnauthorizedError);

    await expect(
      authService.login({ email: 'nobody@example.com', password: 'SecretPassword99' })
    ).rejects.toThrow(UnauthorizedError);
  });
});
