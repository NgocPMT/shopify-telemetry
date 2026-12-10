import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';

describe('HealthController (integration)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/health (GET) returns 200 with ok status', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('/ (GET) returns 404 after removing getHello', () => {
    return request(app.getHttpServer()).get('/').expect(404);
  });

  it('/health (POST) returns 404', () => {
    return request(app.getHttpServer()).post('/health').expect(404);
  });

  afterEach(async () => {
    await app.close();
  });
});
