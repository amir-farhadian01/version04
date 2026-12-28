import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./bus.js', () => ({ publish: vi.fn() }));
import { authLimiter } from './rateLimiter.js';

/** An app as behind the web server of `deploy/`, which puts the real address last in the header. */
function app() {
  const server = express();
  server.set('trust proxy', 1);
  server.post('/login', authLimiter, (_req, res) => res.json({}));
  return server;
}

describe('the limit on sign-in behind the web server', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('counts each visitor alone, and an invented address does not help', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const server = app();
    const attempt = (forwarded: string) => request(server).post('/login').set('X-Forwarded-For', forwarded);
    for (let i = 0; i < 10; i++) expect((await attempt(`10.0.0.${i}, 198.51.100.7`)).status).toBe(200);
    expect((await attempt('10.0.0.99, 198.51.100.7')).status).toBe(429);
    expect((await attempt('198.51.100.8')).status).toBe(200);
  });
});
