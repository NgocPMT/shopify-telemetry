import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service.js';

/** Provides the global DatabaseService across feature modules. */
@Global()
@Module({
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
