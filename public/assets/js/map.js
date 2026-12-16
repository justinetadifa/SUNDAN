import { $, esc, db, findTrip, face, categories } from './ui.js';
import { icon as i } from './icons.js';
import { costFor, pesos } from './budget.js';

const dataURL = 'assets/map/urbiztondo.geojson';
let library;
let geojson;

function loadMapLibre() {
  if (!library)
    library = new Promise((resolve, reject) => {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = 'assets/vendor/maplibre-gl.css';
      const script = document.createElement('script');
      script.src = 'assets/vendor/maplibre-gl.js';
      script.onload = () => resolve(window.maplibregl);
      script.onerror = (err) => {
        library = null;
        reject(err);
      };
      document.head.append(style, script);
    });
  return library;
}

function loadArea() {
  if (!geojson) {
    geojson = fetch(dataURL)
      .then((response) => {
        if (!response.ok) throw Error('Could not load map geometry.');
        return response.json();
      })
      .catch((err) => {
        geojson = null;
        throw err;
      });
  }
  return geojson;
}

const THEMES = {
  day: {
    sky: {
      'sky-color': '#79bcd8',
      'sky-horizon-blend': 0.52,
      'horizon-color': '#faf2e4',
      'horizon-fog-blend': 0.72,
      'fog-color': '#e7efe6',
      'fog-ground-blend': 0.42,
    },
    light: { anchor: 'map', color: '#fff9ea', intensity: 0.58, position: [1.5, 200, 42] },
    ground: '#d6e3cc',
    ocean: '#4bb2b3',
    surfZone: '#6bc9c4',
    shallows: '#a1e5dd',
    foam: '#ecfffc',
    swell: '#d7faf4',
    sand: '#f7e4b6',
    sandRim: '#e7cf98',
    mainEdge: '#bcc5b5',
    mainRoad: '#fffef5',
    mainStripe: '#d9dccb',
    streetEdge: '#cdd4c7',
    streetRoad: '#fffef8',
    walk: '#f7f1e1',
    shadow: '#273a34',
    shadowOpacity: 0.17,
    shadowTranslate: [3.5, 3],
    bldgLow: '#f0dab7',
    bldgMid: '#e5c493',
    bldgHigh: '#ddaa7b',
    bldgHotel: '#df9164',
    bldgActive: '#ff7847',
    bldgOutline: '#b99b73',
    orderLine: '#08695e',
    doneLine: '#006d68',
    legHalo: '#ffffff',
    legLine: '#f76532',
  },
  sunset: {
    sky: {
      'sky-color': '#2b556e',
      'sky-horizon-blend': 0.56,
      'horizon-color': '#ffab73',
      'horizon-fog-blend': 0.78,
      'fog-color': '#f2be93',
      'fog-ground-blend': 0.5,
    },
    light: { anchor: 'map', color: '#ffc999', intensity: 0.74, position: [1.5, 265, 22] },
    ground: '#b3c2aa',
    ocean: '#2b6d7c',
    surfZone: '#458a93',
    shallows: '#74b3b2',
    foam: '#ffe3ca',
    swell: '#ffc89f',
    sand: '#ebc591',
    sandRim: '#d7a874',
    mainEdge: '#9da598',
    mainRoad: '#f9e9d2',
    mainStripe: '#cfa984',
    streetEdge: '#aeb5a6',
    streetRoad: '#f7e8d4',
    walk: '#edd5b5',
    shadow: '#1b2630',
    shadowOpacity: 0.26,
    shadowTranslate: [6, 2],
    bldgLow: '#e6be92',
    bldgMid: '#da9f73',
    bldgHigh: '#cd845c',
    bldgHotel: '#d47451',
    bldgActive: '#ff7847',
    bldgOutline: '#9a6e50',
    orderLine: '#7de0d3',
    doneLine: '#ffb085',
    legHalo: '#102c3a',
    legLine: '#ff7847',
  },
};

const filter = (kind) => ['==', ['get', 'kind'], kind];
const fill = (id, kind, color, extra = {}) => ({
  id,
  type: 'fill',
  source: 'area',
  filter: filter(kind),
  paint: { 'fill-color': color, ...extra },
});
const line = (id, source, color, width, kind, extra = {}) => ({
  id,
  type: 'line',
  source,
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  ...(kind ? { filter: filter(kind) } : {}),
  paint: { 'line-color': color, 'line-width': width, ...extra },
});
const meters = (px) => ['interpolate', ['exponential', 2], ['zoom'], 14, px / 4, 16, px, 19, px * 8];

function buildingColorExpr(theme, activeOsm) {
  const heightRamp = [
    'interpolate',
    ['linear'],
    ['coalesce', ['get', 'metres'], 4],
    3.85,
    theme.bldgLow,
    7.1,
    theme.bldgMid,
    10.35,
    theme.bldgHigh,
  ];
  return [
    'case',
    ['==', ['coalesce', ['get', 'osm'], -2], activeOsm ?? -1],
    theme.bldgActive,
    ['boolean', ['get', 'hotel'], false],
    theme.bldgHotel,
    heightRamp,
  ];
}

function localStyle(data, route, done, leg, themeName = 'day', activeOsm = -1) {
  const t = THEMES[themeName] || THEMES.day;
  return {
    version: 8,
    sky: t.sky,
    sources: {
      area: { type: 'geojson', data },
      route: { type: 'geojson', data: route },
      done: { type: 'geojson', data: done },
      leg: { type: 'geojson', data: leg },
    },
    light: t.light,
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': t.ground } },
      fill('ocean', 'ocean', t.ocean),
      line('surf-zone', 'area', t.surfZone, meters(74), 'coast', { 'line-opacity': 0.58 }),
      line('shallows', 'area', t.shallows, meters(38), 'coast', { 'line-opacity': 0.88 }),
      line('swell', 'area', t.swell, meters(5), 'coast', {
        'line-dasharray': [3, 4],
        'line-opacity': 0.5,
        'line-translate': [-14, 0],
      }),
      line('foam', 'area', t.foam, meters(15), 'coast', { 'line-opacity': 0.94 }),
      fill('sand', 'sand', t.sand),
      line('sand-rim', 'area', t.sandRim, meters(4), 'coast', { 'line-opacity': 0.45 }),
      line('edge', 'area', t.mainEdge, meters(15), 'main'),
      line('road', 'area', t.mainRoad, meters(11.5), 'main'),
      line('road-stripe', 'area', t.mainStripe, meters(1.2), 'main', {
        'line-dasharray': [3, 3],
        'line-opacity': 0.7,
      }),
      line('street-edge', 'area', t.streetEdge, meters(7), 'street'),
      line('street', 'area', t.streetRoad, meters(5), 'street'),
      line('walk', 'area', t.walk, 2.2, 'walk', { 'line-dasharray': [2, 2], 'line-opacity': 0.9 }),
      {
        id: 'shadow',
        source: 'area',
        filter: filter('building'),
        type: 'fill',
        paint: {
          'fill-color': t.shadow,
          'fill-opacity': t.shadowOpacity,
          'fill-translate': t.shadowTranslate,
        },
      },
      {
        id: 'buildings-outline',
        source: 'area',
        type: 'line',
        filter: filter('building'),
        paint: { 'line-color': t.bldgOutline, 'line-width': 0.7, 'line-opacity': 0.45 },
      },
      {
        id: 'buildings',
        source: 'area',
        type: 'fill-extrusion',
        filter: filter('building'),
        paint: {
          'fill-extrusion-color': buildingColorExpr(t, activeOsm),
          'fill-extrusion-height': ['get', 'metres'],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.96,
          'fill-extrusion-vertical-gradient': true,
        },
      },
      line('order', 'route', t.orderLine, 3, null, {
        'line-dasharray': [2, 1.7],
        'line-opacity': 0.72,
      }),
      line('done-path', 'done', t.doneLine, 4, null, { 'line-opacity': 0.55 }),
      line('outline', 'leg', t.legHalo, 7.5, null, { 'line-opacity': 0.95 }),
      line('trip', 'leg', t.legLine, 4.6),
    ],
  };
}

function position(s) {
  return [+s.place.longitude, +s.place.latitude];
}

function findBuildingOsm(stop, data) {
  const ref = stop?.place?.osm_ref || '';
  const match = /^way\/(\d+)$/.exec(ref);
  if (match) return Number(match[1]);
  if (!data?.features?.length || !['stay', 'food'].includes(stop?.place?.category)) return -1;
  const [lng, lat] = position(stop);
  let bestOsm = -1;
  let bestDist = 0.00024; // ~25m threshold in degrees
  for (const f of data.features) {
    if (f.properties?.kind !== 'building' || !f.properties.osm) continue;
    const ring = f.geometry?.coordinates?.[0];
    if (!ring?.length) continue;
    let cx = 0;
    let cy = 0;
    for (const pt of ring) {
      cx += pt[0];
      cy += pt[1];
    }
    cx /= ring.length;
    cy /= ring.length;
    const d = Math.hypot(cx - lng, cy - lat);
    if (d < bestDist) {
      bestDist = d;
      bestOsm = f.properties.osm;
    }
  }
  return bestOsm;
}

function coastalBearing(from, to) {
  if (!from || !to) return 19;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  if (Math.hypot(dx, dy) < 1e-6) return 19;
  const raw = (Math.atan2(dx, dy) * 180) / Math.PI;
  // Keep camera comfortably oriented along Urbiztondo's shoreline so ocean stays framed nicely.
  return Math.max(-18, Math.min(46, Math.round(raw * 0.35 + 19)));
}

export function mapScreen(t, forPlan) {
  return `<div class="map-page">
    <header class="map-nav"><a class="circle" aria-label="Back" href="#${forPlan ? 'plan' : 'trip'}/${t.id}">${i('ArrowLeft')}</a>
     <div><small>Urbiztondo · San Juan</small>
     ${forPlan ? `<h3>${esc(t.title)}</h3>` : `<select id="choose-route" aria-label="Choose a route">${db.trips.map((v) => `<option value="${v.id}" ${v.id === t.id ? 'selected' : ''}>${esc(v.title)}</option>`).join('')}</select>`}</div>
     <button id="lighting" class="square" aria-label="Switch to golden hour lighting" title="Golden hour">${i('Sunset', 19)}</button>
     <button id="dimension" class="square" aria-label="Switch map pitch">2D</button>
    </header>
    <div class="map-space">
     <div id="map" aria-label="San Juan route map"><div class="loading">Loading 3D coast…</div></div>
     <div class="map-buttons">
       <button id="zoom-plus" aria-label="Zoom in">${i('Plus', 19)}</button>
       <button id="zoom-minus" aria-label="Zoom out">${i('Minus', 19)}</button>
       <button id="turn" aria-label="Rotate map">${i('Compass', 20)}</button>
       <button id="overview" aria-label="Fit whole route">${i('LocateFixed', 19)}</button>
     </div>
     <div class="map-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="#about">Map info</a></div>
    </div>
    <div class="map-caption" id="map-caption">Estimated heights · Dotted lines show stop order only</div>
    <section class="map-dock">
     <div class="dock-progress" aria-hidden="true"><span id="dock-bar"></span></div>
     <div class="stop-scrubber" id="stop-scrubber" role="tablist" aria-label="Jump to stop"></div>
     <div id="stop-preview" aria-live="polite"></div>
     <div class="buttons">
       <button id="previous" class="square" aria-label="Previous stop">${i('ChevronLeft')}</button>
       <button id="replay" class="btn primary">${i('Play', 17)} Replay trip</button>
       <button id="next" class="square" aria-label="Next stop">${i('ChevronRight')}</button>
     </div>
    </section></div>`;
}

// An SVG overview using the same local geographic data is available without WebGL.
function flatMap(data, stops, choose) {
  const xy = ([lng, lat]) => [(lng - 120.3155) * 95700, (16.664 - lat) * 100000];
  const points = (coords) =>
    coords
      .map((c) =>
        xy(c)
          .map((x) => x.toFixed(1))
          .join(','),
      )
      .join(' ');
  const grouped = { ocean: [], coast: [], sand: [], main: [], street: [], walk: [], building: [] };
  for (const f of data.features) {
    const k = f.properties?.kind;
    if (grouped[k]) grouped[k].push(f.geometry);
  }
  const colors = { ocean: '#52b7b6', sand: '#f7e4b6', building: '#dfc092' };
  const paths = ['ocean', 'coast', 'sand', 'main', 'street', 'walk', 'building']
    .flatMap((kind) =>
      grouped[kind].map((g) => {
        if (kind === 'coast') {
          return `<polyline points="${points(g.coordinates)}" fill="none" stroke="#9de3da" stroke-width="24" stroke-linecap="round"/>`;
        }
        return g.type === 'Polygon'
          ? `<polygon points="${points(g.coordinates[0])}" fill="${colors[kind]}"/>`
          : `<polyline points="${points(g.coordinates)}" fill="none" stroke="#fffdf6" stroke-width="${kind === 'main' ? 12 : kind === 'walk' ? 3 : 5}" ${kind === 'walk' ? 'stroke-dasharray="4 4"' : ''}/>`;
      }),
    )
    .join('');
  const locations = stops.map(position);
  const centers = locations.map(xy);
  const xs = centers.map((a) => a[0]),
    ys = centers.map((a) => a[1]);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2,
    y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const size = Math.max(
    380,
    Math.max(...xs) - Math.min(...xs) + 170,
    Math.max(...ys) - Math.min(...ys) + 170,
  );
  $('#map').innerHTML =
    `<svg role="img" aria-label="2D overview of route" width="100%" height="100%" viewBox="${x - size / 2} ${y - size / 2} ${size} ${size}" style="background:#d6e3cc;overflow:visible">
    ${paths}<polyline points="${points(locations)}" fill="none" stroke="#102c3a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${points(locations)}" fill="none" stroke="#ff7847" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${centers.map(([cx, cy], idx) => `<g data-point="${idx}" transform="translate(${cx} ${cy})" style="cursor:pointer"><circle r="21" fill="#006d68" stroke="white" stroke-width="4"/><text y="8" text-anchor="middle" font-size="24" font-weight="700" fill="white">${idx + 1}</text></g>`).join('')}</svg>`;
  $('.map-buttons').hidden = true;
  $('#dimension').hidden = true;
  $('#lighting').hidden = true;
  $('#map-caption').textContent = '2D fallback · Stop order only, not directions';
  $('#map')
    .querySelectorAll('g')
    .forEach((g) => (g.onclick = () => choose(+g.dataset.point)));
}

export function openMap(t, selected, plan) {
  const stops = t.stops.filter((s) => !plan?.excluded_ids.includes(s.id));
  const people = Number(plan?.travelers ?? t.travelers);
  const quotes = plan?.group_quotes || {};
  const positions = stops.map(position);
  const markers = [];
  let index = Math.max(
    0,
    stops.findIndex((s) => s.id === Number(selected)),
  );
  let map,
    areaData = null,
    timeout,
    rafId = 0,
    playing = false,
    disposed = false,
    is3d = true,
    themeName = 'day';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 820;

  const emptyGeo = { type: 'FeatureCollection', features: [] };

  // Highlight active transition leg (index-1 -> index) when index > 0; avoid falsely highlighting leg 0->1 at start.
  const segment = () =>
    index > 0 && positions.length > 1
      ? {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [positions[index - 1], positions[index]],
          },
        }
      : emptyGeo;

  const completedPath = () =>
    index > 0 && positions.length > 1
      ? {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: positions.slice(0, index + 1),
          },
        }
      : emptyGeo;

  const pins = [];
  const host = $('#map');

  // Position labels around dense stops while avoiding forced layout thrashing.
  function placeLabels() {
    rafId = 0;
    if (!map || disposed || !pins.length) return;
    const hostW = host.clientWidth;
    const taken = [];
    const order = [index, ...pins.map((_, k) => k).filter((k) => k !== index)];
    const computed = new Array(pins.length);

    for (const k of order) {
      const pt = map.project(positions[k]),
        radius = k === index ? 25 : 17;
      let offset = [0, -radius];
      outer: for (const distance of [radius, 34, 49, 68, 88, 108, 129]) {
        for (const angle of [0, 45, -45, 90, -90, 135, -135, 180]) {
          const a = (angle * Math.PI) / 180,
            dx = Math.round(Math.sin(a) * distance),
            dy = -Math.round(Math.cos(a) * distance);
          const x = pt.x + dx,
            y = pt.y + dy;
          if (x > hostW - 51 - radius && y < 183 + radius) continue;
          if (!taken.some((p) => Math.hypot(x - p.x, y - p.y) < radius + p.r + 2)) {
            offset = [dx, dy];
            break outer;
          }
        }
      }
      const [dx, dy] = offset;
      taken.push({ x: pt.x + dx, y: pt.y + dy, r: radius });
      computed[k] = offset;
    }

    for (let k = 0; k < pins.length; k++) {
      const [dx, dy] = computed[k];
      pins[k].setOffset(computed[k]);
      markers[k].style.setProperty('--stem', Math.round(Math.hypot(dx, dy)) + 'px');
      markers[k].style.setProperty('--angle', Math.atan2(dx, -dy) + 'rad');
    }
  }

  function scheduleLabels() {
    if (rafId || disposed) return;
    rafId = requestAnimationFrame(placeLabels);
  }

  function syncCompass() {
    const ic = $('#turn .ic');
    if (ic && map) {
      ic.style.transform = `rotate(${-Math.round(map.getBearing())}deg)`;
    }
  }

  function applyTheme(next) {
    themeName = next;
    const th = THEMES[themeName];
    const btn = $('#lighting');
    if (btn) {
      btn.innerHTML = i(themeName === 'sunset' ? 'Sun' : 'Sunset', 19);
      btn.classList.toggle('lit-sunset', themeName === 'sunset');
      btn.setAttribute(
        'aria-label',
        themeName === 'sunset' ? 'Switch to daylight lighting' : 'Switch to golden hour lighting',
      );
      btn.title = themeName === 'sunset' ? 'Daylight' : 'Golden hour';
    }
    if (!map || !map.isStyleLoaded()) return;
    try {
      map.setSky?.(th.sky);
    } catch {
      /* optional on older GPU contexts */
    }
    map.setLight(th.light);
    const activeOsm = findBuildingOsm(stops[index], areaData);
    const paintUpdates = [
      ['ground', 'background-color', th.ground],
      ['ocean', 'fill-color', th.ocean],
      ['surf-zone', 'line-color', th.surfZone],
      ['shallows', 'line-color', th.shallows],
      ['swell', 'line-color', th.swell],
      ['foam', 'line-color', th.foam],
      ['sand', 'fill-color', th.sand],
      ['sand-rim', 'line-color', th.sandRim],
      ['edge', 'line-color', th.mainEdge],
      ['road', 'line-color', th.mainRoad],
      ['road-stripe', 'line-color', th.mainStripe],
      ['street-edge', 'line-color', th.streetEdge],
      ['street', 'line-color', th.streetRoad],
      ['walk', 'line-color', th.walk],
      ['shadow', 'fill-color', th.shadow],
      ['shadow', 'fill-opacity', th.shadowOpacity],
      ['shadow', 'fill-translate', th.shadowTranslate],
      ['buildings-outline', 'line-color', th.bldgOutline],
      ['buildings', 'fill-extrusion-color', buildingColorExpr(th, activeOsm)],
      ['order', 'line-color', th.orderLine],
      ['done-path', 'line-color', th.doneLine],
      ['outline', 'line-color', th.legHalo],
      ['trip', 'line-color', th.legLine],
    ];
    for (const [layer, prop, val] of paintUpdates) {
      if (map.getLayer(layer)) map.setPaintProperty(layer, prop, val);
    }
  }

  function renderScrubber() {
    const scrubber = $('#stop-scrubber');
    if (!scrubber) return;
    let lastDay = 0;
    scrubber.innerHTML = stops
      .map((s, k) => {
        const dayPrefix = s.day_no !== lastDay ? `<em>D${s.day_no}</em> ` : '';
        lastDay = s.day_no;
        const cat = s.place?.category || 'other';
        return `<button type="button" role="tab" class="scrub-pill ${esc(cat)} ${k === index ? 'active' : ''}" data-scrub="${k}" aria-selected="${k === index}">${dayPrefix}${k + 1}</button>`;
      })
      .join('');
    scrubber.querySelectorAll('[data-scrub]').forEach((btn) => {
      btn.onclick = () => choose(+btn.dataset.scrub);
    });
  }

  if ($('#choose-route'))
    $('#choose-route').onchange = (e) => {
      if (findTrip(e.target.value)) location.hash = 'map/' + e.target.value;
    };

  function update(focus = true) {
    if (disposed) return;
    const stop = stops[index];
    const amount = costFor(stop, people, quotes);
    const catKey = stop.place?.category || 'other';
    const catMeta = categories[catKey];
    $('#stop-preview').innerHTML =
      `<div class="between"><small>Day ${stop.day_no} · Stop ${index + 1} of ${stops.length}</small><span class="tag ${esc(catKey)}">${catMeta ? i(catMeta[1], 12) + ' ' + catMeta[0] : ''} · ${people} pax</span></div>
      <div class="between"><h2>${esc(stop.title)}</h2><strong>${pesos(amount)}</strong></div>
      <div class="between"><p>${esc(stop.place.name)} · ${amount === null ? 'Check rate' : 'Group cost'}</p><a class="text-link dock-link" href="#${plan ? 'plan' : 'trip'}/${t.id}">${plan ? 'Edit plan' : 'Itinerary'} ${i('ChevronRight', 14)}</a></div>`;

    const bar = $('#dock-bar');
    if (bar) {
      const pct = stops.length > 1 ? Math.round(((index + 1) / stops.length) * 100) : 100;
      bar.style.width = pct + '%';
    }

    const scrubber = $('#stop-scrubber');
    if (scrubber) {
      scrubber.querySelectorAll('[data-scrub]').forEach((btn, k) => {
        const active = k === index;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active);
        if (active) btn.scrollIntoView({ behavior: motion ? 'smooth' : 'auto', inline: 'center', block: 'nearest' });
      });
    }

    $('#previous').disabled = index === 0;
    $('#next').disabled = index === stops.length - 1;
    $('#replay').innerHTML = playing
      ? i('Pause', 17) + ' Pause'
      : i('Play', 17) + (index === 0 || index === stops.length - 1 ? ' Replay trip' : ' Continue trip');

    markers.forEach((el, k) => {
      el.classList.toggle('active', k === index);
      el.innerHTML = k === index ? face('Tino') : String(k + 1);
      el.setAttribute('aria-pressed', k === index);
    });
    $('#map')
      .querySelectorAll('g[data-point]')
      .forEach((g, n) => $('circle', g).setAttribute('fill', n === index ? '#e1551c' : '#006d68'));

    if (map && pins.length) {
      if (positions.length > 1) {
        map.getSource('leg')?.setData(segment());
        map.getSource('done')?.setData(completedPath());
      }
      if (map.getLayer('buildings') && areaData) {
        const activeOsm = findBuildingOsm(stop, areaData);
        map.setPaintProperty('buildings', 'fill-extrusion-color', buildingColorExpr(THEMES[themeName], activeOsm));
      }
      placeLabels();
    }

    if (map && focus) {
      const bearing = is3d
        ? index > 0
          ? coastalBearing(positions[index - 1], positions[index])
          : 19
        : 0;
      map.easeTo({
        center: positions[index],
        zoom: 17.55,
        pitch: is3d ? 57 : 0,
        bearing,
        duration: motion,
        essential: true,
      });
    }
  }

  function choose(k) {
    playing = false;
    clearTimeout(timeout);
    index = Math.max(0, Math.min(stops.length - 1, k));
    update();
  }

  function advance() {
    if (!playing || disposed) return;
    update();
    timeout = setTimeout(() => {
      if (index === stops.length - 1) {
        playing = false;
        update(false);
      } else {
        index++;
        advance();
      }
    }, 2600);
  }

  // Swipe left/right on stop preview card for effortless mobile navigation.
  const previewEl = $('#stop-preview');
  let touchStartX = null;
  let touchStartY = null;
  previewEl.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    },
    { passive: true },
  );
  previewEl.addEventListener(
    'touchend',
    (e) => {
      if (touchStartX === null || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      touchStartX = null;
      touchStartY = null;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0 && index < stops.length - 1) choose(index + 1);
        else if (dx > 0 && index > 0) choose(index - 1);
      }
    },
    { passive: true },
  );

  $('#previous').onclick = () => choose(index - 1);
  $('#next').onclick = () => choose(index + 1);
  $('#replay').onclick = () => {
    if (playing) {
      playing = false;
      clearTimeout(timeout);
      update(false);
      return;
    }
    if (index === stops.length - 1) index = 0;
    playing = true;
    advance();
  };
  $('#lighting').onclick = () => applyTheme(themeName === 'day' ? 'sunset' : 'day');

  renderScrubber();
  update(false);

  const area = loadArea();
  async function mount() {
    try {
      const [ml, data] = await Promise.all([loadMapLibre(), area]);
      if (disposed) return;
      areaData = data;
      host.innerHTML = '';
      const route =
        positions.length > 1
          ? { type: 'Feature', geometry: { type: 'LineString', coordinates: positions }, properties: {} }
          : emptyGeo;
      const activeOsm = findBuildingOsm(stops[index], data);
      map = new ml.Map({
        container: host,
        style: localStyle(data, route, completedPath(), segment(), themeName, activeOsm),
        center: [120.32163, 16.65888],
        zoom: 16.9,
        bearing: 19,
        pitch: 56,
        maxPitch: 68,
        maxBounds: [
          [120.312, 16.648],
          [120.335, 16.671],
        ],
        minZoom: 15,
        maxZoom: 19.4,
        attributionControl: false,
      });

      const fit = (duration = motion) => {
        const padding = Math.min(64, Math.floor(Math.min(host.clientWidth, host.clientHeight) * 0.2));
        const bounds = positions.reduce(
          (b, p) => b.extend(p),
          new ml.LngLatBounds(positions[0], positions[0]),
        );
        if (positions.some(([lng, lat]) => lng !== positions[0][0] || lat !== positions[0][1]))
          map.fitBounds(bounds, {
            maxZoom: 17.5,
            padding,
            bearing: is3d ? 19 : 0,
            pitch: is3d ? 52 : 0,
            duration,
          });
        else map.easeTo({ center: positions[0], zoom: 17.3, pitch: is3d ? 52 : 0, duration });
      };

      $('#zoom-plus').onclick = () => map.zoomIn({ duration: motion ? 300 : 0 });
      $('#zoom-minus').onclick = () => map.zoomOut({ duration: motion ? 300 : 0 });
      $('#turn').onclick = () => map.rotateTo(map.getBearing() + 45, { duration: motion ? 480 : 0 });
      $('#overview').onclick = () => fit();
      $('#dimension').onclick = () => {
        is3d = !is3d;
        map.easeTo({ pitch: is3d ? 56 : 0, bearing: is3d ? 19 : 0, duration: motion });
        $('#dimension').textContent = is3d ? '2D' : '3D';
        if (map.getLayer('buildings'))
          map.setPaintProperty('buildings', 'fill-extrusion-height', is3d ? ['get', 'metres'] : 0);
      };

      map.on('move', () => {
        scheduleLabels();
        syncCompass();
      });
      map.on('moveend', () => {
        placeLabels();
        syncCompass();
      });
      map.on('load', () => {
        if (positions.length > 1) {
          map.getSource('leg')?.setData(segment());
          map.getSource('done')?.setData(completedPath());
        }
        applyTheme(themeName);
        placeLabels();
        syncCompass();
      });

      positions.forEach((pos, k) => {
        const el = document.createElement('button');
        const catKey = stops[k].place?.category || 'other';
        el.className = `route-pin ${catKey}`;
        el.setAttribute('aria-label', `Stop ${k + 1} · ${stops[k].place.name}`);
        el.onclick = () => choose(k);
        pins.push(new ml.Marker({ element: el }).setLngLat(pos).addTo(map));
        markers.push(el);
      });

      if (!selected) fit(0);
      update(Boolean(selected));
    } catch (error) {
      if (disposed) return;
      console.warn('Using local 2D route overview.', error);
      if (map) {
        map.remove();
        map = null;
      }
      markers.length = 0;
      pins.length = 0;
      try {
        const data = await area;
        if (!disposed) {
          flatMap(data, stops, choose);
          update(false);
        }
      } catch {
        if (!disposed) {
          host.innerHTML = '<div class="empty">Map data unavailable. Use the stop list below.</div>';
          $('.map-buttons').hidden = true;
          $('#dimension').hidden = true;
          $('#lighting').hidden = true;
        }
      }
    }
  }
  mount();
  return () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    clearTimeout(timeout);
    map?.remove();
  };
}
