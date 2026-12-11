import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

/** Guards manual sync endpoints with a shared X-Sync-Secret header. */
@Injectable()
export class SyncSecretGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expectedSecret = process.env.SYNC_SECRET;
    if (!expectedSecret) {
      throw new UnauthorizedException('Sync secret is not configured');
    }

    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
    }>();
    const rawHeader = request.headers['x-sync-secret'];
    const providedSecret = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (typeof providedSecret !== 'string' || providedSecret.length === 0) {
      throw new UnauthorizedException('Missing X-Sync-Secret header');
    }

    if (!timingSafeEqual(sha256(providedSecret), sha256(expectedSecret))) {
      throw new UnauthorizedException('Invalid X-Sync-Secret header');
    }

    return true;
  }
}
