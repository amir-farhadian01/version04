import { getSource, type Section, type Source } from './source.js';

export interface Gas { centsPerLitre: number; weekOf: string }

/** The survey has no price for Richmond Hill. Toronto is the nearest place it covers. */
const COLUMNS = ['Toronto West/Ouest', 'Toronto East/Est'];

export function parseGas(csv: string, now = Date.now()): Section<Gas> {
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/);
  const names = lines[0].split(',');
  const at = COLUMNS.map((name) => names.indexOf(name));
  const type = names.indexOf('Fuel Type');
  if (at.includes(-1) || type < 0) throw new Error('the columns changed');
  let newest: Gas | null = null;
  for (const line of lines.slice(1)) {
    const cells = line.split(',');
    if (cells[type] !== 'Regular Unleaded Gasoline' || !/^\d{4}-\d\d-\d\d$/.test(cells[0])) continue;
    const prices = at.map((index) => Number(cells[index])).filter((price) => price > 0);
    if (prices.length === at.length && (!newest || cells[0] > newest.weekOf)) {
      newest = { centsPerLitre: Math.round((prices.reduce((sum, price) => sum + price, 0) / prices.length) * 10) / 10, weekOf: cells[0] };
    }
  }
  // Around the holidays a survey can be skipped; an older price is no longer news.
  if (!newest || now - Date.parse(newest.weekOf) > 21 * 86_400_000) throw new Error('no price of the last weeks');
  return {
    data: newest,
    source: { name: 'Government of Ontario', url: 'https://data.ontario.ca/en/dataset/fuels-price-survey-information' },
    updatedAt: `${newest.weekOf}T17:00:00.000Z`,
  };
}

export const gasSource: Source<Gas> = {
  key: 'gas:toronto',
  freshSeconds: 6 * 3600,
  usableSeconds: 7 * 86_400,
  read: async () => parseGas(await (await getSource('https://ontario.ca/v1/files/fuel-prices/fueltypesall.csv', 30_000)).text()),
};
