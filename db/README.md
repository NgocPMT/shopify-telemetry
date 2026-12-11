# Database Migrations

PostgreSQL 17 schema managed with [`dbmate`](https://github.com/amacneil/dbmate).

## Local Setup

1. Start PostgreSQL:

   ```bash
   docker compose up -d postgres --wait
   ```

2. Apply pending migrations:

   ```bash
   docker compose run --rm dbmate up
   ```

3. Check migration status:

   ```bash
   docker compose run --rm dbmate status
   ```

4. Roll back the most recent migration:

   ```bash
   docker compose run --rm dbmate down
   ```

5. Create a new migration file:

   ```bash
   docker compose run --rm dbmate new <migration_name>
   ```
