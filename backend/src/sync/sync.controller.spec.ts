import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SyncController } from './sync.controller.js';
import { SyncSecretGuard } from './sync.guard.js';
import type { SyncService } from './sync.service.js';

function createHttpContext(
  headers: Record<string, string | undefined>,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  } as unknown as ExecutionContext;
}

describe('SyncSecretGuard', () => {
  const originalSecret = process.env.SYNC_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.SYNC_SECRET;
    } else {
      process.env.SYNC_SECRET = originalSecret;
    }
  });

  it('allows requests with matching x-sync-secret header', () => {
    process.env.SYNC_SECRET = 'super-secret-token';
    const guard = new SyncSecretGuard();

    expect(
      guard.canActivate(
        createHttpContext({ 'x-sync-secret': 'super-secret-token' }),
      ),
    ).toBe(true);
  });

  it('rejects requests when SYNC_SECRET is not configured', () => {
    delete process.env.SYNC_SECRET;
    const guard = new SyncSecretGuard();

    expect(() =>
      guard.canActivate(createHttpContext({ 'x-sync-secret': 'anything' })),
    ).toThrow(UnauthorizedException);
  });

  it('rejects requests with missing or mismatched x-sync-secret header', () => {
    process.env.SYNC_SECRET = 'super-secret-token';
    const guard = new SyncSecretGuard();

    expect(() => guard.canActivate(createHttpContext({}))).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      guard.canActivate(createHttpContext({ 'x-sync-secret': 'wrong' })),
    ).toThrow(UnauthorizedException);
  });
});

describe('SyncController', () => {
  it('triggers syncAll and returns counts', async () => {
    const syncResult = {
      ordersSynced: 5,
      refundsSynced: 1,
      inventoryItemsSynced: 10,
      inventoryLevelsSynced: 10,
    };
    const syncService = {
      syncAll: vi.fn().mockResolvedValue(syncResult),
    } as unknown as SyncService;

    const controller = new SyncController(syncService);
    await expect(controller.triggerSync()).resolves.toEqual(syncResult);
  });
});
