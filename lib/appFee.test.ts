import { expect, it } from 'vitest';
import { splitPrice } from './appFee.js';

it('takes about 10%, and fee and share are together the price to the cent', () => {
  expect(splitPrice(150)).toEqual({ fee: 15, share: 135 });
  expect(splitPrice(0)).toEqual({ fee: 0, share: 0 });
  for (const price of [0.01, 19.99, 95.55, 1234.56]) {
    const { fee, share } = splitPrice(price);
    expect(Math.round(fee * 100) + Math.round(share * 100)).toBe(Math.round(price * 100));
  }
});
