import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { AREA } from '../lib/today/area.js';
import { askAboutToday, canAsk } from '../lib/today/ask.js';
import { comingEvents, eventsSource } from '../lib/today/events.js';
import { readExplore } from '../lib/today/explore.js';
import { gasSource } from '../lib/today/gas.js';
import { placesNear } from '../lib/today/places.js';
import { readSection } from '../lib/today/source.js';
import { weatherSource } from '../lib/today/weather.js';

const router = Router();

async function readToday() {
  const [weather, gas, events] = await Promise.all([readSection(weatherSource), readSection(gasSource), readSection(eventsSource)]);
  const coming = events ? comingEvents(events.data) : [];
  return { area: { name: AREA.name }, weather, gas, events: events && coming.length > 0 ? { ...events, data: coming } : null };
}

/** GET /api/home/today: for everybody. A section is null when its source has nothing true to show. */
router.get('/today', async (_req: Request, res: Response) => {
  try {
    res.json({ data: { ...(await readToday()), canAsk: canAsk() } });
  } catch (err) {
    console.error('[today] failed', err instanceof Error ? err.message : err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Today is not available right now' });
  }
});

const positionSchema = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) });

/** POST, so that the position of a person does not end up in the address, and from there in logs. It is not kept. */
router.post('/places', (req: Request, res: Response) => {
  const position = positionSchema.safeParse(req.body);
  res.json({ data: placesNear(position.success ? position.data : null) });
});

const visitLimit = (windowMs: number, max: number, message: string) => rateLimit({
  windowMs,
  max,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  handler: (_req, res) => { res.status(429).json({ code: 'RATE_LIMIT_EXCEEDED', message }); },
});
/** What is on around the person, for Explore. The position is optional and not kept. */
router.post('/explore', visitLimit(60_000, 60, 'Please wait a minute.'), async (req: Request, res: Response) => {
  const position = positionSchema.safeParse(req.body);
  try {
    res.json({ data: await readExplore(position.success ? position.data : null) });
  } catch (err) {
    console.error('[explore] failed', err instanceof Error ? err.message : err);
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Explore is not available right now' });
  }
});

// The second one keeps a single visitor from using up the questions of everybody.
const askLimiters = [visitLimit(60_000, 5, 'Too many questions. Please wait a minute.'), visitLimit(86_400_000, 30, 'Too many questions today.')];
const askSchema = z.object({ question: z.string().trim().min(3).max(300) });

router.post('/ask', ...askLimiters, async (req: Request, res: Response) => {
  const body = askSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Write a question of 3 to 300 letters.' });
  try {
    const answer = canAsk() ? await askAboutToday(body.data.question, { ...(await readToday()), places: placesNear(null).data }) : null;
    if (!answer) return res.status(503).json({ code: 'UNAVAILABLE', message: 'No answer right now.' });
    res.json({ data: { answer } });
  } catch (err) {
    console.error('[today] question failed', err instanceof Error ? err.message : err);
    res.status(503).json({ code: 'UNAVAILABLE', message: 'No answer right now.' });
  }
});

export default router;
