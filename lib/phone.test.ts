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
  const spellings = phoneSpellings('4165550100');
  for (const old of ['+14165550100', '14165550100', '416 555 0100', '+1 416 555 0100', '(416) 555-0100', '+1 (416) 555-0100', '1-416-555-0100']) {
    expect(spellings).toContain(old);
  }
  expect(new Set(spellings.map(normalizePhone))).toEqual(new Set(['+14165550100']));
  expect(phoneSpellings('sam')).toEqual(['sam']);
});
