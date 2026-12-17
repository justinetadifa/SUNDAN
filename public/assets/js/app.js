import {
  $,
  db,
  esc,
  populate,
  findTrip,
  nav,
  home,
  welcome,
  profile,
  about,
  menuList,
  categories,
  empty,
} from './ui.js';
import { icon as i } from './icons.js';
import {
  detail,
  planner,
  updatePlan,
  collection,
  discover,
  filterResults,
  createForm,
  stopForm,
  updatePublishPreview,
  review,
} from './trips.js';
import { openMap, mapScreen } from './map.js';

const page = $('#page'),
  sheet = $('#sheet');
let leaveMap,
  toastTimer,
  searchTimer,
  resume = null,
  draft = null,
  previousHash = '',
  lastListHash = '#home';
const route = () => location.hash.slice(1).split('/');

function findStop(id) {
  const sid = Number(id);
  for (const trip of db.trips || []) {
    const stop = trip.stops.find((s) => s.id === sid);
    if (stop) return { trip, stop };
  }
  return null;
}

function flash(text) {
  clearTimeout(toastTimer);
  $('#toast').textContent = text;
  $('#toast').classList.add('show');
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3400);
}

function failure(error) {
  const outlet = $('.error', sheet.open ? sheet : page);
  if (outlet) {
    outlet.textContent = error.message;
    outlet.scrollIntoView({ block: 'nearest' });
  } else flash(error.message);
}

async function request(action, body) {
  const files = body instanceof FormData;
  const response = await fetch(
    'api.php?action=' + action,
    body === undefined
      ? { cache: 'no-store' }
      : {
          method: 'POST',
          headers: {
            'X-CSRF-Token': db.token,
            ...(files ? {} : { 'Content-Type': 'application/json' }),
          },
          body: files ? body : JSON.stringify(body),
        },
  );
  const data = await response.json().catch(() => {
    throw Error('Start Apache and MySQL, then open the public folder through localhost.');
  });
  if (!response.ok) throw Error(data.error || 'Request failed. Try again.');
  return data;
}

async function refresh() {
  populate(await request('state'));
}

function go(hash) {
  if (location.hash === '#' + hash) render();
  else location.hash = hash;
}

function showSheet(title, body) {
  sheet.innerHTML = `<header class="between"><h2 id="sheet-title">${esc(title)}</h2><button type="button" class="square" data-close aria-label="Close dialog">${i('X', 19)}</button></header>${body}<p class="error" role="alert"></p>`;
  if (!sheet.open) sheet.showModal();
}

function signIn(register = false) {
  showSheet(
    register ? 'Join SUNDAN' : 'Welcome back',
    `<form id="auth" class="stacked" data-mode="${register ? 'signup' : 'login'}">
    <p>${register ? 'Create a local account for this installation. Use a test password.' : 'Sign in to save plans and share trips.'}</p>
    <label>Username<input name="handle" minlength="3" maxlength="24" autocomplete="username" placeholder="Letters, numbers or underscores" pattern="[A-Za-z0-9_]+" required></label>
    <label>Password<input type="password" name="password" autocomplete="${register ? 'new' : 'current'}-password" minlength="8" maxlength="72" placeholder="At least 8 characters" required></label>
    <button class="btn primary">${register ? 'Create account' : 'Sign in'}</button>
    <button type="button" class="text-link" data-switch="${register ? 'login' : 'signup'}">${register ? 'Already a member? Sign in' : 'New to SUNDAN? Create account'}</button></form>`,
  );
}

async function needAccount(callback) {
  if (db.user) return callback();
  resume = callback;
  signIn();
}

function filters() {
  const category = $('[data-category][aria-pressed=true]')?.dataset.category || '';
  showSheet(
    'Trip filters',
    `<form class="stacked" id="filter-form">
     <label>Includes<select name="category"><option value="">Any activity</option>${Object.entries(
       categories,
     )
       .map(
         ([key, v]) => `<option value="${key}" ${category === key ? 'selected' : ''}>${v[0]}</option>`,
       )
       .join('')}</select></label>
     <label>Maximum per person (₱)<input type="number" name="price" step="1" min="0" max="9999999" placeholder="Any amount" value="${esc($('#cost-limit')?.dataset.max || '')}"></label>
     <p>Uses the original group size and historical or example prices.</p>
     <button class="btn primary">Show trips</button></form>`,
  );
}

function renumberStops() {
  document
    .querySelectorAll('.new-stop')
    .forEach((el, n) => ($('h3', el).textContent = 'Stop ' + (n + 1)));
}

function render() {
  leaveMap?.();
  leaveMap = null;
  if (sheet.open) sheet.close();
  const cameFrom = previousHash;
  if (/^#(home|discover|trips)/.test(cameFrom)) {
    lastListHash = cameFrom;
  }
  previousHash = location.hash;
  const [path = 'home', raw, option] = route();
  const current = path || 'home';
  const t = findTrip(raw);
  const owner = db.user?.role === 'reviewer';
  document.body.dataset.page = current;
  $('#nav').innerHTML = nav(current, raw);
  $('#nav').hidden = current === 'welcome';
  switch (current) {
    case 'welcome':
      page.innerHTML = welcome();
      break;
    case 'home':
      page.innerHTML = home();
      break;
    case 'profile':
      page.innerHTML = profile();
      break;
    case 'about':
      page.innerHTML = about();
      break;
    case 'discover': {
      page.innerHTML = discover(
        Object.hasOwn(categories, raw) ? raw : '',
        /^\d{1,7}$/.test(option) ? option : '',
      );
      $('#query').oninput = () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(filterResults, 80);
      };
      $('#sort-trips').onchange = filterResults;
      $('#query').value = history.state?.query || '';
      filterResults();
      break;
    }
    case 'trips':
      page.innerHTML = collection(['saved', 'posts'].includes(raw) ? raw : 'plans');
      break;
    case 'create':
      page.innerHTML = db.user
        ? createForm()
        : `<div class="content">${empty('Share your journey', 'Create a traveler profile to publish an itinerary.', 'Go home', '#home')}<button class="btn primary" data-login>Sign in or join</button></div>`;
      if (!db.user) {
        resume = render;
        signIn(true);
      } else {
        const form = $('#publish');
        form.oninput = () => updatePublishPreview(form);
        form.onchange = () => updatePublishPreview(form);
        updatePublishPreview(form);
      }
      break;
    case 'trip':
      if (t) page.innerHTML = detail(t, lastListHash || '#home');
      break;
    case 'plan':
      if (t) {
        const fromPreview = cameFrom === '#map/' + t.id + '/mine' && draft?.trip_id === t.id;
        page.innerHTML = planner(t, fromPreview ? draft : null);
        $('#plan').oninput = () => {
          draft = updatePlan(t);
        };
        draft = updatePlan(t);
      }
      break;
    case 'map':
      if (t) {
        const p =
          option === 'mine'
            ? draft?.trip_id === t.id
              ? draft
              : db.plans.find((plan) => plan.trip_id === t.id)
            : null;
        page.innerHTML = mapScreen(t, p);
        leaveMap = openMap(t, p ? null : option, p);
      }
      break;
    case 'review':
      page.innerHTML = owner ? review() : profile();
      break;
    default:
      page.innerHTML = home();
  }
  if (!t && ['trip', 'plan', 'map'].includes(current))
    page.innerHTML = empty('Route unavailable', 'Choose another trip to continue.');

  if (current !== 'map') {
    page.classList.remove('view-in');
    void page.offsetWidth;
    page.classList.add('view-in');
  } else {
    page.classList.remove('view-in');
  }
  window.scrollTo(0, 0);
  page.scrollTop = 0;
  $('#nav')?.classList.toggle('scrolled', false);
}

function proof(id) {
  showSheet(
    'Submit a test receipt',
    `<form id="proof" class="stacked">
    <input name="stop_id" type="hidden" value="${Number(id)}">
    <p>Local prototype only. Use a fictional receipt. Hide names, QR codes, booking IDs and payment details. Leave the place, date, amount and inclusions visible.</p>
    <p>Images are re-encoded to strip metadata and are deleted on review or after seven days.</p>
    <label>JPEG or PNG · up to 1 MB<input type="file" name="receipt" required accept="image/png,image/jpeg"></label>
    <div id="proof-preview" class="proof-preview" hidden></div>
    <label>Note for reviewer (optional)<input type="text" name="submitter_note" maxlength="280" placeholder="e.g. Paid via split bill or weekday rate"></label>
    <label class="declare"><input type="checkbox" required>I am submitting a redacted test image for review.</label>
    <button class="btn primary">Submit privately</button>
  </form>`,
  );
  const fileInput = $('input[name=receipt]', sheet);
  const preview = $('#proof-preview', sheet);
  fileInput.onchange = () => {
    const file = fileInput.files?.[0];
    const outlet = $('.error', sheet);
    outlet.textContent = '';
    if (!file) {
      preview.hidden = true;
      preview.innerHTML = '';
      return;
    }
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      outlet.textContent = 'Pick a JPEG or PNG image.';
      fileInput.value = '';
      preview.hidden = true;
      return;
    }
    if (file.size > 1048576) {
      outlet.textContent = 'Image must be 1 MB or smaller.';
      fileInput.value = '';
      preview.hidden = true;
      return;
    }
    const url = URL.createObjectURL(file);
    preview.hidden = false;
    preview.innerHTML = `<img src="${url}" alt="Selected receipt preview"><small>${esc(file.name)} · ${Math.max(1, Math.round(file.size / 1024))} KB</small>`;
    $('img', preview).onload = () => URL.revokeObjectURL(url);
  };
}

function correctModal(id) {
  const found = findStop(id);
  if (!found) return;
  const { stop: s } = found;
  const initialAmount = s.author_amount ?? s.amount_php ?? '';
  const shared = s.basis === 'shared';
  showSheet(
    'Correct expense',
    `<form id="correct-stop" class="stacked">
      <input type="hidden" name="stop_id" value="${s.id}">
      <p><strong>${esc(s.title)}</strong> · ${esc(s.place?.name || '')}</p>
      <p>Changing the amount or sharing basis clears any prior “Receipt reviewed” badge while preserving review history. Withheld prices stay hidden until a new receipt is reviewed.</p>
      <div class="fields">
        <label class="wide">Amount (₱)<input type="number" name="amount_php" step=".01" min="0" max="9999999" required value="${esc(initialAmount)}"></label>
        <label>Price for<select name="basis"><option value="each" ${shared ? '' : 'selected'}>One person</option><option value="shared" ${shared ? 'selected' : ''}>Shared unit</option></select></label>
        <label>Capacity / unit<input type="number" name="capacity" min="${shared ? 2 : 1}" max="20" value="${shared ? Math.max(2, Number(s.capacity) || 2) : 1}" ${shared ? '' : 'disabled'} required></label>
        <label class="wide">Notes<textarea name="note" rows="2" maxlength="280">${esc(s.note)}</textarea></label>
        <label class="wide">Reason for update (optional)<input type="text" name="reason" maxlength="280" placeholder="e.g. Entered per-person instead of full room rate"></label>
      </div>
      <button class="btn primary">Save correction</button>
    </form>`,
  );
}

async function handleClick(btn, e) {
  const a = btn.dataset;
  const [view, raw] = route();
  if (btn.tagName === 'A' && sheet.open) sheet.close();
  if (btn.id === 'preview-plan') {
    e.preventDefault();
    if (!$('#plan').reportValidity()) return;
    const t = findTrip(raw);
    draft = updatePlan(t);
    if (draft.excluded_ids.length === t.stops.length) return flash('Include at least one stop.');
    go('map/' + t.id + '/mine');
    return;
  }
  if (btn.getAttribute('href') === location.hash) {
    e.preventDefault();
    history.replaceState(null, '', location.hash);
    render();
    return;
  }
  if ('menu' in a) showSheet('Explore SUNDAN', menuList());
  if ('close' in a) sheet.close();
  if ('filter' in a) filters();
  if ('category' in a) {
    document
      .querySelectorAll('[data-category]')
      .forEach((b) => b.setAttribute('aria-pressed', b === btn));
    filterResults();
  }
  if ('stepPax' in a) {
    const input = $('#plan-travelers');
    if (input) {
      const next = Math.max(1, Math.min(20, (Number(input.value) || 1) + Number(a.stepPax)));
      input.value = next;
      const t = findTrip(raw);
      if (t) draft = updatePlan(t);
    }
  }
  if ('clearQuote' in a) {
    const input = $('input[type=number]', btn.closest('[data-stop]'));
    if (input) {
      input.value = '';
      const t = findTrip(raw);
      if (t) draft = updatePlan(t);
    }
  }
  if ('switch' in a) signIn(a.switch === 'signup');
  if ('login' in a) {
    resume = render;
    signIn();
  }
  if ('logout' in a) {
    await request('logout', {});
    draft = null;
    resume = null;
    await refresh();
    go('home');
    flash('Signed out.');
  }
  if ('save' in a) {
    const id = Number(a.save);
    await needAccount(async () => {
      const saved = !db.bookmarks.includes(id);
      await request('bookmark', { trip_id: id, saved });
      if (saved) {
        if (!db.bookmarks.includes(id)) db.bookmarks.push(id);
      } else {
        db.bookmarks = db.bookmarks.filter((v) => v !== id);
      }
      document.querySelectorAll(`[data-save="${id}"]`).forEach((el) => {
        el.innerHTML = i(saved ? 'BookmarkCheck' : 'Bookmark', 19);
        el.classList.toggle('marked', saved);
        el.setAttribute('aria-pressed', saved);
        el.setAttribute('aria-label', saved ? 'Remove bookmark' : 'Bookmark trip');
      });
      if (view === 'trips') render();
      flash(saved ? 'Added to My trips → Saved' : 'Bookmark removed');
    });
  }
  if ('share' in a) {
    try {
      await navigator.clipboard.writeText(location.href);
      flash('Trip link copied.');
    } catch {
      showSheet('Trip link', `<input readonly aria-label="Trip link" value="${esc(location.href)}">`);
    }
  }
  if ('delete' in a)
    showSheet(
      'Remove this plan?',
      `<form id="remove" class="stacked"><input type="hidden" name="trip_id" value="${Number(a.delete)}"><p>Your private dates, quotes and adjustments will be removed. The original trip stays public.</p><button class="btn primary">Remove plan</button></form>`,
    );
  if ('proof' in a) proof(a.proof);
  if ('correct' in a) correctModal(a.correct);
  if ('decision' in a) {
    const cardEl = btn.closest('[data-review-card]');
    const note = ($('input[name=review_note]', cardEl)?.value || '').trim();
    if (a.decision === 'flagged' && note.length < 4) {
      const inp = $('input[name=review_note]', cardEl);
      inp?.focus();
      return flash('Add a short note explaining why this price is flagged.');
    }
    await request('review', { stop_id: a.id, outcome: a.decision, note });
    await refresh();
    render();
    flash('Review recorded. Test image removed.');
  }
  if ('add' in a) {
    const items = document.querySelectorAll('.new-stop');
    if (items.length >= 25) return flash('Up to 25 stops per trip.');
    const day = Math.min(
      14,
      Math.max(1, Number($('[name=day_no]', items[items.length - 1]).value) || 1),
    );
    $('#new-stops').insertAdjacentHTML('beforeend', stopForm(items.length + 1, day));
    $('#new-stops').lastElementChild.scrollIntoView({ block: 'center', behavior: 'smooth' });
    updatePublishPreview();
  }
  if ('moveUp' in a) {
    const item = btn.closest('.new-stop');
    if (item?.previousElementSibling) {
      item.parentNode.insertBefore(item, item.previousElementSibling);
      renumberStops();
      updatePublishPreview();
    }
  }
  if ('moveDown' in a) {
    const item = btn.closest('.new-stop');
    if (item?.nextElementSibling) {
      item.parentNode.insertBefore(item.nextElementSibling, item);
      renumberStops();
      updatePublishPreview();
    }
  }
  if ('discard' in a) {
    if (document.querySelectorAll('.new-stop').length === 1) return flash('Keep at least one stop.');
    btn.closest('.new-stop').remove();
    renumberStops();
    updatePublishPreview();
  }
}

async function submit(form) {
  const fd = new FormData(form);
  const values = Object.fromEntries(fd);
  switch (form.id) {
    case 'auth': {
      await request(form.dataset.mode, values);
      await refresh();
      const callback = resume;
      resume = null;
      sheet.close();
      if (callback) await callback();
      else render();
      break;
    }
    case 'filter-form': {
      const q = $('#query')?.value || '';
      sheet.close();
      history.pushState({ query: q }, '', '#discover/' + values.category + '/' + values.price);
      render();
      break;
    }
    case 'plan': {
      const t = findTrip(form.dataset.trip);
      const plan = updatePlan(t);
      await needAccount(async () => {
        await request('plan', plan);
        await refresh();
        draft = null;
        go('trips/plans');
        flash('Plan saved privately.');
      });
      break;
    }
    case 'remove':
      await request('removePlan', values);
      await refresh();
      sheet.close();
      draft = null;
      go('trips/plans');
      break;
    case 'proof':
      await request('proof', fd);
      await refresh();
      sheet.close();
      render();
      flash('Receipt queued for review.');
      break;
    case 'correct-stop':
      await request('correctStop', {
        stop_id: values.stop_id,
        amount_php: values.amount_php,
        basis: values.basis,
        capacity: values.basis === 'shared' ? values.capacity : 1,
        note: values.note || '',
        reason: values.reason || '',
      });
      await refresh();
      sheet.close();
      render();
      flash('Expense updated.');
      break;
    case 'publish': {
      const payload = {};
      for (const key of ['title', 'story', 'cover', 'started_on', 'travelers'])
        payload[key] = fd.get(key);
      payload.declared = fd.has('declared');
      payload.stops = Array.from(form.querySelectorAll('.new-stop'), (node) =>
        Object.fromEntries(
          [...node.querySelectorAll('[name]')].map((input) => [input.name, input.value]),
        ),
      );
      const result = await request('publish', payload);
      await refresh();
      go('trip/' + result.id);
      flash('Your itinerary is published.');
      break;
    }
  }
}

sheet.addEventListener('click', (e) => {
  if (e.target === sheet && !e.target.closest('button')) {
    const r = sheet.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      sheet.close();
  }
});

document.addEventListener('change', (e) => {
  if (e.target.name === 'basis') {
    const scope = e.target.closest('.new-stop, #correct-stop');
    const capacity = scope ? $('[name=capacity]', scope) : null;
    if (capacity) {
      const shared = e.target.value === 'shared';
      capacity.disabled = !shared;
      capacity.min = shared ? '2' : '1';
      capacity.value = shared ? Math.max(2, Number(capacity.value) || 2) : 1;
    }
  }
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('button,a');
  if (!el || el.dataset.busy) return;
  if (['save', 'decision', 'logout'].some((k) => k in el.dataset)) el.dataset.busy = '1';
  handleClick(el, e)
    .catch(failure)
    .finally(() => delete el.dataset.busy);
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.dataset.sending) return;
  form.dataset.sending = '1';
  const submitter = e.submitter;
  if (submitter) submitter.disabled = true;
  try {
    await submit(form);
  } catch (error) {
    failure(error);
  } finally {
    if (submitter) submitter.disabled = false;
    delete form.dataset.sending;
  }
});

try {
  await refresh();
  window.addEventListener('hashchange', render);
  window.addEventListener(
    'scroll',
    () => $('#nav')?.classList.toggle('scrolled', window.scrollY > 14),
    { passive: true },
  );
  render();
} catch (error) {
  console.error(error);
  page.innerHTML = `<section class="content panel"><h1>Finish setting up SUNDAN</h1><p>${esc(error.message)}</p>
   <p>Start the MySQL service and import the SQL file once. If your login differs from the local defaults, copy app/config.example.php to app/config.local.php and update the values.</p>
   <a href="" class="btn primary">Retry connection</a></section>`;
}
