import { z } from 'zod';
import { AREA } from './area.js';
import { getSource, type Section, type Source } from './source.js';

export type Sky = 'sunny' | 'clear' | 'mixed' | 'cloudy' | 'drizzle' | 'rain' | 'heavyRain' | 'storm' | 'freezingRain' | 'rainSnow' | 'snow' | 'heavySnow' | 'icePellets' | 'fog' | 'smoke' | 'windy';
export interface ForecastPart { date: string; night: boolean; sky: Sky | null; chance: boolean; tempC: number | null }
export interface Weather {
  tempC: number;
  /** Null when the station near the city measures no sky; the forecast still tells it. */
  sky: Sky | null;
  station: string;
  forecast: ForecastPart[];
  /** In the words of Environment Canada, which writes them in English and French only. */
  warnings: { en: string; fr: string; url: string | null; until: string | null }[];
}

/** The numbers of Environment Canada's pictures, so that every language can name the sky itself. */
const SKY: Record<number, Sky> = {
  0: 'sunny', 1: 'sunny', 2: 'mixed', 3: 'cloudy', 4: 'cloudy', 5: 'mixed', 6: 'rain', 7: 'rainSnow', 8: 'snow', 9: 'storm',
  10: 'cloudy', 12: 'rain', 13: 'heavyRain', 14: 'freezingRain', 15: 'rainSnow', 16: 'snow', 17: 'snow', 18: 'heavySnow', 19: 'heavyRain',
  23: 'smoke', 24: 'fog', 25: 'snow', 27: 'icePellets', 28: 'drizzle',
  30: 'clear', 31: 'clear', 32: 'mixed', 33: 'cloudy', 34: 'cloudy', 35: 'mixed', 36: 'rain', 37: 'rainSnow', 38: 'snow', 39: 'storm',
  40: 'heavySnow', 43: 'windy', 44: 'smoke',
};
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const OLDEST_MS = 4 * 3_600_000;

const both = <T extends z.ZodTypeAny>(value: T) => z.object({ en: value, fr: value });
const icon = z.object({ value: z.number().nullish() });
const Answer = z.object({ properties: z.object({
  currentConditions: z.object({
    timestamp: both(z.string()),
    iconCode: icon.nullish(),
    temperature: z.object({ value: both(z.number()) }),
    station: z.object({ value: both(z.string()) }),
  }),
  forecastGroup: z.object({
    timestamp: both(z.string()),
    forecasts: z.array(z.object({
      period: z.object({ value: both(z.string()) }),
      abbreviatedForecast: z.object({ icon, textSummary: both(z.string()) }),
      temperatures: z.object({ temperature: z.array(z.object({ value: both(z.number()) })).nullish() }).nullish(),
    })),
  }),
  warnings: z.array(z.object({ description: both(z.string()), expiryTime: both(z.string()).nullish(), url: both(z.string()).nullish(), type: both(z.string()).nullish() })).nullish(),
}) });

const skyOf = (value: { value?: number | null } | null | undefined) => (value?.value == null ? null : SKY[value.value] ?? null);

/** "Monday night" in a forecast written on 28 December → 2026-12-28. */
function dateOf(weekday: string, from: Date): string | null {
  const wanted = DAYS.indexOf(weekday);
  if (wanted < 0) return null;
  const day = new Date(`${from.toLocaleDateString('en-CA', { timeZone: 'America/Toronto' })}T12:00:00Z`);
  // Just after midnight the forecast still starts with the night of the day before.
  const ahead = (wanted - day.getUTCDay() + 7) % 7;
  day.setUTCDate(day.getUTCDate() + (ahead === 6 ? -1 : ahead));
  return day.toISOString().slice(0, 10);
}

export function parseWeather(json: unknown, now = Date.now()): Section<Weather> {
  const { currentConditions: current, forecastGroup, warnings } = Answer.parse(json).properties;
  // A station that stopped measuring says nothing about today.
  if (now - Date.parse(current.timestamp.en) > OLDEST_MS) throw new Error('the measurement is old');
  const written = new Date(forecastGroup.timestamp.en);
  const forecast = forecastGroup.forecasts.slice(0, 5).flatMap((part): ForecastPart[] => {
    const words = part.period.value.en.toLowerCase().split(' ');
    const date = dateOf(words[0], written);
    if (!date) return [];
    return [{
      date,
      night: words.includes('night'),
      sky: skyOf(part.abbreviatedForecast.icon),
      chance: /^chance/i.test(part.abbreviatedForecast.textSummary.en),
      tempC: part.temperatures?.temperature?.[0]?.value.en ?? null,
    }];
  });
  return {
    data: {
      tempC: current.temperature.value.en,
      sky: skyOf(current.iconCode),
      station: current.station.value.en,
      forecast,
      warnings: (warnings ?? [])
        .filter((warning) => warning.type?.en !== 'ended' && !(warning.expiryTime && Date.parse(warning.expiryTime.en) < now))
        .map((warning) => ({ en: warning.description.en, fr: warning.description.fr, url: warning.url?.en.startsWith('https://') ? warning.url.en : null, until: warning.expiryTime?.en ?? null })),
    },
    source: { name: 'Environment and Climate Change Canada', url: 'https://weather.gc.ca/en/location/index.html?coords=43.87,-79.43' },
    updatedAt: new Date(current.timestamp.en).toISOString(),
  };
}

export const weatherSource: Source<Weather> = {
  key: `weather:${AREA.weatherId}`,
  freshSeconds: 15 * 60,
  usableSeconds: 3 * 3600,
  stillTrue: (section, now) => (now - Date.parse(section.updatedAt) > OLDEST_MS ? null : {
    ...section, data: { ...section.data, warnings: section.data.warnings.filter(({ until }) => !until || Date.parse(until) >= now) },
  }),
  read: async () => parseWeather(await (await getSource(`https://api.weather.gc.ca/collections/citypageweather-realtime/items/${AREA.weatherId}?f=json&lang=en`)).json()),
};
