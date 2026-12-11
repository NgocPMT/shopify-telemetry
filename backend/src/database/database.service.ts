import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kysely, PostgresDialect, sql } from 'kysely';
import { Pool } from 'pg';
import type { DB } from './db.types.js';

/** Manages the shared Kysely PostgreSQL query builder and connection pool lifecycle. */
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly db: Kysely<DB>;

  constructor(configService: ConfigService) {
    const connectionString = configService.getOrThrow<string>('DATABASE_URL');

    this.db = new Kysely<DB>({
      dialect: new PostgresDialect({
        pool: new Pool({
          connectionString,
          max: 10,
        }),
      }),
    });
  }

  /** Verifies database connectivity with a lightweight SELECT 1 query. */
  async ping(): Promise<void> {
    await sql`SELECT 1`.execute(this.db);
  }

  /** Closes the underlying pg connection pool during application shutdown. */
  async onModuleDestroy(): Promise<void> {
    await this.db.destroy();
  }
}
