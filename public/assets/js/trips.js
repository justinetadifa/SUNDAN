import {
  db,
  $,
  topbar,
  esc,
  cover,
  face,
  days,
  mark,
  empty,
  dateLabel,
  categories,
  statusLabel,
  card,
} from './ui.js';
import {
  summarize,
  breakdownByCategory,
  costFor,
  unitsFor,
  hasValidQuote,
  expenseWarnings,
  toCentavos,
  pesos,
} from './budget.js';
import { icon as i } from './icons.js';

function todayISO() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function discover(key = '', max = '') {
  return `${topbar('Discover trips')}<div class="content">
   <div class="search">${i('Search')}<input aria-label="Search" type="search" id="query" autocomplete="off" placeholder="Trip, place or creator">
    <button aria-label="Filters" data-filter class="square">${i('SlidersHorizontal', 18)}</button></div>
   <div class="chips" aria-label="Category">${[['', ['All']], ...Object.entries(categories)].map(([k, v]) => `<button data-category="${k}" aria-pressed="${key === k}">${v[0]}</button>`).join('')}</div>
   <div class="section-title discover-bar">
     <h3 id="match-count"></h3>
     <div class="row discover-actions">
       <select id="sort-trips" aria-label="Sort trips" class="sort-pill">
         <option value="featured">Featured</option>
         <option value="budget_asc">Lowest cost</option>
         <option value="days_asc">Shortest</option>
         <option value="recent">Newest</option>
       </select>
       <button class="text-link" data-filter id="cost-limit" data-max="${esc(max)}">${max ? 'Up to ' + pesos(100 * max) : 'Any budget'} ${i('ChevronDown', 16)}</button>
     </div>
   </div>
   <div id="active-filters" class="active-filters" hidden></div>
   <div id="matches" class="cards"></div></div>`;
}

export function filterResults() {
  const q = ($('#query')?.value || '').trim().toLowerCase();
  const category = $('[data-category][aria-pressed=true]')?.dataset.category || '';
  const max = $('#cost-limit')?.dataset.max || '';
  const sort = $('#sort-trips')?.value || 'featured';

  let matches = db.trips.filter(
    (t) =>
      (!q || (t.searchText || '').includes(q)) &&
      (!category || t.stops.some((s) => s.place?.category === category)) &&
      (!max || (!t.summary.missing && t.summary.perPerson <= 100 * Number(max))),
  );

  if (sort === 'budget_asc') {
    matches = [...matches].sort((a, b) => {
      if (a.summary.missing !== b.summary.missing) return a.summary.missing ? 1 : -1;
      return a.summary.perPerson - b.summary.perPerson;
    });
  } else if (sort === 'days_asc') {
    matches = [...matches].sort((a, b) => a.days - b.days || a.stops.length - b.stops.length);
  } else if (sort === 'recent') {
    matches = [...matches].sort((a, b) => String(b.started_on).localeCompare(String(a.started_on)));
  }

  const filterBar = $('#active-filters');
  if (filterBar) {
    const pills = [];
    if (q) pills.push(`<span class="filter-pill">“${esc(q)}”</span>`);
    if (category && categories[category]) pills.push(`<span class="filter-pill">${categories[category][0]}</span>`);
    if (max) pills.push(`<span class="filter-pill">≤ ${pesos(100 * Number(max))}</span>`);
    filterBar.hidden = pills.length === 0;
    filterBar.innerHTML = pills.length
      ? `${pills.join('')}<a href="#discover" class="text-link clear-filters">Clear all</a>`
      : '';
  }

  $('#match-count').textContent = matches.length + (matches.length === 1 ? ' trip' : ' trips');
  $('#matches').innerHTML =
    matches.map(card).join('') ||
    empty(
      'No matching trips',
      'Try a different keyword or a higher budget.',
      'Reset search',
      '#discover',
    );
}

export function collection(tab = 'plans') {
  const picks =
    tab === 'saved'
      ? db.trips.filter((t) => db.bookmarks.includes(t.id))
      : db.trips.filter((t) => t.author_id === db.user?.id);
  return `${topbar('My trips')}<div class="content">
    <div class="tabs">${[
      ['plans', 'Plans'],
      ['saved', 'Saved'],
      ['posts', 'My posts'],
    ]
      .map(([k, label]) => `<a class="${tab === k ? 'on' : ''}" href="#trips/${k}">${label}</a>`)
      .join('')}</div>
    ${
      !db.user
        ? empty(
            'Take your plans with you',
            'Sign in to see bookmarks, copied trips and posts.',
            'Go to profile',
            '#profile',
          )
        : tab === 'plans'
          ? db.plans
              .map((p) => {
                const t = db.trips.find((v) => v.id === p.trip_id);
                if (!t) return '';
                const total = summarize(t.stops, p.travelers, p.excluded_ids, p.group_quotes);
                return `<a class="plan-row panel" href="#plan/${t.id}"><img src="${cover(t.cover)}" alt="" loading="lazy" decoding="async"><div>
          <small>${p.starts_on ? dateLabel(p.starts_on) : 'Flexible dates'} · ${p.travelers} pax</small><h3>${esc(t.title)}</h3>
          <span>${total.missing ? 'Budget incomplete' : pesos(total.perPerson) + ' est. per person'}</span></div>${i('ChevronRight')}</a>`;
              })
              .join('') ||
            empty(
              'No plans yet',
              'Select “Copy this trip” on an itinerary, adjust the budget and save it.',
            )
          : picks.length
            ? `<div class="cards">${picks.map(card).join('')}</div>`
            : tab === 'posts'
              ? empty(
                  'Share your first trip',
                  'Tell other travelers how your time in San Juan went.',
                  'Share a trip',
                  '#create',
                )
              : empty('No bookmarks yet', 'Tap the bookmark icon on a trip to save it.')
    }</div>`;
}

function renderBreakdownBar(cats, totalGroup) {
  if (!totalGroup || !cats.length) return '';
  return `<div class="breakdown-bar" role="img" aria-label="Expense share by category">${cats
    .filter((c) => c.group > 0)
    .map((c) => {
      const pct = Math.max(4, Math.round((c.group / totalGroup) * 100));
      return `<span class="seg ${esc(c.key)}" style="flex:${c.group}" title="${esc(categories[c.key]?.[0] || c.key)} · ${pct}%"></span>`;
    })
    .join('')}</div>`;
}

export function detail(t, backHash = '#home') {
  const plan = db.plans.find((p) => p.trip_id === t.id);
  const bd = t.breakdown || breakdownByCategory(t.stops, t.travelers).categories;
  let last = 0;
  return `<div class="detail">
    <div class="detail-hero"><img src="${cover(t.cover)}" alt="" decoding="async">
      <div class="detail-controls"><a href="${esc(backHash)}" class="circle" aria-label="Back">${i('ArrowLeft')}</a>
       <button data-share class="circle" aria-label="Copy link">${i('Share2', 19)}</button>${mark(t.id)}</div>
      <div class="detail-copy"><span class="row">${i('MapPin', 16)} San Juan, La Union · ${days(t)}</span>
       <h1>${esc(t.title)}</h1><div class="author">${face(t.handle)} ${esc(t.handle)} · ${dateLabel(t.started_on)}</div></div>
    </div>
    <div class="detail-body">
    <div class="summary">
      <div><small>${t.is_demo ? 'Demo estimate' : 'Past cost'} · ${t.travelers} pax</small>
      <h2>${t.summary.missing ? 'Budget incomplete' : pesos(t.summary.perPerson) + ' <small>/ person</small>'}</h2>
      <small>${t.summary.missing ? `${pesos(t.summary.group)} known subtotal · ${t.summary.missing} withheld` : `${pesos(t.summary.group)} group total`}</small></div>
      <a href="#map/${t.id}" class="btn soft">${i('Box', 18)} 3D replay</a>
    </div>
    ${
      bd.length
        ? `<div class="detail-mix">${renderBreakdownBar(bd, t.summary.group)}
           <div class="mix-pills">${bd
             .map(
               (c) =>
                 `<span class="mix-pill ${esc(c.key)}">${i(categories[c.key]?.[1] || 'CircleDot', 13)} ${categories[c.key]?.[0] || c.key} <b>${c.missing && !c.group ? 'Pending' : pesos(c.perPerson)}</b></span>`,
             )
             .join('')}</div></div>`
        : ''
    }
    <p>${esc(t.story)}</p>
    <aside class="notice">${i('Info', 17)}<span>${t.is_demo ? 'Sample prices only. No rates or reservations are confirmed.' : 'Past expenses only. Confirm the total with each provider for your dates.'}</span></aside>
    <div class="section-title"><h2>Itinerary</h2><span>${t.stops.length} stops</span></div>
    ${t.stops
      .map((s) => {
        const heading = s.day_no !== last ? `<div class="day">Day ${s.day_no}</div>` : '';
        last = s.day_no;
        const isAuthor = db.user?.id === t.author_id && !t.is_demo;
        const catKey = s.place?.category || 'other';
        const reviewNote =
          s.last_review_note && ['flagged', 'reviewed'].includes(s.price_status)
            ? `<div class="review-note ${s.price_status === 'flagged' ? 'is-flag' : ''}">${i(s.price_status === 'flagged' ? 'CircleAlert' : 'ShieldCheck', 14)}<span>${s.price_status === 'flagged' ? 'Reviewer note: ' : 'Verified: '}${esc(s.last_review_note)}</span></div>`
            : '';
        return `${heading}<article class="stop">
        <a class="dot ${esc(catKey)}" href="#map/${t.id}/${s.id}" aria-label="Map stop ${s.position}">${s.position}</a>
        <div class="stop-inner"><div class="between"><h3>${esc(s.title)}</h3><strong>${s.amount_php === null ? 'Pending' : pesos(toCentavos(s.amount_php))}</strong></div>
        <div class="between sub"><span>${esc(s.place?.name || '')}</span><span>${s.basis === 'each' ? 'each' : 'per unit · up to ' + s.capacity}</span></div>
        ${s.note ? `<p>${esc(s.note)}</p>` : ''}
        ${reviewNote}
        <div class="between stop-meta"><div class="row stop-tags"><span class="tag ${s.price_status}">${statusLabel[s.price_status]}</span>${s.revision_count > 0 ? `<span class="tag revised">Updated ${s.revision_count}×</span>` : ''}</div>
        <div class="row stop-actions">${isAuthor ? `<button data-correct="${s.id}" class="text-link">Correct</button>` : ''}${isAuthor && ['reported', 'flagged'].includes(s.price_status) ? `<button data-proof="${s.id}" class="text-link">Attach receipt</button>` : ''}</div></div></div></article>`;
      })
      .join('')}
    <div class="buttons stick"><a href="#plan/${t.id}" class="btn primary">${i(plan ? 'Pencil' : 'Copy', 18)} ${plan ? 'Edit my plan' : 'Copy this trip'} ${i('ArrowRight', 18)}</a></div>
    </div></div>`;
}

export function planner(t, preview = null) {
  const saved = db.plans.find((p) => p.trip_id === t.id);
  const p = preview ||
    saved || {
      travelers: t.travelers,
      budget_php: Math.max(500, Math.ceil(t.summary.perPerson / 50000) * 500),
      excluded_ids: [],
      group_quotes: {},
    };
  return `${topbar('My itinerary', '#trip/' + t.id)}
  <form id="plan" data-trip="${t.id}" class="content narrow">
  <h1>${esc(t.title)}</h1>
  <div class="panel fields">
    <label class="wide">Start date (optional)<input type="date" name="starts_on" value="${p.starts_on || ''}"></label>
    <div class="field-group">
      <label for="plan-travelers">Travelers</label>
      <div class="stepper">
        <button type="button" class="square" data-step-pax="-1" aria-label="Decrease travelers">${i('Minus', 17)}</button>
        <input id="plan-travelers" type="number" name="travelers" min="1" max="20" required value="${p.travelers}">
        <button type="button" class="square" data-step-pax="1" aria-label="Increase travelers">${i('Plus', 17)}</button>
      </div>
    </div>
    <label>₱ target / person<input type="number" name="budget_php" min="0" max="9999999" step=".01" required value="${p.budget_php}"></label>
  </div>
  <section class="panel budget" id="estimate" aria-live="polite"></section>
  <section class="panel breakdown" id="breakdown" aria-label="Expense breakdown by category"></section>
  <div><h2>Make it yours</h2><p>Untick stops to skip them. A private quote replaces that stop’s estimate with the full cost for your group. Recheck quotes if dates or travelers change.</p></div>
  <div class="panel stop-list">
  ${t.stops
    .map((s) => {
      const catKey = s.place?.category || 'other';
      const hasQuote = p.group_quotes[s.id] !== undefined && p.group_quotes[s.id] !== '';
      return `<div class="adjust" data-stop="${s.id}">
    <label class="row"><input type="checkbox" ${p.excluded_ids.includes(s.id) ? '' : 'checked'}><span>${esc(s.title)}<small>Day ${s.day_no} · <span class="cat-dot ${esc(catKey)}">${categories[catKey]?.[0] || catKey}</span> · <span data-basis>${s.amount_php === null ? 'Awaiting quote' : pesos(toCentavos(s.amount_php)) + (s.basis === 'each' ? ' each' : ' per unit, max ' + s.capacity)}</span></small></span><strong data-line></strong></label>
    <details ${hasQuote ? 'open' : ''}><summary>Private group quote <span class="quote-badge" data-qbadge ${hasQuote ? '' : 'hidden'}>Custom</span></summary>
    <div class="quote-input-row"><input type="number" step="0.01" min="0" max="9999999" value="${esc(p.group_quotes[s.id] ?? '')}" placeholder="₱ for your entire group" aria-label="Total quote for stop ${s.position}"><button type="button" class="square clear-quote" data-clear-quote aria-label="Clear private quote">${i('X', 16)}</button></div></details>
  </div>`;
    })
    .join('')}</div>
  <div class="buttons stick"><a class="btn soft" id="preview-plan" href="#map/${t.id}">${i('Map', 17)} Map</a><button class="btn primary" type="submit">${saved ? 'Update plan' : 'Save plan'}</button></div>
  ${saved ? `<button class="plain warn" type="button" data-delete="${t.id}">Remove this plan</button>` : ''}</form>`;
}

export function readPlan(t, form = $('#plan')) {
  const data = Object.fromEntries(new FormData(form));
  const p = {
    ...data,
    trip_id: t.id,
    travelers: Number(data.travelers),
    excluded_ids: [],
    group_quotes: {},
  };
  for (const row of form.querySelectorAll('[data-stop]')) {
    const id = +row.dataset.stop;
    if (!$('input[type=checkbox]', row).checked) p.excluded_ids.push(id);
    const quote = $('input[type=number]', row).value.trim();
    if (quote !== '') p.group_quotes[id] = quote;
  }
  return p;
}

export function updatePlan(t) {
  const p = readPlan(t);
  const count = Math.max(1, Math.min(20, Math.trunc(p.travelers) || 1));

  // Preserve which category accordions the traveler currently has expanded.
  const openCats = new Set(
    [...document.querySelectorAll('#breakdown details[open]')].map((el) => el.dataset.cat),
  );

  for (const row of document.querySelectorAll('[data-stop]')) {
    const s = t.stops.find((v) => v.id === +row.dataset.stop);
    const skip = p.excluded_ids.includes(s.id);
    const quoted = hasValidQuote(s, p.group_quotes);
    row.classList.toggle('omitted', skip);
    row.classList.toggle('has-quote', quoted && !skip);
    $('[data-line]', row).textContent = skip ? 'Skipped' : pesos(costFor(s, count, p.group_quotes));
    const qBadge = $('[data-qbadge]', row);
    if (qBadge) qBadge.hidden = !quoted;
    const basisEl = $('[data-basis]', row);
    if (basisEl) {
      if (quoted) {
        basisEl.textContent = 'Private group total';
      } else if (s.amount_php === null) {
        basisEl.textContent = 'Price withheld — add a quote';
      } else if (s.basis === 'shared') {
        const units = unitsFor(s, count);
        basisEl.textContent = `${units} ${units === 1 ? 'unit' : 'units'} × ${pesos(toCentavos(s.amount_php))} (max ${s.capacity}/unit)`;
      } else {
        basisEl.textContent = `${pesos(toCentavos(s.amount_php))} × ${count} pax`;
      }
    }
  }

  const { summary: a, categories: cats } = breakdownByCategory(
    t.stops,
    count,
    p.excluded_ids,
    p.group_quotes,
  );
  const targetCents = toCentavos(p.budget_php) ?? 0;
  const rem = targetCents - a.perPerson;
  const pct = targetCents > 0 ? Math.min(100, Math.round((a.perPerson / targetCents) * 100)) : 0;
  const over = targetCents > 0 && a.perPerson > targetCents;

  $('#estimate').innerHTML =
    `<div class="between"><span>${a.missing ? 'Known subtotal' : 'Estimated group total'} · ${count} ${count === 1 ? 'traveler' : 'travelers'}</span><strong>${pesos(a.group)}</strong></div>
   <div class="between"><h2>${a.missing ? 'Incomplete' : pesos(a.perPerson)}</h2><span class="${a.missing ? 'pill-incomplete' : ''}">${a.missing ? a.missing + ' missing' : 'per person'}</span></div>
   ${
     a.count && !a.missing && targetCents > 0
       ? `<div class="budget-meter" aria-hidden="true"><span class="${over ? 'over' : ''}" style="width:${pct}%"></span></div>`
       : ''
   }
   <div class="balance">${!a.count ? 'Choose at least one stop' : a.missing ? 'Add private quotes for withheld expenses to complete the total.' : pesos(Math.abs(rem)) + (rem < 0 ? ' over target' : ' left per person')}</div>
   <small>${a.quoted} private ${a.quoted === 1 ? 'quote' : 'quotes'} · ${a.missing} missing ${a.missing === 1 ? 'price' : 'prices'} · ${a.count} active ${a.count === 1 ? 'stop' : 'stops'} · Planning only</small>`;

  const breakdownHost = $('#breakdown');
  if (breakdownHost) {
    if (!cats.length) {
      breakdownHost.innerHTML = `<div class="between"><h3>Expense breakdown</h3><span class="sub">No active stops</span></div>
        <p>Select at least one stop below to see costs grouped by category.</p>`;
    } else {
      breakdownHost.innerHTML = `
        <div class="between">
          <div><h3>Expense breakdown</h3><small>${a.missing ? 'Incomplete budget · shows known subtotals' : 'Grouped by stays, food, rides, surf & beach'}</small></div>
          <span class="tag ${a.missing ? 'flagged' : 'reviewed'}">${a.missing ? a.missing + ' missing' : pesos(a.group)}</span>
        </div>
        ${renderBreakdownBar(cats, a.group)}
        <div class="cat-list">
          ${cats
            .map((cat) => {
              const meta = categories[cat.key] || [cat.key, 'CircleDot'];
              const isOpen = openCats.has(cat.key);
              const metaTags = [
                `${cat.count} ${cat.count === 1 ? 'stop' : 'stops'}`,
                cat.quoted ? `${cat.quoted} ${cat.quoted === 1 ? 'quote' : 'quotes'}` : '',
                cat.missing ? `${cat.missing} missing` : '',
              ]
                .filter(Boolean)
                .join(' · ');
              return `<details class="cat-group" data-cat="${esc(cat.key)}" ${isOpen ? 'open' : ''}>
                <summary class="cat-head">
                  <span class="cat-ico ${esc(cat.key)}">${i(meta[1], 18)}</span>
                  <div class="cat-title">
                    <strong>${esc(meta[0])}</strong>
                    <small>${esc(metaTags)}</small>
                  </div>
                  <div class="cat-totals">
                    <strong>${cat.missing && cat.group === 0 ? 'Pending' : pesos(cat.group)}</strong>
                    <small>${cat.missing ? (cat.group > 0 ? pesos(cat.perPerson) + '+ / pax' : 'Incomplete') : pesos(cat.perPerson) + ' / pax'}</small>
                  </div>
                  <span class="cat-chev">${i('ChevronDown', 17)}</span>
                </summary>
                <div class="cat-items">
                  ${cat.items
                    .map(({ stop, cost, quoted, missing, units }) => {
                      const desc = quoted
                        ? 'Private group quote'
                        : missing
                          ? 'Price withheld'
                          : stop.basis === 'shared'
                            ? `${units} ${units === 1 ? 'unit' : 'units'} × ${pesos(toCentavos(stop.amount_php))}`
                            : `${count} × ${pesos(toCentavos(stop.amount_php))}`;
                      return `<div class="cat-item">
                        <div><span>${esc(stop.title)}</span><small>Day ${stop.day_no} · ${esc(stop.place?.name || '')} · ${esc(desc)}</small></div>
                        <strong class="${missing ? 'warn' : ''}">${missing ? 'Pending' : pesos(cost)}</strong>
                      </div>`;
                    })
                    .join('')}
                </div>
              </details>`;
            })
            .join('')}
        </div>`;
    }
  }
  return p;
}

export function createForm() {
  return `${topbar('Share your trip')}<form class="content narrow" id="publish">
    <div><h1>Where did you go?</h1><p>Share a completed trip in San Juan. Your handle, itinerary and expense details will be public in this pilot.</p></div>
    <div class="panel fields">
     <label class="wide">Trip title<input name="title" required maxlength="72" placeholder="My first weekend in Elyu"></label>
     <label>First day<input type="date" name="started_on" min="2000-01-01" max="${todayISO()}" required></label>
     <label>Group size<input type="number" min="1" max="20" required name="travelers" value="2"></label>
     <label class="wide">Your story<textarea rows="3" maxlength="700" required name="story" placeholder="How did you get there? What costs are missing?"></textarea></label>
     <div class="wide">Cover photo<div class="covers">${['sky', 'amber', 'surf', 'dusk', 'tide'].map((k, j) => `<label><input aria-label="${k} cover" name="cover" type="radio" value="${k}" ${j ? '' : 'checked'}><img alt="" src="${cover(k)}" loading="lazy" decoding="async"></label>`).join('')}</div></div>
    </div>
    <div><h2>Stops and expenses</h2><p>Pick the nearest pilot pin. Record the final price including required fees. For a shared room or vehicle, enter one full unit’s cost, even if you split it. Leave out refundable deposits.</p></div>
    <section class="panel budget publish-preview" id="publish-preview" aria-live="polite"></section>
    <div id="new-stops">${stopForm(1, 1)}</div>
    <button class="btn soft" type="button" data-add>${i('Plus', 17)} Add stop</button>
    <label class="declare"><input type="checkbox" required name="declared"><span>I reported my actual expenses, including shared costs, discounts and sponsorships. I understand that other travelers may rely on these figures.</span></label>
    <p>Attach a redacted test receipt for each expense after publishing. New posts are marked as traveler reported.</p>
    <button class="btn primary" type="submit">Publish trip ${i('ArrowRight', 18)}</button></form>`;
}

export function stopForm(num, day) {
  return `<section class="panel fields new-stop">
    <div class="wide between">
      <h3>Stop ${num}</h3>
      <div class="row stop-order-btns">
        <button type="button" class="plain" data-move-up aria-label="Move stop up">${i('ArrowUp', 16)}</button>
        <button type="button" class="plain" data-move-down aria-label="Move stop down">${i('ArrowDown', 16)}</button>
        <button type="button" class="plain" data-discard aria-label="Remove stop">${i('Trash2', 17)}</button>
      </div>
    </div>
    <label class="wide">Nearest place<select name="place_id" required><option value="">Pick a map pin</option>${db.places.map((p) => `<option value="${p.id}" data-cat="${esc(p.category)}">${esc(p.name)} (${categories[p.category]?.[0] || p.category})</option>`).join('')}</select></label>
    <label class="wide">Activity or expense<input name="title" maxlength="72" required placeholder="e.g. Room for one night"></label>
    <label>Day<input name="day_no" type="number" min="1" max="14" required value="${day}"></label>
    <label>Amount (₱)<input name="amount_php" type="number" step=".01" min="0" max="9999999" required placeholder="0.00"></label>
    <label>Price for<select name="basis"><option value="each">One person</option><option value="shared">Shared unit</option></select></label>
    <label>Capacity / unit<input type="number" name="capacity" value="1" min="1" max="20" disabled required></label>
    <div class="wide stop-warnings" hidden></div>
    <label class="wide">Notes<textarea name="note" maxlength="280" placeholder="Mention promos and inclusions"></textarea></label>
   </section>`;
}

export function updatePublishPreview(form = $('#publish')) {
  const preview = $('#publish-preview');
  if (!form || !preview) return;
  const pax = Math.max(1, Math.min(20, Math.trunc(Number($('[name=travelers]', form)?.value)) || 1));
  const startedOn = $('[name=started_on]', form)?.value || '';
  const placeLookup = new Map(db.places.map((p) => [p.id, p]));
  const stops = [];
  let maxDay = 1;
  let dayIssue = '';
  let lastDay = 0;

  form.querySelectorAll('.new-stop').forEach((node, idx) => {
    const placeId = Number($('[name=place_id]', node)?.value);
    const place = placeLookup.get(placeId);
    const dayNo = Math.trunc(Number($('[name=day_no]', node)?.value)) || 1;
    const amountRaw = $('[name=amount_php]', node)?.value ?? '';
    const basis = $('[name=basis]', node)?.value || 'each';
    const capacity = Number($('[name=capacity]', node)?.value) || 1;

    if (dayNo < lastDay || dayNo > lastDay + 1) {
      if (!dayIssue) dayIssue = `Stop ${idx + 1} skips or breaks day order (start at Day 1).`;
    }
    lastDay = dayNo;
    if (dayNo > maxDay) maxDay = dayNo;

    const hints = expenseWarnings({
      category: place?.category,
      amount_php: amountRaw,
      basis,
      capacity,
    });
    const warnBox = $('.stop-warnings', node);
    if (warnBox) {
      warnBox.hidden = hints.length === 0;
      warnBox.innerHTML = hints.map((h) => `<p>${i('CircleAlert', 14)} ${esc(h)}</p>`).join('');
    }

    if (toCentavos(amountRaw) !== null) {
      stops.push({
        id: idx + 1,
        amount_php: amountRaw,
        basis,
        capacity: basis === 'shared' ? Math.max(2, capacity) : 1,
        price_status: 'reported',
        place,
      });
    }
  });

  let dateWarning = '';
  if (startedOn) {
    const end = new Date(startedOn + 'T12:00:00');
    end.setDate(end.getDate() + (maxDay - 1));
    const endISO = end.toISOString().slice(0, 10);
    if (endISO > todayISO()) {
      dateWarning = 'Trip end date is still in the future — publish after the trip finishes.';
    }
  }

  const s = summarize(stops, pax);
  preview.innerHTML = `
    <div class="between"><span>Live trip preview · ${pax} ${pax === 1 ? 'traveler' : 'travelers'}</span><strong>${pesos(s.group)} total</strong></div>
    <div class="between"><h2>${pesos(s.perPerson)} <small>/ person</small></h2><span>${maxDay} ${maxDay === 1 ? 'day' : 'days'} · ${form.querySelectorAll('.new-stop').length} stops</span></div>
    ${dayIssue || dateWarning ? `<div class="balance">${esc(dayIssue || dateWarning)}</div>` : '<small>Double-check that shared rooms and vans use the full unit price.</small>'}`;
}

export function review() {
  const items = db.trips
    .filter((t) => t.author_id !== db.user?.id)
    .flatMap((t) => t.stops.filter((s) => s.price_status === 'pending').map((s) => ({ s, t })));
  return `${topbar('Review expenses', '#profile')}<div class="content narrow">
    <p>Review only the original charge, place and terms. A match does not confirm future rates. Both decisions remove the test image and keep a decision snapshot.</p>
    ${
      items
        .map(
          ({ s, t }) => `<article class="panel review" data-review-card="${s.id}">
      <small>${esc(t.handle)} · ${dateLabel(t.started_on)} · Day ${s.day_no}</small><h3>${esc(s.place.name)} · ${esc(s.title)}</h3>
      ${s.note ? `<p>${esc(s.note)}</p>` : ''}
      ${s.submitter_note ? `<div class="review-note">${i('Info', 14)}<span>Traveler note: ${esc(s.submitter_note)}</span></div>` : ''}
      <strong>${pesos(toCentavos(s.review_amount))} · ${s.basis === 'each' ? 'per person' : 'unit for ' + s.capacity}</strong>
      ${s.evidence_expires_at ? `<small>Receipt expires ${esc(s.evidence_expires_at.slice(0, 10))} UTC</small>` : ''}
      <img src="api.php?action=image&amp;stop_id=${s.id}" alt="Private test receipt">
      <label>Reviewer note <small>(required when flagging)</small><input type="text" maxlength="280" name="review_note" placeholder="e.g. Amount matched bill, or bill showed ₱4,200"></label>
      <div class="buttons"><button class="btn soft" data-decision="flagged" data-id="${s.id}">Flag price</button>
      <button class="btn primary" data-decision="reviewed" data-id="${s.id}">Matches bill</button></div></article>`,
        )
        .join('') || empty('All caught up', 'No other travelers have pending expenses.')
    }
  </div>`;
}
