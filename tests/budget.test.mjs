import test from 'node:test';
import assert from 'node:assert/strict';
import {
  costFor,
  summarize,
  breakdownByCategory,
  expenseWarnings,
  toCentavos,
  pesos,
} from '../public/assets/js/budget.js';

const room = {
  id: 1,
  amount_php: '5000.00',
  basis: 'shared',
  capacity: 2,
  price_status: 'reported',
  place: { category: 'stay', name: 'San Juan Surf Resort' },
};
const lunch = {
  id: 2,
  amount_php: '120.25',
  basis: 'each',
  capacity: 1,
  price_status: 'reported',
  place: { category: 'food', name: 'Beach Bum Food Park' },
};
const bus = {
  id: 3,
  amount_php: '700.00',
  basis: 'each',
  capacity: 1,
  price_status: 'sample',
  place: { category: 'ride', name: 'Urbiztondo drop-off area' },
};
const surf = {
  id: 4,
  amount_php: '600.00',
  basis: 'each',
  capacity: 1,
  price_status: 'sample',
  place: { category: 'surf', name: 'Urbiztondo surf area' },
};
const sunset = {
  id: 5,
  amount_php: '0.00',
  basis: 'each',
  capacity: 1,
  price_status: 'sample',
  place: { category: 'beach', name: 'Urbiztondo Beach' },
};
const withheld = { ...room, amount_php: null, price_status: 'flagged' };

test('A ₱5,000 room stays ₱5,000 whether a solo traveler or two friends book it', () => {
  assert.equal(costFor(room, 1), 500000);
  assert.equal(costFor(room, 2), 500000);
  assert.equal(summarize([room], 2).perPerson, 250000);
  assert.equal(summarize([room], 1).perPerson, 500000);
});

test('Additional rooms are rounded up, then individual costs are added', () => {
  const result = summarize([room, lunch], 3);
  assert.equal(result.group, 1000000 + 3 * 12025);
  assert.equal(result.perPerson, 345359);
  assert.equal(pesos(result.perPerson), '₱3,453.59');
});

test('A quote is a private total for all travelers and can be zero', () => {
  assert.equal(costFor(room, 3, { 1: '8900.50' }), 890050);
  assert.equal(costFor(room, 3, { 1: '0' }), 0);
  assert.equal(costFor(lunch, 3, { 2: '' }), 36075);
});

test('Skipped stops and their quotes do not contribute', () => {
  assert.deepEqual(summarize([room, lunch], 2, [1], { 1: 1500 }), {
    group: 24050,
    perPerson: 12025,
    count: 1,
    quoted: 0,
    missing: 0,
  });
});

test('Flagged and withheld costs leave an incomplete budget until privately replaced', () => {
  assert.equal(costFor(withheld, 2), null);
  assert.equal(costFor({ ...withheld, price_status: 'pending' }, 2), null);
  assert.equal(summarize([withheld, lunch], 2).missing, 1);
  const replaced = summarize([withheld, lunch], 2, [], { 1: 6000 });
  assert.equal(replaced.missing, 0);
  assert.equal(replaced.perPerson, 312025);
});

test('Centavos are counted as integers and a split rounds up to avoid a shortfall', () => {
  const tiny = { ...room, amount_php: '0.07', capacity: 3 };
  assert.equal(costFor(tiny, 3), 7);
  assert.equal(summarize([tiny], 3).perPerson, 3);
});

test('Breakdown groups a ₱5,000 room split between two guests and sums exactly to group total', () => {
  const stops = [room, lunch, bus, surf, sunset];
  const { summary, categories } = breakdownByCategory(stops, 2);
  assert.deepEqual(
    categories.map((c) => c.key),
    ['stay', 'food', 'ride', 'surf', 'beach'],
  );
  const stay = categories.find((c) => c.key === 'stay');
  assert.equal(stay.group, 500000);
  assert.equal(stay.perPerson, 250000);
  assert.equal(stay.items[0].units, 1);

  const sumOfCategories = categories.reduce((acc, c) => acc + c.group, 0);
  assert.equal(sumOfCategories, summary.group);
});

test('Breakdown handles three guests in two rooms, skipped stops, private quotes, and withheld prices', () => {
  const coffee = {
    id: 6,
    amount_php: '250.00',
    basis: 'each',
    capacity: 1,
    price_status: 'reported',
    place: { category: 'food', name: 'El Union Coffee' },
  };
  // 3 guests => 2 rooms (₱10,000) unless quoted; skip coffee; quote bus at ₱1,800 group total
  const result3 = breakdownByCategory([room, lunch, coffee, bus], 3, [6], { 3: '1800' });
  const stay3 = result3.categories.find((c) => c.key === 'stay');
  const food3 = result3.categories.find((c) => c.key === 'food');
  const ride3 = result3.categories.find((c) => c.key === 'ride');
  assert.equal(stay3.group, 1000000);
  assert.equal(stay3.perPerson, 333334);
  assert.equal(stay3.items[0].units, 2);
  assert.equal(food3.count, 1); // coffee skipped
  assert.equal(food3.group, 36075);
  assert.equal(ride3.group, 180000);
  assert.equal(ride3.quoted, 1);
  assert.equal(
    result3.categories.reduce((acc, c) => acc + c.group, 0),
    result3.summary.group,
  );

  // Withheld room stays missing until privately quoted
  const incomplete = breakdownByCategory([withheld, lunch], 2);
  const stayMissing = incomplete.categories.find((c) => c.key === 'stay');
  assert.equal(stayMissing.missing, 1);
  assert.equal(stayMissing.group, 0);
  assert.equal(incomplete.summary.missing, 1);
  assert.equal(
    incomplete.categories.reduce((acc, c) => acc + c.group, 0),
    incomplete.summary.group,
  );
});

test('Invalid, negative, or non-numeric quotes are safely ignored instead of producing NaN', () => {
  assert.equal(toCentavos('-50'), null);
  assert.equal(toCentavos('abc'), null);
  assert.equal(toCentavos('12.345'), null);
  assert.equal(toCentavos(' 5000.5 '), 500050);
  assert.equal(costFor(lunch, 2, { 2: 'not-a-number' }), 24050);
  assert.equal(costFor(lunch, 2, { 2: '-100' }), 24050);
  assert.equal(summarize([lunch], 0).perPerson, 12025);
});

test('Expense plausibility hints flag common per-person vs shared-unit mistakes', () => {
  assert.ok(
    expenseWarnings({ category: 'stay', amount_php: '5000', basis: 'each', capacity: 1 }).length > 0,
  );
  assert.ok(
    expenseWarnings({ category: 'stay', amount_php: '5000', basis: 'shared', capacity: 1 }).length > 0,
  );
  assert.equal(
    expenseWarnings({ category: 'stay', amount_php: '5000', basis: 'shared', capacity: 2 }).length,
    0,
  );
});
