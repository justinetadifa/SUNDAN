import { icon as i } from './icons.js';
import { summarize, breakdownByCategory, pesos } from './budget.js';

export const $ = (q, parent = document) => parent.querySelector(q);
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>'"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c],
  );
export const dateLabel = (value) =>
  new Date(value + 'T12:00:00').toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
export const cover = (code) =>
  'assets/images/' + (['sky', 'surf', 'amber', 'tide', 'dusk'].includes(code) ? code : 'sky') + '.jpg';
export const db = {};
export function populate(data) {
  Object.assign(db, data);
  const lookup = new Map(db.places.map((p) => [p.id, p]));
  db.trips.forEach((trip) => {
    trip.stops.forEach((s) => {
      s.place = lookup.get(s.place_id);
    });
    trip.days = trip.stops.at(-1)?.day_no || 1;
    const { summary, categories: breakdown } = breakdownByCategory(trip.stops, trip.travelers);
    trip.summary = summary;
    trip.breakdown = breakdown;
    trip.searchText = [
      trip.title,
      trip.story,
      trip.handle,
      'San Juan La Union Urbiztondo Elyu',
      ...trip.stops.flatMap((s) => [s.place?.name || '', s.note, s.title]),
    ]
      .join(' ')
      .toLowerCase();
  });
}
export const findTrip = (id) => db.trips.find((t) => t.id === Number(id));
export const categories = {
  stay: ['Stays', 'BedDouble'],
  food: ['Food', 'Utensils'],
  surf: ['Surf', 'Waves'],
  ride: ['Rides', 'Car'],
  beach: ['Beach', 'Sunset'],
};
export const statusLabel = {
  reported: 'Traveler reported',
  pending: 'Awaiting review',
  reviewed: 'Receipt reviewed',
  sample: 'Sample cost',
  flagged: 'Price withheld',
};
export const logo = `<span class="brand">SUNDAN<svg width="27" height="14" viewBox="0 0 34 16" aria-hidden="true"><path fill="#ff713e" d="M0 14Q9 -2 20 4T34 1Q29 15 18 10T0 14"/></svg></span>`;
export function face(name = 'Tino') {
  return name === 'Tino' || name === 'Maya'
    ? `<span class="face ${name}" aria-label="${name}"></span>`
    : `<span class="face custom">${esc(name[0].toUpperCase())}</span>`;
}
export const days = (trip) =>
  trip.days === 1 ? 'Day trip' : trip.days + 'D / ' + (trip.days - 1) + 'N';
export function mark(id) {
  const saved = db.bookmarks.includes(id);
  return `<button class="circle save ${saved ? 'marked' : ''}" data-save="${id}" aria-pressed="${saved}" aria-label="${saved ? 'Remove bookmark' : 'Bookmark trip'}">${i(saved ? 'BookmarkCheck' : 'Bookmark', 19)}</button>`;
}
export function topbar(title, back = '#home', action = '') {
  return `<header class="top"><a class="circle" href="${back}" aria-label="Back">${i('ArrowLeft')}</a><h1>${title}</h1>${action || '<span></span>'}</header>`;
}
export const priceTitle = (t) => (t.summary.missing ? 'Budget incomplete' : pesos(t.summary.perPerson));
export function card(t) {
  return `<article class="trip-card">
    <a href="#trip/${t.id}">
      <div class="photo"><img src="${cover(t.cover)}" alt="" loading="lazy" decoding="async"><span class="duration">${i('CalendarDays', 14)} ${days(t)}</span></div>
      <div class="card-info"><div class="author">${face(t.handle)} ${esc(t.handle)} <span>·</span> ${t.is_demo ? 'Demo' : 'Trip report'}</div>
      <h3>${esc(t.title)}</h3>
      <div class="between card-foot"><div class="card-price">${priceTitle(t)} ${t.summary.missing ? '' : '<small>/ person</small>'}</div><span class="sub card-stops">${t.stops.length} stops</span></div></div>
    </a>${mark(t.id)}
  </article>`;
}
export const empty = (title, description, cta = 'Browse trips', url = '#discover') =>
  `<div class="empty">${i('Backpack', 35)}<h2>${title}</h2><p>${description}</p><a class="btn" href="${url}">${cta} ${i('ArrowRight', 18)}</a></div>`;

export function nav(page, id) {
  const active =
    { discover: 'home', plan: 'trips', trip: 'home', about: 'profile', review: 'profile' }[page] || page;
  const mapId = findTrip(id)?.id || 1;
  return [
    ['home', 'House', 'Home'],
    ['map', 'Map', '3D Map'],
    ['create', 'Plus', 'Share'],
    ['trips', 'Bookmark', 'My trips'],
    ['profile', 'UserRound', 'Profile'],
  ]
    .map(
      ([key, ico, name]) =>
        `<a href="#${key === 'map' ? 'map/' + mapId : key}" class="${key}" ${active === key ? 'aria-current="page"' : ''} aria-label="${name}"><span class="nav-ico">${i(ico, key === 'create' ? 20 : 21)}</span><span class="nav-label">${name}</span></a>`,
    )
    .join('');
}

export function home() {
  const cards = db.trips.slice(0, 4).map(card).join('');
  return `<div class="home-grid">
    <header class="home-head">
      <div class="mast"><a href="#profile" aria-label="Profile">${face(db.user?.handle)}</a>${logo}
        <button aria-label="Menu" class="plain" data-menu>${i('Menu', 24)}</button></div>
      <div class="search"><a href="#discover" class="row">${i('Search', 21)} <span>Search trips, cafés, stays…</span></a>
       <button aria-label="Filter trips" class="square" data-filter>${i('SlidersHorizontal', 18)}</button></div>
    </header>
    <div class="tiles">${['stay', 'food', 'surf', 'ride'].map((key) => `<a href="#discover/${key}" class="tile ${key}"><span>${i(categories[key][1], 25)}</span>${categories[key][0]}</a>`).join('')}</div>
    <section class="destination">
      <img alt="The coast of San Juan, La Union at sunset" src="${cover('sky')}" fetchpriority="high" decoding="async">
      <div class="dest-copy">
       <div class="row pin">${i('MapPin', 16)} La Union, Philippines</div><h1>San Juan</h1>
      </div>
      <div class="dest-bottom">
        <a href="#discover" class="stack">${face('Tino')}${face('Maya')}<span>${db.trips.length} itineraries</span></a>
        <a href="#map/1" class="white-btn">${i('Box', 18)} Explore in 3D <b>${i('ArrowUpRight', 18)}</b></a>
      </div>
    </section>
    <section class="highlights">
      <div class="section-title"><h2>Trips to follow</h2><a href="#discover" class="text-link">See all ${i('ChevronRight', 15)}</a></div>
      <div class="rail">${cards}</div>
    </section>
    <section class="share-call"><div>${face('Maya')} <div><h3>Been to Elyu?</h3><p>Share your route and what you spent.</p></div></div>
      <a class="circle" aria-label="Share your trip" href="#create">${i('ArrowRight')}</a></section>
    </div>`;
}

export function welcome() {
  return `<section class="welcome">
    <div>${logo}<p>San Juan · La Union</p></div>
    <h1>Someone’s memory.<br>Your next adventure.</h1>
    <div><a class="white-btn" href="#home">Start exploring <b>${i('ArrowRight')}</b></a>
    <a class="skip" href="#map/1">Go straight to the map</a></div>
  </section>`;
}
export function profile() {
  return `${topbar('Profile')}<div class="content">
   <section class="panel identity">${face(db.user?.handle)}
    <h2>${db.user ? '@' + esc(db.user.handle) : 'Your next trip starts here'}</h2>
    <p>${db.user ? `${db.bookmarks.length} bookmarks · ${db.plans.length} plans · ${db.user.role}` : 'Sign in to save routes, plan a budget and share a trip.'}</p>
    ${db.user ? '<button class="btn soft" data-logout>Sign out</button>' : '<button class="btn" data-login>Sign in or join</button>'}
   </section>${menuList()}</div>`;
}
export function menuList() {
  const options = [
    ['discover', 'Search', 'Discover trips'],
    ['map/1', 'Box', 'Explore San Juan in 3D'],
    ['trips', 'Bookmark', 'Saved trips and plans'],
    ['create', 'Plus', 'Share a trip'],
    ['welcome', 'Sunset', 'Welcome screen'],
    ['about', 'Info', 'About and photo credits'],
  ];
  if (db.user?.role === 'reviewer') options.unshift(['review', 'ReceiptText', 'Review expenses']);
  return `<div class="link-list panel">${options.map(([url, ico, label]) => `<a href="#${url}">${i(ico, 19)} ${label} ${i('ChevronRight', 17)}</a>`).join('')}</div>`;
}
export function about() {
  return `${topbar('About SUNDAN')}<article class="content panel about">${logo}
    <h2>Someone’s memory. Your next adventure.</h2><p>A travel planning pilot for Urbiztondo in San Juan, La Union. Designed for Justine Tadifa and Denver Novencido.</p>
    <h3>Know your budget</h3><p>Demo trips use fictional prices. Community posts describe past visits. Even reviewed receipts cannot guarantee your rate. Ask the provider for a current total with fees and check return transport before you travel.</p>
    <h3>About the map</h3><p>The local map shows approximate points, estimated buildings and straight connections between stops. It is for trip previews only. Use local directions for walking and transfers. Listed places have no implied affiliation.</p>
    <p>© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL</a> · OpenFreeMap / OpenMapTiles · <a href="assets/map/urbiztondo.geojson" download>Local GeoJSON extract</a> · MapLibre GL JS · Noto Sans</p>
    <h3>San Juan photography</h3><p>Images used under the <a href="https://unsplash.com/license">Unsplash License</a>. Covers illustrate the destination and do not document a specific traveler’s visit.</p>
    <p><a href="https://unsplash.com/photos/tYuwRVWhQwg">Beng Ragon · San Juan</a><br><a href="https://unsplash.com/photos/DFTkT5O9DHk">Leandro De Torres · sunset</a> · <a href="https://unsplash.com/photos/uNp-1Vrwbgs">surfing</a> · <a href="https://unsplash.com/photos/ICKw-6Ebzwk">golden hour</a><br><a href="https://unsplash.com/photos/gplYnrE9UVk">David Aguilar · surf break</a></p>
    <p>Inter · Lucide icons · Tino and Maya are fictional illustrated characters.</p></article>`;
}
