import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { generateContent } = vi.hoisted(() => ({ generateContent: vi.fn() }));
vi.mock('@google/genai', () => ({ GoogleGenAI: class { models = { generateContent }; }, ThinkingLevel: { LOW: 'LOW' } }));
vi.mock('../redis.js', async () => ({ getRedis: (await import('../cache.js')).getRedis }));
import { askAboutToday, canAsk } from './ask.js';

beforeEach(() => { generateContent.mockResolvedValue({ text: ' Yes. ' }); });
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it('is off without a key', async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  expect(canAsk()).toBe(false);
  expect(await askAboutToday('What is on?', {})).toBeNull();
  expect(generateContent).not.toHaveBeenCalled();
});

it('tells the model the local time, and stops at the limit of the day, also for questions at the same moment', async () => {
  vi.stubEnv('GEMINI_API_KEY', 'synthetic');
  expect(await askAboutToday('What is on?', { start: '2027-01-02T01:00:00.000Z', date: '2027-01-01' })).toBe('Yes.');
  const { contents } = generateContent.mock.calls[0][0] as { contents: string };
  expect(contents).toMatch(/Friday, January 1, 2027.*8:00/);
  expect(contents).not.toContain('T01:00');
  const answers = await Promise.all(Array.from({ length: 520 }, () => askAboutToday('What is on?', {})));
  expect(answers.filter(Boolean)).toHaveLength(499);
  expect(generateContent).toHaveBeenCalledTimes(500);
});
