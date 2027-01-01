import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { hideServerErrors, lastError, SERVER_ERROR } from './hideServerErrors.js';

vi.spyOn(console, 'error').mockImplementation(() => {});

const app = express();
app.use(hideServerErrors);
app.use(express.json());
app.get('/raw', (_req, res) => res.status(500).json({ error: 'relation "User" does not exist', code: 'X', details: 'stack' }));
app.get('/refused', (_req, res) => res.status(400).json({ error: 'Name is required' }));
app.get('/thrown', () => {
  throw new Error('password=hunter2');
});
app.post('/body', (_req, res) => res.json({ ok: true }));
app.use(lastError);

describe('server errors', () => {
  it('never carry what broke', async () => {
    expect((await request(app).get('/raw')).body).toEqual({ error: SERVER_ERROR, code: 'X' });
    const thrown = await request(app).get('/thrown');
    expect(thrown.status).toBe(500);
    expect(thrown.text).not.toContain('hunter2');
  });

  it('leave refusals as they are, and a bad body stays a 400', async () => {
    expect((await request(app).get('/refused')).body).toEqual({ error: 'Name is required' });
    expect((await request(app).post('/body').set('Content-Type', 'application/json').send('{')).status).toBe(400);
  });
});
