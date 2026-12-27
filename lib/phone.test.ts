import { expect, it } from 'vitest';
import { normalizePhone, phoneSpellings } from './phone.js';

it.each(['+1 (416) 555-0100', '4165550100', '1-416-555-0100', ' 416.555.0100 '])('saves %s in one spelling', (text) => {
  expect(normalizePhone(text)).toBe('+14165550100');
});

it.each(['', 'abc', '12345', '416-555-0100x9', '+1234567890123456'])('refuses %s', (text) => {
  expect(normalizePhone(text)).toBeNull();
});

it('keeps numbers of other countries', () => {
  expect(normalizePhone('+44 20 7946 0958')).toBe('+442079460958');
});

it('finds a number that was saved before it had one spelling', () => {
  expect(phoneSpellings('416 555 0100')).toEqual(['416 555 0100', '+14165550100', '14165550100', '4165550100']);
  expect(phoneSpellings('sam')).toEqual(['sam']);
});
