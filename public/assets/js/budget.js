// Use whole centavos internally. Each shared price buys one full unit.
// An override is a private total for the whole group, never a price per guest.

export const CATEGORY_ORDER = ['stay', 'food', 'ride', 'surf', 'beach'];

export function toCentavos(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return null;
  const raw = String(value).trim();
  if (!raw || !/^\d{1,7}(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, frac = ''] = raw.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

function safeTravelers(travelers) {
  const n = Math.trunc(Number(travelers));
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

export function unitsFor(stop, travelers) {
  const pax = safeTravelers(travelers);
  if (stop.basis !== 'shared') return pax;
  const capacity = Math.max(1, Math.trunc(Number(stop.capacity) || 1));
  return Math.ceil(pax / capacity);
}

export function hasValidQuote(stop, quotes = {}) {
  if (!quotes || typeof quotes !== 'object') return false;
  return toCentavos(quotes[stop.id]) !== null;
}

export function costFor(stop, travelers, quotes = {}) {
  const quoteCents = quotes && typeof quotes === 'object' ? toCentavos(quotes[stop.id]) : null;
  if (quoteCents !== null) return quoteCents;
  if (stop.price_status === 'flagged' || stop.amount_php == null) return null;
  const base = toCentavos(stop.amount_php);
  if (base === null) return null;
  return base * unitsFor(stop, travelers);
}

export function summarize(stops, travelers, excluded = [], quotes = {}) {
  const pax = safeTravelers(travelers);
  const result = { group: 0, perPerson: 0, missing: 0, count: 0, quoted: 0 };
  for (const stop of stops) {
    if (excluded.includes(stop.id)) continue;
    result.count++;
    const value = costFor(stop, pax, quotes);
    if (value === null) result.missing++;
    else result.group += value;
    if (hasValidQuote(stop, quotes)) result.quoted++;
  }
  result.perPerson = Math.ceil(result.group / pax);
  return result;
}

export function breakdownByCategory(stops, travelers, excluded = [], quotes = {}) {
  const pax = safeTravelers(travelers);
  const buckets = new Map();
  for (const stop of stops) {
    if (excluded.includes(stop.id)) continue;
    const key = stop.place?.category || stop.category || 'other';
    if (!buckets.has(key)) {
      buckets.set(key, {
        key,
        group: 0,
        perPerson: 0,
        count: 0,
        quoted: 0,
        missing: 0,
        items: [],
      });
    }
    const bucket = buckets.get(key);
    const quoted = hasValidQuote(stop, quotes);
    const cost = costFor(stop, pax, quotes);
    bucket.count++;
    if (cost === null) bucket.missing++;
    else bucket.group += cost;
    if (quoted) bucket.quoted++;
    bucket.items.push({
      stop,
      cost,
      quoted,
      missing: cost === null,
      units: unitsFor(stop, pax),
    });
  }

  const ordered = [];
  for (const key of CATEGORY_ORDER) {
    if (buckets.has(key)) {
      const b = buckets.get(key);
      b.perPerson = Math.ceil(b.group / pax);
      ordered.push(b);
      buckets.delete(key);
    }
  }
  for (const b of buckets.values()) {
    b.perPerson = Math.ceil(b.group / pax);
    ordered.push(b);
  }

  return {
    summary: summarize(stops, pax, excluded, quotes),
    categories: ordered,
  };
}

export function expenseWarnings({ category, amount_php, basis, capacity }) {
  const warnings = [];
  const cents = toCentavos(amount_php);
  if (cents === null) return warnings;
  if (basis === 'shared' && Number(capacity) < 2) {
    warnings.push('Shared units should cover at least 2 guests (or switch to One person).');
  }
  if (category === 'stay' && basis === 'each' && cents >= 200000) {
    warnings.push('Sharing a room? Use “Shared unit” and enter the full room total.');
  }
  if (category === 'ride' && basis === 'shared' && cents > 0 && cents < 20000) {
    warnings.push('Check if this is the full vehicle total rather than one passenger’s share.');
  }
  if (category === 'food' && basis === 'each' && cents >= 500000) {
    warnings.push('High per-person food figure — confirm whether this was a group bill.');
  }
  return warnings;
}

export const pesos = (cents) =>
  cents === null
    ? 'Price pending'
    : '₱' +
      (cents / 100).toLocaleString('en-PH', {
        minimumFractionDigits: cents % 100 ? 2 : 0,
        maximumFractionDigits: 2,
      });
