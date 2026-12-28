import { describe, expect, it } from 'vitest';
import { areaOfAddress, customerForBusiness, customerNameForBusiness, customerPickedBusiness, hideContactInOrder, hideInText } from './customerContact.js';

describe('customerPickedBusiness', () => {
  it.each([
    ['matching', null, false], ['matched', null, false], ['contracted', null, true], ['in_progress', null, true],
    ['cancelled', null, false], ['cancelled', {}, true],
  ] as const)('%s with job %j: %s', (status, jobRecord, picked) => {
    expect(customerPickedBusiness({ status, jobRecord })).toBe(picked);
  });
  it('counts a custom bundle, which names its business, until it is cancelled', () => {
    expect(customerPickedBusiness({ status: 'submitted', orderKind: 'custom_bundle' })).toBe(true);
    expect(customerPickedBusiness({ status: 'cancelled', orderKind: 'custom_bundle' })).toBe(false);
  });
});

describe('areaOfAddress', () => {
  it.each([
    ['12 King St W, Toronto, ON M5V 2T6, Canada', 'Toronto, ON'],
    ['Unit 4, 12 King St W, Toronto, ON', 'Toronto, ON'],
    ['King Street, Queen Avenue, Toronto', 'Toronto'],
    ['12 rue Principale, Montréal, QC H2X 1Y4', 'Montréal, QC'],
    ['12 King St, Apt B, Toronto', 'Toronto'],
    ['Sunset House, Elm Grove, Toronto', 'Toronto'],
    ['Richmond Hill, خیابان نمونه پلاک ۱۲, Ontario', 'Ontario'], ['Richmond Hill, Sample Street ۱۲', ''],
    ['列治文山, 样本街十二号', ''], ['नमूना मार्ग १२، Richmond Hill', 'Richmond Hill'],
    ['12 King St W', ''], ['', ''], [null, ''],
  ])('%s: %s', (address, area) => expect(areaOfAddress(address)).toBe(area));
});

it('hides contact details in the text and the answers of an order, and keeps the rest', () => {
  expect(hideContactInOrder({
    id: 'order-1', customerId: 'customer-1', address: '12 King St W, Toronto, ON', locationLat: 43.7, locationLng: -79.4,
    description: 'At 12 king st w. Call (416) 555-0199 or a.b@example.com. Oil 5W-30, 2 cars, 2019.',
    answers: { q1: 'Sample Person', q2: ['+1 416 555 0199', 'blue'], email: 'x', nested: { note: 'M5V 2T6' }, count: 2 },
    schemaSnapshot: { fields: [{ id: 'q1', type: 'text', label: 'Full name' }] },
  })).toMatchObject({
    id: 'order-1', customerId: null, address: 'Toronto, ON', locationLat: null, locationLng: null,
    description: 'At •••. Call ••• or •••. Oil 5W-30, 2 cars, 2019.',
    answers: { q2: ['•••', 'blue'], nested: { note: '•••' }, count: 2 },
  });
  expect(hideContactInOrder({ answers: { email: 'x' } }).answers).toEqual({});
});

it.each([
  ['Unit 5, 12 Main St, Toronto', 'Come to 12 Main St', 'Come to •••'],
  ['', '+44 20 7946 0958 or 416 555 12 34', '••• or •••'],
  ['', 'कॉल ४१६ ५५५ ०१९९', 'कॉल •••'],
  ['', '416 - 555 - 0199 or 416/555/0199', '••• or •••'],
  ...['On 2027-01-05 10:30 or 05.01.2027 10.30', 'budget 1500 2000 2500', 'rooms 10 12 14 16 18', '/uploads/1735300000000-x.jpg']
    .map((text) => ['', text, text]),
])('hides other ways to write a contact detail (%s)', (address, description, shown) => {
  expect(hideContactInOrder({ address, description }).description).toBe(shown);
});

it('hides a number or a street that is written in another way', () => {
  for (const text of ['۴۱۶۵۵۵۰۱۴۲', '٤١٦ ٥٥٥ ٠١٤٢', '4 1 6 5 5 5 0 1 4 2', '4-1-6-5-5-5-0-1-4-2', '12 Main St', '12 main st w', '12 King George Avenue', '12 rue Sainte-Catherine', '12, boul. de la Paix']) {
    expect(hideInText(`Here: ${text}, thanks`, '12 Main Street, Toronto')).toBe('Here: •••, thanks');
  }
  for (const text of ['قیمت ۱۲۰ دلار، ساعت ۱۰:۳۰', '2027-01-05 10:30', '2 cars and 4 tires', 'Sizes 1 2 3 4 5', '1200 square feet', '10 minutes drive', 'Need 3 people for the drive', 'Fix 4 potholes on my drive', '2 toilets in the court', 'I have 2 broken taps near dr Smith', 'In 2 days, between 10 and 12']) {
    expect(hideInText(text, '12 Main Street, Toronto')).toBe(text);
  }
});

it('stays fast for a very long text', () => {
  const started = performance.now();
  for (const description of ['a'.repeat(1_000_000), `a@${'a-'.repeat(500_000)}`, '4'.repeat(1_000_000), '4 '.repeat(500_000)]) {
    hideContactInOrder({ address: '12 King St, Toronto', description });
  }
  expect(performance.now() - started).toBeLessThan(2000);
});

it('hides answers that are a name, a number to call or a place on the map', () => {
  expect(hideContactInOrder({
    answers: { q1: 'Sample Person', q2: 4165550199, q3: { lat: 43.7, lng: -79.4 }, contact_name: 'Sample Person', q4: 4165550199, brand_name: 'Acme', q5: 'large' },
    schemaSnapshot: { fields: [{ id: 'q1', label: 'Contact name' }, { id: 'q2', label: 'Cell' }, { id: 'q5', label: 'Cellar size' }] },
  }).answers).toEqual({ q3: {}, q4: '•••', brand_name: 'Acme', q5: 'large' });
});

it('shows the first name before the choice and everything after it', () => {
  const customer = { id: 'customer-1', displayName: 'Sample Person', firstName: null, lastName: 'Person', phone: '1' };
  expect(customerForBusiness(customer, true)).toBe(customer);
  expect(customerForBusiness(customer, false)).toEqual({ id: null, displayName: 'Sample', firstName: 'Sample', lastName: null, phone: null });
  expect(customerNameForBusiness({ displayName: 'sample@example.com' }, false)).toBe('Customer');
  expect(customerNameForBusiness({ firstName: 'sample.person' }, false)).toBe('Customer');
  expect(customerNameForBusiness(customer, true)).toBe('Sample Person');
});

it('shows a business only what the admin wrote for a request in the own words of the customer', () => {
  const order = { address: '样本街十二号', description: '水龙头漏水，样本街十二号' };
  expect(hideContactInOrder({ ...order, schemaSnapshot: { written: true, job: null } })).toMatchObject({ address: '', description: '' });
  expect(hideContactInOrder({ ...order, schemaSnapshot: { written: true, job: null, text: '水龙头漏水', area: 'Richmond Hill' } }))
    .toMatchObject({ address: 'Richmond Hill', description: '水龙头漏水' });
});
