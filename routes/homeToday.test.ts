// @vitest-environment node
import express from 'express';
import request from 'supertest';
import { beforeEach, expect, it, vi } from 'vitest';

const { readSection, askAboutToday, canAsk } = vi.hoisted(() => ({ readSection: vi.fn(), askAboutToday: vi.fn(), canAsk: vi.fn() }));
vi.mock('../lib/today/source.js', () => ({ readSection, getSource: vi.fn() }));
vi.mock('../lib/today/ask.js', () => ({ askAboutToday, canAsk }));
import routes from './homeToday.js';

const app = express().use(express.json()).use('/api/home', routes);
beforeEach(() => { vi.resetAllMocks(); readSection.mockResolvedValue(null); });

it('answers without an account, and with null for a silent source', async () => {
  const answer = await request(app).get('/api/home/today').expect(200);
  expect(answer.body.data).toEqual({ area: { name: 'Richmond Hill' }, weather: null, gas: null, events: null });
});

it('gives places for a position, and for none', async () => {
  const near = await request(app).post('/api/home/places').send({ lat: 43.85, lng: -79.38 }).expect(200);
  expect(near.body.data).toMatchObject({ fromPerson: true });
  const none = await request(app).post('/api/home/places').send({ lat: 'here' }).expect(200);
  expect(none.body.data).toMatchObject({ fromPerson: false });
});

it('asks only with a service and a real question', async () => {
  canAsk.mockReturnValue(false);
  await request(app).post('/api/home/ask').send({ question: 'What is on tonight?' }).expect(503);
  expect(askAboutToday).not.toHaveBeenCalled();
  canAsk.mockReturnValue(true);
  await request(app).post('/api/home/ask').send({ question: 'x'.repeat(301) }).expect(400);
  askAboutToday.mockResolvedValue('A market.');
  const answer = await request(app).post('/api/home/ask').send({ question: 'What is on tonight?' }).expect(200);
  expect(answer.body.data.answer).toBe('A market.');
});
