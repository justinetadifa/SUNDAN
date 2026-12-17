import { $, esc, db, findTrip, face, categories } from './ui.js';
import { icon as i } from './icons.js';
import { costFor, pesos } from './budget.js';

const dataURL = 'assets/map/urbiztondo.geojson';
let enginePromise = null;
let protocolRegistered = false;
let geojson = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing && existing.dataset.loaded === '1') return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => {
      s.dataset.loaded = '1';
      resolve();
    };
    s.onerror = reject;
    document.head.append(s);
  });
}

function loadEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      if (!document.querySelector('link[href="assets/vendor/maplibre-gl.css"]')) {
        const css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = 'assets/vendor/maplibre-gl.css';
        document.head.append(css);
      }
      await loadScript('assets/vendor/maplibre-gl.js');
      // Offline OpenMapTiles vector tiles + custom WebGL 3D buildings, landmarks, San Juan icons & living simulation
      await loadScript('assets/map-engine/map-data.js');
      await loadScript('assets/map-engine/city-buildings.js');
      await loadScript('assets/map-engine/landmarks.js');
      await loadScript('assets/map-engine/sanjuan-landmarks.js');
      await loadScript('assets/map-engine/living-city.js');
      return window.maplibregl;
    })().catch((err) => {
      enginePromise = null;
      throw err;
    });
  }
  return enginePromise;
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

function decodeBase64Bytes(encoded) {
  const bin = atob(encoded || '');
  const out = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) out[k] = bin.charCodeAt(k);
  return out.buffer;
}

function ensureAtlasProtocol(ml) {
  if (protocolRegistered) return;
  protocolRegistered = true;
  ml.addProtocol('atlas', async ({ url }) => {
    const key = url.replace('atlas://', '');
    if (key.startsWith('font/')) {
      return { data: decodeBase64Bytes(key.endsWith('/0-255.pbf') ? window.SUNDAN_GLYPH : '') };
    }
    return { data: decodeBase64Bytes(window.SUNDAN_TILES?.[key] || '') };
  });
}

function lerpHex(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

function makeOrganicPatch(lng, lat, rxDeg, ryDeg, rotRad, phase, lobes = 24) {
  const ring = [];
  const c = Math.cos(rotRad),
    s = Math.sin(rotRad);
  for (let k = 0; k <= lobes; k++) {
    const a = (k / lobes) * Math.PI * 2;
    const wobble =
      1.0 +
      0.19 * Math.sin(a * 2 + phase) +
      0.12 * Math.cos(a * 3 - phase * 1.4) +
      0.06 * Math.sin(a * 5 + phase * 0.7);
    const lx = Math.cos(a) * rxDeg * wobble;
    const ly = Math.sin(a) * ryDeg * wobble;
    ring.push([lng + lx * c - ly * s, lat + lx * s + ly * c]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

const fc = (features) => ({ type: 'FeatureCollection', features });

// Smooth quadratic Bezier arc helper so back-and-forth itinerary legs flow gracefully without harsh overlaps
function buildCurvedSegment(p0, p1, legIdx = 0, steps = 14) {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return [p0, p1];
  const curveSign = legIdx % 2 === 0 ? 1 : -1;
  const bend = Math.min(dist * 0.14, 0.00048) * curveSign;
  const mx = (p0[0] + p1[0]) * 0.5 - (dy / dist) * bend;
  const my = (p0[1] + p1[1]) * 0.5 + (dx / dist) * bend;
  const coords = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const it = 1 - t;
    coords.push([
      it * it * p0[0] + 2 * it * t * mx + t * t * p1[0],
      it * it * p0[1] + 2 * it * t * my + t * t * p1[1],
    ]);
  }
  return coords;
}

function buildCurvedPath(pts) {
  if (!pts || pts.length < 2) return fc([]);
  const all = [];
  for (let k = 0; k < pts.length - 1; k++) {
    const seg = buildCurvedSegment(pts[k], pts[k + 1], k, 12);
    if (k > 0) seg.shift();
    all.push(...seg);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: all } };
}

// Verified Urbiztondo coastline polyline for 3-tier coastal bathymetry & sunlit reef shelf
const URBIZTONDO_COAST = [
  [120.326686, 16.664755], [120.325672, 16.663922], [120.324899, 16.663339], [120.324333, 16.662860],
  [120.323829, 16.662558], [120.323163, 16.662422], [120.322697, 16.662194], [120.322256, 16.661841],
  [120.321975, 16.661481], [120.321767, 16.661080], [120.321671, 16.660728], [120.321637, 16.660384],
  [120.321634, 16.659876], [120.321638, 16.659586], [120.321622, 16.659307], [120.321503, 16.659019],
  [120.321340, 16.658803], [120.321037, 16.658435], [120.320841, 16.658079], [120.320717, 16.657902],
  [120.320399, 16.657584], [120.320150, 16.657503], [120.319896, 16.657456], [120.319498, 16.657699],
  [120.319369, 16.657246], [120.319124, 16.656896], [120.318871, 16.656650], [120.318654, 16.656218],
  [120.318562, 16.655663], [120.318303, 16.655163], [120.318036, 16.654587], [120.317778, 16.654029],
];

const coastalBathymetryGeoJSON = fc([
  // Broad turquoise shallow reef shelf extending ~135m offshore from Urbiztondo surf line
  {
    type: 'Feature',
    properties: { band: 'reef' },
    geometry: {
      type: 'Polygon',
      coordinates: [[
        ...URBIZTONDO_COAST,
        ...[...URBIZTONDO_COAST].reverse().map(([lng, lat]) => [lng - 0.00145, lat + 0.00048]),
        URBIZTONDO_COAST[0],
      ]],
    },
  },
  // Inner glowing crystal swash & surf-break lagoon ribbon (~55m offshore)
  {
    type: 'Feature',
    properties: { band: 'swash' },
    geometry: {
      type: 'Polygon',
      coordinates: [[
        ...URBIZTONDO_COAST,
        ...[...URBIZTONDO_COAST].reverse().map(([lng, lat]) => [lng - 0.00056, lat + 0.00018]),
        URBIZTONDO_COAST[0],
      ]],
    },
  },
]);

// Soft organic green coastal hills, botanical meadows & terraced San Juan foothills (eliminates blank east beige!)
const botanicalMeadowsGeoJSON = fc([
  // Lush San Juan · Urbiztondo inland foothills & palm gardens (east of MacArthur Highway)
  makeOrganicPatch(120.3248, 16.6564, 0.0038, 0.0030, 0.28, 0.4),
  makeOrganicPatch(120.3266, 16.6588, 0.0048, 0.0036, 0.22, 0.9),
  makeOrganicPatch(120.3282, 16.6616, 0.0050, 0.0036, -0.18, 1.7),
  makeOrganicPatch(120.3324, 16.6648, 0.0060, 0.0042, -0.20, 1.5),
  makeOrganicPatch(120.3418, 16.6708, 0.0054, 0.0038, 0.32, 2.2),
  makeOrganicPatch(120.3238, 16.6528, 0.0046, 0.0032, -0.35, 0.9),
  makeOrganicPatch(120.3302, 16.6558, 0.0056, 0.0040, 0.14, 2.5),
  // San Fernando valley meadows, Pagoda/Capitol Hill & Poro Point bluffs
  makeOrganicPatch(120.3218, 16.6298, 0.0046, 0.0028, 0.35, 0.4),
  makeOrganicPatch(120.3274, 16.6258, 0.0052, 0.0036, -0.45, 1.2),
  makeOrganicPatch(120.3198, 16.6138, 0.0036, 0.0044, -0.22, 0.9),
  makeOrganicPatch(120.3256, 16.6176, 0.0054, 0.0042, 0.15, 1.8),
  makeOrganicPatch(120.3235, 16.6015, 0.0056, 0.0045, -0.30, 0.6),
  makeOrganicPatch(120.2932, 16.6114, 0.0052, 0.0034, 0.42, 0.3),
  makeOrganicPatch(120.3186, 16.6475, 0.0062, 0.0042, -0.36, 1.1),
]);

const botanicalWoodlandsGeoJSON = fc([
  // Richer San Juan hillside tropical groves east of Urbiztondo
  makeOrganicPatch(120.3254, 16.6574, 0.0020, 0.0016, 0.32, 0.8),
  makeOrganicPatch(120.3276, 16.6596, 0.0025, 0.0019, -0.22, 1.4),
  makeOrganicPatch(120.3292, 16.6626, 0.0026, 0.0020, 0.28, 2.3),
  makeOrganicPatch(120.3342, 16.6638, 0.0028, 0.0021, -0.28, 2.0),
  makeOrganicPatch(120.3248, 16.6540, 0.0022, 0.0016, -0.30, 0.5),
  // San Fernando woodlands
  makeOrganicPatch(120.3193, 16.6144, 0.0018, 0.0021, -0.25, 1.6),
  makeOrganicPatch(120.3182, 16.6215, 0.0017, 0.0014, 0.12, 0.7),
  makeOrganicPatch(120.3266, 16.6264, 0.0026, 0.0019, -0.35, 2.1),
  makeOrganicPatch(120.2928, 16.6108, 0.0028, 0.0020, 0.36, 2.5),
]);

// Crisp zebra crosswalks at Urbiztondo Surf Town + Downtown San Fernando crossings
const crosswalksGeoJSON = fc(
  [
    [[120.32122, 16.65661], [120.32134, 16.65654]],
    [[120.32255, 16.65947], [120.32268, 16.65944]],
    [[120.32356, 16.66134], [120.32366, 16.66143]],
    [[120.31681, 16.61658], [120.31691, 16.61655]],
    [[120.31684, 16.61676], [120.31694, 16.61673]],
    [[120.31696, 16.61660], [120.31699, 16.61670]],
    [[120.31654, 16.61562], [120.31664, 16.61559]],
    [[120.31730, 16.61646], [120.31733, 16.61636]],
  ].map((coordinates) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } })),
);

const baseLayer = (id, type, sourceLayer, paint, extra = {}) => ({
  id,
  type,
  source: 'base',
  'source-layer': sourceLayer,
  paint,
  ...extra,
});

const labelLayout = (field, size = 11.5) => ({
  'text-field': ['get', field],
  'text-font': ['Noto Sans Regular'],
  'text-size': size,
});

function makeLandmarkPointsGeoJSON() {
  const list = window.VERIFIED_LANDMARKS || [];
  return fc(
    list.map((lm) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [lm.lng, lm.lat] },
      properties: {
        id: lm.id,
        name: lm.name,
        shortName: lm.shortName,
        category: lm.category,
        sundanCategory: lm.sundanCategory || 'beach',
        isSanJuan: lm.id.startsWith('sj-'),
      },
    })),
  );
}

function buildAtlasStyle(route, done, leg) {
  return {
    version: 8,
    glyphs: 'atlas://font/{fontstack}/{range}.pbf',
    light: { anchor: 'map', color: '#fffef9', position: [1.45, 58, 42], intensity: 0.48 },
    sky: {
      'sky-color': '#7fb9d8',
      'sky-horizon-blend': 0.56,
      'horizon-color': '#eef4f1',
      'horizon-fog-blend': 0.60,
      'fog-color': '#e9ede7',
      'fog-ground-blend': 0.76,
    },
    sources: {
      base: {
        type: 'vector',
        tiles: ['atlas://{z}/{x}/{y}'],
        minzoom: 10,
        maxzoom: 14,
      },
      satelliteImagery: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 18,
      },
      botanicalMeadows: { type: 'geojson', data: botanicalMeadowsGeoJSON },
      botanicalWoodlands: { type: 'geojson', data: botanicalWoodlandsGeoJSON },
      coastalBathymetry: { type: 'geojson', data: coastalBathymetryGeoJSON },
      crosswalks: { type: 'geojson', data: crosswalksGeoJSON },
      landmarkPoints: { type: 'geojson', data: makeLandmarkPointsGeoJSON() },
      route: { type: 'geojson', data: route },
      done: { type: 'geojson', data: done },
      leg: { type: 'geojson', data: leg },
    },
    layers: [
      // Warm travertine architectural maquette base
      { id: 'land', type: 'background', paint: { 'background-color': '#e6e4dd' } },

      // Optional Satellite 3D Hybrid imagery (off by default -> 100% offline until toggled!)
      {
        id: 'satellite-imagery',
        type: 'raster',
        source: 'satelliteImagery',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 1.0, 'raster-fade-duration': 220, 'raster-saturation': -0.04, 'raster-contrast': 0.05 },
      },

      // Soft organic green coastal hills, botanical meadows & woodlands
      { id: 'botanical-meadows', type: 'fill', source: 'botanicalMeadows', paint: { 'fill-color': '#c7d8b4', 'fill-opacity': 0.56 } },
      { id: 'botanical-woodlands', type: 'fill', source: 'botanicalWoodlands', paint: { 'fill-color': '#97b785', 'fill-opacity': 0.52 } },

      // Real OSM landcover & urban blocks
      baseLayer('farmland', 'fill', 'landcover', { 'fill-color': '#c8d6b2', 'fill-opacity': 0.72 }, { filter: ['==', ['get', 'class'], 'farmland'] }),
      baseLayer('woods', 'fill', 'landcover', { 'fill-color': '#95b384', 'fill-opacity': 0.82 }, { filter: ['==', ['get', 'class'], 'wood'] }),
      baseLayer('civic-greens', 'fill', 'landuse', { 'fill-color': '#bacaa7', 'fill-opacity': 0.56 }, { filter: ['in', ['get', 'class'], ['literal', ['cemetery', 'military']]] }),
      baseLayer('urban-commercial', 'fill', 'landuse', { 'fill-color': '#f2f0e9', 'fill-outline-color': '#dbd8ce', 'fill-opacity': 0.90 }, { filter: ['in', ['get', 'class'], ['literal', ['commercial', 'retail', 'industrial', 'residential', 'bus_station', 'garages']]] }),
      baseLayer('campus-grounds', 'fill', 'landuse', { 'fill-color': '#dde4d5', 'fill-outline-color': '#c4ceb9', 'fill-opacity': 0.84 }, { filter: ['in', ['get', 'class'], ['literal', ['school', 'college', 'university', 'hospital', 'kindergarten']]] }),
      baseLayer('beaches', 'fill', 'landcover', { 'fill-color': '#f5ecd3', 'fill-outline-color': '#e1d1a6', 'fill-opacity': 0.98 }, { filter: ['==', ['get', 'class'], 'sand'] }),
      baseLayer('grass-parks', 'fill', 'landcover', { 'fill-color': '#b5cea0', 'fill-outline-color': '#9eb989' }, { filter: ['==', ['get', 'class'], 'grass'] }),
      baseLayer('parks', 'fill', 'park', { 'fill-color': '#a4c18e', 'fill-opacity': 0.88 }),
      baseLayer('pitches', 'fill', 'landuse', { 'fill-color': '#8fb17b', 'fill-outline-color': '#c3d8b2', 'fill-opacity': 0.90 }, { filter: ['in', ['get', 'class'], ['literal', ['pitch', 'playground', 'track']]] }),

      // 3-Tier Architectural Coastal Sea: Deep Azure -> Turquoise Reef Shelf -> Crystal Swash -> Crisp Shoreline
      baseLayer('sea', 'fill', 'water', { 'fill-color': '#569bb6' }),
      {
        id: 'sea-reef-shelf',
        type: 'fill',
        source: 'coastalBathymetry',
        filter: ['==', ['get', 'band'], 'reef'],
        paint: { 'fill-color': '#71bccc', 'fill-opacity': 0.58 },
      },
      {
        id: 'sea-swash-foam',
        type: 'fill',
        source: 'coastalBathymetry',
        filter: ['==', ['get', 'band'], 'swash'],
        paint: { 'fill-color': '#9ddce2', 'fill-opacity': 0.62 },
      },
      baseLayer('sea-shallow-rim', 'line', 'water', {
        'line-color': '#90cddb',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.0, 14, 7.0, 17, 14.0],
        'line-opacity': 0.62,
      }),
      baseLayer('sea-shoreline', 'line', 'water', {
        'line-color': '#f3fbfc',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.4, 15, 2.5, 18, 3.4],
        'line-opacity': 0.92,
      }),
      baseLayer('rivers', 'line', 'waterway', {
        'line-color': '#6cb0c7',
        'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 10, 1.3, 14, 3.6, 17, 8.2],
      }, { layout: { 'line-cap': 'round', 'line-join': 'round' } }),

      // Crisp architectural concrete sidewalks & slate asphalt road hierarchy
      baseLayer('roads-sidewalk-minor', 'line', 'transportation', {
        'line-color': '#f4f2eb',
        'line-width': ['interpolate', ['exponential', 1.55], ['zoom'], 13.2, 1.4, 15, ['match', ['get', 'class'], ['service', 'path', 'track'], 2.5, 5.6], 17, ['match', ['get', 'class'], ['service', 'path', 'track'], 5.6, 13.0], 19, ['match', ['get', 'class'], ['service', 'path', 'track'], 12.6, 28.0]],
      }, {
        minzoom: 13.2,
        filter: ['all', ['==', ['geometry-type'], 'LineString'], ['!', ['in', ['get', 'class'], ['literal', ['trunk', 'primary', 'secondary', 'tertiary', 'motorway', 'pier']]]]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      }),
      baseLayer('roads-sidewalk-major', 'line', 'transportation', {
        'line-color': '#faf9f5',
        'line-width': ['interpolate', ['exponential', 1.55], ['zoom'], 10, ['match', ['get', 'class'], ['trunk', 'primary', 'motorway'], 3.6, ['secondary'], 2.5, 1.5], 14, ['match', ['get', 'class'], ['trunk', 'primary', 'motorway'], 9.6, ['secondary'], 7.4, 5.8], 16, ['match', ['get', 'class'], ['trunk', 'primary', 'motorway'], 21.4, ['secondary'], 16.6, 13.2], 19, ['match', ['get', 'class'], ['trunk', 'primary', 'motorway'], 51.0, ['secondary'], 39.5, 32.0]],
      }, {
        filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'class'], ['literal', ['trunk', 'primary', 'secondary', 'tertiary', 'motorway']]]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
      }),
      baseLayer('roads-bridge-parapet', 'line', 'transportation', {
        'line-color': '#ffffff',
        'line-width': ['interpolate', ['exponential', 1.55], ['zoom'], 12, 3.0, 15, 11.5, 18, 32.0],
      }, { filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'brunnel'], 'bridge']], layout: { 'line-cap': 'butt', 'line-join': 'miter' } }),
      baseLayer('roads-surface-path', 'line', 'transportation', {
        'line-color': '#d2d4cc',
        'line-dasharray': [2.2, 1.4],
        'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 14.0, 0.7, 16, 2.1, 19, 6.2],
      }, { minzoom: 14.0, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'class'], ['literal', ['path', 'track']]]], layout: { 'line-cap': 'round', 'line-join': 'round' } }),
      baseLayer('roads-surface-service', 'line', 'transportation', {
        'line-color': '#c2c7ca',
        'line-width': ['interpolate', ['exponential', 1.55], ['zoom'], 13.8, 0.85, 15.5, 2.3, 17, 4.8, 19, 10.5],
      }, { minzoom: 13.8, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'class'], 'service']], layout: { 'line-cap': 'round', 'line-join': 'round' } }),
      baseLayer('roads-surface-minor', 'line', 'transportation', {
        'line-color': '#adb5ba',
        'line-width': ['interpolate', ['exponential', 1.55], ['zoom'], 12.8, 0.9, 14, 2.4, 16, 5.5, 19, 18.2],
      }, { minzoom: 12.8, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['!', ['in', ['get', 'class'], ['literal', ['trunk', 'primary', 'secondary', 'tertiary', 'motorway', 'pier', 'service', 'path', 'track']]]]], layout: { 'line-cap': 'round', 'line-join': 'round' } }),
      baseLayer('roads-surface-tertiary', 'line', 'transportation', {
        'line-color': '#7c8995',
        'line-width': ['interpolate', ['exponential', 1.55], ['zoom'], 11.2, 1.0, 14, 3.8, 16, 9.0, 19, 23.0],
      }, { minzoom: 11.2, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'class'], 'tertiary']], layout: { 'line-cap': 'round', 'line-join': 'round' } }),
      baseLayer('roads-surface-secondary', 'line', 'transportation', {
        'line-color': '#5d6b78',
        'line-width': ['interpolate', ['exponential', 1.55], ['zoom'], 10, 1.6, 14, 5.2, 16, 11.8, 19, 29.0],
      }, { filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'class'], 'secondary']], layout: { 'line-cap': 'round', 'line-join': 'round' } }),
      baseLayer('roads-surface-major', 'line', 'transportation', {
        'line-color': '#45515e',
        'line-width': ['interpolate', ['exponential', 1.55], ['zoom'], 10, 2.5, 14, 7.0, 16, 15.8, 19, 39.0],
      }, { filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'class'], ['literal', ['trunk', 'primary', 'motorway']]]], layout: { 'line-cap': 'round', 'line-join': 'round' } }),
      baseLayer('roads-center-secondary', 'line', 'transportation', {
        'line-color': '#f5f4ee',
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 14.2, 0.38, 16, 0.78],
        'line-dasharray': [2.8, 2.8],
        'line-width': ['interpolate', ['linear'], ['zoom'], 14.2, 0.65, 17, 1.35],
      }, { minzoom: 14.2, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary']]]], layout: { 'line-cap': 'butt', 'line-join': 'round' } }),
      baseLayer('roads-center-major', 'line', 'transportation', {
        'line-color': '#f0c44d',
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 0.48, 15.5, 0.90],
        'line-dasharray': [3.4, 2.2],
        'line-width': ['interpolate', ['linear'], ['zoom'], 12.5, 0.75, 16, 1.65, 19, 3.0],
      }, { minzoom: 12.5, filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'class'], ['literal', ['trunk', 'primary', 'motorway']]]], layout: { 'line-cap': 'butt', 'line-join': 'round' } }),
      {
        id: 'roads-crosswalks',
        type: 'line',
        source: 'crosswalks',
        minzoom: 16.2,
        layout: { 'line-cap': 'butt' },
        paint: {
          'line-color': '#f9f8f4',
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 16.2, 0.0, 16.9, 0.85],
          'line-width': ['interpolate', ['linear'], ['zoom'], 16.2, 4.0, 18.2, 8.5],
          'line-dasharray': [0.45, 0.45],
        },
      },

      // Neighborhood massing at mid-zoom (WebGL procedural architectural buildings take over at z14+)
      baseLayer('buildings-mid', 'fill-extrusion', 'building', {
        'fill-extrusion-color': '#eae6dc',
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 5],
        'fill-extrusion-vertical-gradient': true,
      }, { minzoom: 12.8, maxzoom: 14.0 }),

      // Curved editorial itinerary route ribbon (subtle dashed order + luminous active coral arc!)
      {
        id: 'order',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#0b6e68', 'line-width': 2.6, 'line-dasharray': [1.6, 2.3], 'line-opacity': 0.50 },
      },
      {
        id: 'done-path',
        type: 'line',
        source: 'done',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#0b8a82', 'line-width': 3.8, 'line-opacity': 0.72 },
      },
      {
        id: 'leg-glow',
        type: 'line',
        source: 'leg',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ff7847', 'line-width': 13.0, 'line-blur': 6.0, 'line-opacity': 0.34 },
      },
      {
        id: 'outline',
        type: 'line',
        source: 'leg',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7.4, 'line-opacity': 0.96 },
      },
      {
        id: 'trip',
        type: 'line',
        source: 'leg',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ff6a36', 'line-width': 4.4 },
      },

      // Custom WebGL 3D layers (buildings, landmarks, living city) inserted directly before `water-labels`
      baseLayer('water-labels', 'symbol', 'water_name', {
        'text-color': '#f1fafc',
        'text-halo-color': '#357189',
        'text-halo-width': 1.4,
      }, { minzoom: 10, layout: { ...labelLayout('name', 12), 'text-letter-spacing': 0.14 } }),

      baseLayer('place-labels', 'symbol', 'place', {
        'text-color': '#163858',
        'text-halo-color': 'rgba(252,252,249,0.95)',
        'text-halo-width': 1.8,
      }, {
        minzoom: 10.4,
        maxzoom: 15.6,
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village', 'suburb', 'quarter', 'neighbourhood']]],
        layout: { ...labelLayout('name', ['match', ['get', 'class'], 'city', 13.5, 'town', 13.0, 11.2]), 'text-max-width': 9, 'text-padding': 7 },
      }),

      baseLayer('streetnames-major', 'symbol', 'transportation_name', {
        'text-color': '#fbfaf4',
        'text-halo-color': '#323a44',
        'text-halo-width': 2.0,
      }, {
        minzoom: 13.8,
        filter: ['in', ['get', 'class'], ['literal', ['trunk', 'primary', 'secondary', 'tertiary', 'motorway']]],
        layout: { ...labelLayout('name', ['interpolate', ['linear'], ['zoom'], 13.8, 10.0, 16.5, 11.2]), 'symbol-placement': 'line', 'text-padding': 10, 'text-letter-spacing': 0.04 },
      }),

      baseLayer('streetnames-minor', 'symbol', 'transportation_name', {
        'text-color': '#263442',
        'text-halo-color': '#f9f8f4',
        'text-halo-width': 1.9,
      }, {
        minzoom: 15.2,
        filter: ['!', ['in', ['get', 'class'], ['literal', ['trunk', 'primary', 'secondary', 'tertiary', 'motorway']]]],
        layout: { ...labelLayout('name', 10.2), 'symbol-placement': 'line', 'text-padding': 10, 'text-letter-spacing': 0.03 },
      }),

      {
        id: 'landmark-dots',
        type: 'circle',
        source: 'landmarkPoints',
        minzoom: 11.5,
        maxzoom: 16.2,
        paint: {
          'circle-color': [
            'match',
            ['get', 'sundanCategory'],
            'surf', '#008c84',
            'food', '#ff6e3b',
            'stay', '#2678d0',
            'ride', '#609124',
            '#d98218',
          ],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11.5, 3.2, 15.2, 4.8],
          'circle-stroke-width': 2.0,
          'circle-stroke-color': '#ffffff',
        },
      },

      {
        id: 'landmark-labels',
        type: 'symbol',
        source: 'landmarkPoints',
        minzoom: 13.2,
        layout: {
          ...labelLayout('shortName', ['interpolate', ['linear'], ['zoom'], 13.2, 10.5, 16.5, 12.2, 18.0, 13.0]),
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
          'text-radial-offset': 1.35,
          'text-letter-spacing': 0.015,
          'symbol-sort-key': ['case', ['==', ['get', 'isSanJuan'], true], 0, 6],
          'text-max-width': 11,
          'text-padding': 14,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#102536',
          'text-halo-color': 'rgba(255,255,255,0.96)',
          'text-halo-width': 2.4,
          'text-halo-blur': 0.4,
        },
      },
    ],
  };
}

function position(s) {
  return [+s.place.longitude, +s.place.latitude];
}

function findLandmarkForStop(stop) {
  const list = window.VERIFIED_LANDMARKS || [];
  if (!stop) return null;
  const pid = Number(stop.place_id);
  return (
    list.find(
      (lm) => lm.placeId === pid || (Array.isArray(lm.extraPlaceIds) && lm.extraPlaceIds.includes(pid)),
    ) || null
  );
}

export function mapScreen(t, forPlan) {
  const stopCount = t.stops.length;
  return `<div class="map-page" id="map-page" data-atmosphere="day">
    <div class="map-space">
      <div id="map" aria-label="San Juan and La Union 3D architectural map"><div class="loading">Loading 3D La Union…</div></div>

      <!-- Floating Full-Bleed Studio Top HUD -->
      <header class="hud-top">
        <div class="hud-island hud-brand">
          <a class="hud-icon-btn" aria-label="Back to trip" href="#${forPlan ? 'plan' : 'trip'}/${t.id}">${i('ArrowLeft', 18)}</a>
          <div class="hud-trip-meta">
            <span class="hud-kicker">San Juan · La Union 3D</span>
            ${
              forPlan
                ? `<strong class="hud-trip-title">${esc(t.title)}</strong>`
                : `<select id="choose-route" class="hud-select" aria-label="Choose a trip route">${db.trips
                    .map((v) => `<option value="${v.id}" ${v.id === t.id ? 'selected' : ''}>${esc(v.title)}</option>`)
                    .join('')}</select>`
            }
          </div>
          <div class="hud-sep" aria-hidden="true"></div>
          <div class="jump-wrap">
            <button type="button" id="jump-spot-btn" class="hud-pill jump-pill" aria-expanded="false" aria-controls="jump-spot-menu">
              ${i('MapPin', 14)} <span>Explore</span> <b class="spot-count-badge" id="spot-count-badge">18</b> ${i('ChevronDown', 13)}
            </button>
            <div id="jump-spot-menu" class="hud-popover jump-spot-menu" hidden>
              <div class="jump-search-row">
                ${i('Search', 15)}
                <input type="search" id="jump-spot-query" placeholder="Search cafes, surf spots, stays…" autocomplete="off">
              </div>
              <div class="jump-cat-pills" id="jump-cat-pills" role="group" aria-label="Filter spots by category">
                <button type="button" class="jump-cat on" data-jcat="all">All</button>
                <button type="button" class="jump-cat" data-jcat="surf">Surf & Beach</button>
                <button type="button" class="jump-cat" data-jcat="food">Food & Café</button>
                <button type="button" class="jump-cat" data-jcat="stay">Stays</button>
                <button type="button" class="jump-cat" data-jcat="sf">San Fernando</button>
              </div>
              <div id="jump-spot-list" class="jump-spot-list"></div>
            </div>
          </div>
        </div>

        <div class="hud-areas" role="group" aria-label="Quick map views">
          <button type="button" class="hud-pill on" data-area="urbiztondo">Urbiztondo</button>
          <button type="button" class="hud-pill" data-area="surfbreak">Surf Break</button>
          <button type="button" class="hud-pill" data-area="sanjuan">San Juan</button>
          <button type="button" class="hud-pill" data-area="sanfernando">San Fernando</button>
        </div>

        <div class="hud-tools">
          <div class="light-pill" role="group" aria-label="Map atmosphere">
            <button type="button" data-light="day" class="on" aria-pressed="true" title="Sunlit Day">${i('Sun', 15)}</button>
            <button type="button" data-light="golden" aria-pressed="false" title="Golden Hour Sunset">${i('Sunset', 15)}</button>
            <button type="button" data-light="night" aria-pressed="false" title="Elyu Night Glow">${i('Moon', 15)}</button>
          </div>
          <button type="button" class="hud-pill tour-pill" id="tour-btn" aria-pressed="false" title="Guided 3D showcase tour of La Union">
            ${i('Sparkles', 14)} <span>Tour</span>
          </button>
          <button type="button" class="hud-pill" id="orbit-btn" aria-pressed="false" title="360-degree camera orbit">
            ${i('RotateCcw', 14)} <span>Orbit</span>
          </button>
          <div class="layers-wrap">
            <button type="button" class="hud-pill" id="layers-btn" aria-expanded="false" aria-controls="layers-menu" title="Map layers & visual toggles">
              ${i('Layers3', 14)} <span>Layers</span>
            </button>
            <div id="layers-menu" class="hud-popover layers-menu" hidden>
              <div class="layers-head"><strong>3D Map Layers</strong><small>Customize diorama</small></div>
              <label class="layer-toggle"><span>${i('Building2', 14)} 3D Buildings</span><input type="checkbox" id="lyr-buildings" checked></label>
              <label class="layer-toggle"><span>${i('Waves', 14)} Traffic, Waves & Surfers</span><input type="checkbox" id="lyr-living" checked></label>
              <label class="layer-toggle"><span>${i('Route', 14)} Trip Route & Pins</span><input type="checkbox" id="lyr-route" checked></label>
              <label class="layer-toggle"><span>${i('MapPin', 14)} Landmark Labels</span><input type="checkbox" id="lyr-labels" checked></label>
              <label class="layer-toggle"><span>${i('Layers', 14)} Satellite 3D Hybrid</span><input type="checkbox" id="lyr-sat"></label>
              <div class="layers-legend">
                <span><i class="lg-dot surf"></i>Surf</span>
                <span><i class="lg-dot food"></i>Food & Café</span>
                <span><i class="lg-dot stay"></i>Stay</span>
                <span><i class="lg-dot beach"></i>Landmark</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <!-- Floating Vertical Camera Capsule (Right Edge) -->
      <div class="hud-camera" aria-label="Map camera controls">
        <button id="zoom-plus" aria-label="Zoom in" title="Zoom in">${i('Plus', 18)}</button>
        <button id="zoom-minus" aria-label="Zoom out" title="Zoom out">${i('Minus', 18)}</button>
        <button id="turn" aria-label="Rotate compass" title="Rotate 45° (double-click to face north)">${i('Compass', 18)}</button>
        <button id="dimension" aria-pressed="false" aria-label="Toggle 3D tilt" title="Toggle 3D / Top-down">${i('Box', 17)}</button>
        <button id="overview" aria-label="Fit entire trip" title="Fit whole itinerary">${i('LocateFixed', 18)}</button>
      </div>

      <!-- Active Guided Showcase Tour Banner -->
      <div id="tour-banner" class="tour-banner" hidden aria-live="polite">
        <span class="tour-pulse"></span>
        <span id="tour-status">Guided 3D Tour</span>
        <button type="button" id="tour-next" class="tour-mini-btn">Next ${i('ChevronRight', 13)}</button>
        <button type="button" id="tour-stop" class="tour-mini-btn stop">${i('X', 13)}</button>
      </div>

      <!-- Magazine-Grade Tourist Spot Detail Inspector -->
      <aside id="spot-inspector" class="spot-inspector" hidden aria-live="polite"></aside>

      <!-- Collapsible Floating Trip Replay Deck -->
      <section class="hud-dock" id="hud-dock" aria-label="Trip itinerary playback">
        <div class="dock-progress" aria-hidden="true"><span id="dock-bar"></span></div>
        <div class="dock-head">
          <div class="dock-head-copy">
            <span class="dock-pill-tag" id="dock-day-badge">Day 1 · 1/${stopCount}</span>
            <span class="dock-mini-title" id="dock-mini-title">${esc(t.title)}</span>
          </div>
          <div class="dock-head-actions">
            <button type="button" id="dock-mini-play" class="dock-mini-btn" aria-label="Play or pause trip">${i('Play', 13)}</button>
            <button type="button" id="dock-toggle" class="dock-mini-btn" aria-expanded="true" aria-label="Minimize itinerary panel" title="Minimize / expand">${i('ChevronDown', 15)}</button>
          </div>
        </div>
        <div class="dock-body" id="dock-body">
          <div class="stop-scrubber" id="stop-scrubber" role="tablist" aria-label="Jump to stop"></div>
          <div id="stop-preview" aria-live="polite"></div>
          <div class="dock-controls">
            <button id="previous" class="dock-step-btn" aria-label="Previous stop">${i('ChevronLeft', 18)}</button>
            <button id="replay" class="btn primary dock-play-btn">${i('Play', 16)} Replay trip</button>
            <button id="next" class="dock-step-btn" aria-label="Next stop">${i('ChevronRight', 18)}</button>
          </div>
        </div>
      </section>

      <!-- Architectural Studio Telemetry & Attribution Micro-Pill -->
      <div class="hud-telemetry">
        <span class="tele-live" id="tele-coords">16.6587° N · 120.3217° E · z17.0</span>
        <span class="tele-sep">·</span>
        <span class="tele-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OSM</a> · OpenFreeMap · <a href="#about">Info</a></span>
      </div>
    </div>
  </div>`;
}

// Local 2D SVG fallback when WebGL is unavailable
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
  const colors = { ocean: '#569bb6', sand: '#f5ecd3', building: '#dfc092' };
  const paths = ['ocean', 'coast', 'sand', 'main', 'street', 'walk', 'building']
    .flatMap((kind) =>
      grouped[kind].map((g) => {
        if (kind === 'coast') {
          return `<polyline points="${points(g.coordinates)}" fill="none" stroke="#8cc2d3" stroke-width="24" stroke-linecap="round"/>`;
        }
        return g.type === 'Polygon'
          ? `<polygon points="${points(g.coordinates[0])}" fill="${colors[kind]}"/>`
          : `<polyline points="${points(g.coordinates)}" fill="none" stroke="#45515e" stroke-width="${kind === 'main' ? 12 : kind === 'walk' ? 3 : 5}" ${kind === 'walk' ? 'stroke-dasharray="4 4"' : ''}/>`;
      }),
    )
    .join('');
  const locations = stops.map(position);
  const centers = locations.map(xy);
  const xs = centers.map((a) => a[0]),
    ys = centers.map((a) => a[1]);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2,
    y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const size = Math.max(380, Math.max(...xs) - Math.min(...xs) + 170, Math.max(...ys) - Math.min(...ys) + 170);
  $('#map').innerHTML =
    `<svg role="img" aria-label="2D overview of route" width="100%" height="100%" viewBox="${x - size / 2} ${y - size / 2} ${size} ${size}" style="background:#e6e4dd;overflow:visible">
    ${paths}<polyline points="${points(locations)}" fill="none" stroke="#102c3a" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="${points(locations)}" fill="none" stroke="#ff7847" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${centers.map(([cx, cy], idx) => `<g data-point="${idx}" transform="translate(${cx} ${cy})" style="cursor:pointer"><circle r="21" fill="#006d68" stroke="white" stroke-width="4"/><text y="8" text-anchor="middle" font-size="24" font-weight="700" fill="white">${idx + 1}</text></g>`).join('')}</svg>`;
  $('.hud-camera').hidden = true;
  $('.hud-areas').hidden = true;
  $('.hud-tools').hidden = true;
  $('#jump-spot-btn').hidden = true;
  $('#tele-coords').textContent = '2D fallback · Stop order only';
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
  const pins = [];
  const host = $('#map');
  const mapPageEl = $('#map-page');

  let index = Math.max(0, stops.findIndex((s) => s.id === Number(selected)));
  let map = null;
  let cityBuildingsLayer = null;
  let landmarkLayer = null;
  let livingCityLayer = null;
  let timeout = null;
  let tourTimeout = null;
  let tourActive = false;
  let tourIdx = 0;
  let tourList = [];
  let activeSpotId = null;
  let rafId = 0;
  let lightingAnimRaf = 0;
  let autoOrbitRaf = 0;
  let autoOrbitPrevTs = 0;
  let currentWarmth = 0;
  let currentNight = 0;
  let lightingMode = 'day';
  let satelliteActive = false;
  let routeVisible = true;
  let playing = false;
  let disposed = false;
  let is3d = true;
  let activeJumpCat = 'all';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = reducedMotion ? 0 : 860;
  const isMobileGpu = Boolean(
    /Android/i.test(navigator.userAgent || '') ||
      window.matchMedia('(max-width: 760px), (pointer: coarse)').matches ||
      (Number.isFinite(navigator.hardwareConcurrency) && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4),
  );
  const isAndroid = /Android/i.test(navigator.userAgent || '');

  const emptyGeo = fc([]);
  const segment = () =>
    index > 0 && positions.length > 1
      ? {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: buildCurvedSegment(positions[index - 1], positions[index], index - 1, 16) },
        }
      : emptyGeo;
  const completedPath = () =>
    index > 0 && positions.length > 1 ? buildCurvedPath(positions.slice(0, index + 1)) : emptyGeo;

  function updateTelemetry() {
    if (!map || disposed) return;
    const el = $('#tele-coords');
    if (!el) return;
    const c = map.getCenter();
    const z = map.getZoom().toFixed(1);
    const modeTag = lightingMode === 'night' ? 'Elyu Night' : lightingMode === 'golden' ? 'Golden Hour' : 'Sunlit Day';
    el.textContent = `${c.lat.toFixed(4)}° N · ${c.lng.toFixed(4)}° E · z${z} · ${modeTag}`;
  }

  function placeLabels() {
    rafId = 0;
    if (!map || disposed || !pins.length || !routeVisible) return;
    const hostW = host.clientWidth;
    const taken = [];
    const order = [index, ...pins.map((_, k) => k).filter((k) => k !== index)];
    const computed = new Array(pins.length);
    for (const k of order) {
      const pt = map.project(positions[k]),
        radius = k === index ? 26 : 17;
      let offset = [0, -radius];
      outer: for (const distance of [radius, 36, 52, 72, 92, 112, 134]) {
        for (const angle of [0, 45, -45, 90, -90, 135, -135, 180]) {
          const a = (angle * Math.PI) / 180,
            dx = Math.round(Math.sin(a) * distance),
            dy = -Math.round(Math.cos(a) * distance);
          const x = pt.x + dx,
            y = pt.y + dy;
          if (x > hostW - 60 - radius && y < 270 + radius) continue;
          if (!taken.some((p) => Math.hypot(x - p.x, y - p.y) < radius + p.r + 3)) {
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
    if (ic && map) ic.style.transform = `rotate(${-Math.round(map.getBearing())}deg)`;
  }

  function stopAutoOrbit() {
    if (autoOrbitRaf) {
      cancelAnimationFrame(autoOrbitRaf);
      autoOrbitRaf = 0;
    }
    const btn = $('#orbit-btn');
    if (btn) {
      btn.classList.remove('on');
      btn.setAttribute('aria-pressed', 'false');
    }
  }

  function setAutoOrbit(enabled) {
    if (!enabled || !map || disposed) {
      stopAutoOrbit();
      return;
    }
    stopAutoOrbit();
    if (!is3d) {
      is3d = true;
      $('#dimension')?.classList.remove('on');
      $('#dimension')?.setAttribute('aria-pressed', 'false');
      map.easeTo({ pitch: 58, duration: 400 });
    }
    const btn = $('#orbit-btn');
    if (btn) {
      btn.classList.add('on');
      btn.setAttribute('aria-pressed', 'true');
    }
    autoOrbitPrevTs = performance.now();
    const step = (now) => {
      if (!autoOrbitRaf || disposed || !map) return;
      const dt = Math.min(0.05, Math.max(0, (now - autoOrbitPrevTs) / 1000));
      autoOrbitPrevTs = now;
      map.setBearing(map.getBearing() + dt * 9.0);
      autoOrbitRaf = requestAnimationFrame(step);
    };
    autoOrbitRaf = requestAnimationFrame(step);
  }

  function stopGuidedTour() {
    tourActive = false;
    clearTimeout(tourTimeout);
    tourTimeout = null;
    const btn = $('#tour-btn');
    if (btn) {
      btn.classList.remove('on');
      btn.setAttribute('aria-pressed', 'false');
    }
    const banner = $('#tour-banner');
    if (banner) banner.hidden = true;
  }

  function stepGuidedTour(nextIdx) {
    if (!tourActive || disposed || !tourList.length) return;
    tourIdx = ((nextIdx % tourList.length) + tourList.length) % tourList.length;
    const lm = tourList[tourIdx];
    const status = $('#tour-status');
    if (status) status.textContent = `Tour ${tourIdx + 1}/${tourList.length} · ${lm.shortName || lm.name}`;
    // Auto-switch to Night mode for San Fernando Dancing Fountain or Golden Hour for Flotsam/Kabsat!
    if (lm.id === 'sf-city-fountain' && lightingMode !== 'night') setLightingMode('night');
    else if ((lm.id === 'sj-flotsam' || lm.id === 'sj-kabsat') && lightingMode !== 'golden') setLightingMode('golden');
    else if (lm.id === 'sj-surf-point' && lightingMode !== 'day') setLightingMode('day');
    flyToLandmark(lm, true, true);
    clearTimeout(tourTimeout);
    tourTimeout = setTimeout(() => {
      if (tourActive && !disposed) stepGuidedTour(tourIdx + 1);
    }, 6200);
  }

  function startGuidedTour() {
    const order = [
      'sj-surf-point',
      'sj-surf-resort',
      'sj-gateway-arch',
      'sj-kahuna',
      'sj-el-union',
      'sj-kabsat',
      'sj-clean-beach',
      'sj-flotsam',
      'ma-cho-temple',
      'sf-city-fountain',
    ];
    const all = window.VERIFIED_LANDMARKS || [];
    tourList = order.map((id) => all.find((lm) => lm.id === id)).filter(Boolean);
    if (!tourList.length) tourList = all.filter((lm) => lm.featuredTour);
    if (!tourList.length) return;
    playing = false;
    clearTimeout(timeout);
    stopAutoOrbit();
    tourActive = true;
    const btn = $('#tour-btn');
    if (btn) {
      btn.classList.add('on');
      btn.setAttribute('aria-pressed', 'true');
    }
    const banner = $('#tour-banner');
    if (banner) banner.hidden = false;
    // Minimize bottom trip dock during guided showcase so the 3D canvas shines
    setDockCollapsed(true);
    stepGuidedTour(0);
  }

  function setDockCollapsed(collapsed) {
    const dock = $('#hud-dock');
    const btn = $('#dock-toggle');
    if (!dock) return;
    dock.classList.toggle('collapsed', collapsed);
    if (btn) {
      btn.setAttribute('aria-expanded', String(!collapsed));
      btn.innerHTML = i(collapsed ? 'ChevronUp' : 'ChevronDown', 15);
    }
  }

  function applyLightingFrame(w, n) {
    currentWarmth = w;
    currentNight = n;
    cityBuildingsLayer?.setLightingWarmth(w);
    cityBuildingsLayer?.setNightFactor(n);
    landmarkLayer?.setLightingWarmth(w);
    landmarkLayer?.setNightFactor(n);
    livingCityLayer?.setLightingWarmth(w);
    livingCityLayer?.setNightFactor(n);

    if (!map || !map.getStyle()) return;
    const mix = (d, g, ni) => lerpHex(lerpHex(d, g, w), ni, n);
    const setPaint = (id, prop, val) => {
      if (map.getLayer(id)) map.setPaintProperty(id, prop, val);
    };

    setPaint('land', 'background-color', mix('#e6e4dd', '#e3d9c5', '#0f1823'));
    setPaint('botanical-meadows', 'fill-color', mix('#c7d8b4', '#cece9e', '#13251d'));
    setPaint('botanical-woodlands', 'fill-color', mix('#97b785', '#9faa76', '#0e1f17'));
    setPaint('farmland', 'fill-color', mix('#c8d6b2', '#cdd0a4', '#14251d'));
    setPaint('woods', 'fill-color', mix('#95b384', '#9aa97a', '#0e2017'));
    setPaint('civic-greens', 'fill-color', mix('#bacaa7', '#c0c69c', '#14241c'));
    setPaint('urban-commercial', 'fill-color', mix('#f2f0e9', '#eee4d0', '#182330'));
    setPaint('urban-commercial', 'fill-outline-color', mix('#dbd8ce', '#d5c8ad', '#243447'));
    setPaint('campus-grounds', 'fill-color', mix('#dde4d5', '#ddd9c1', '#16262c'));
    setPaint('beaches', 'fill-color', mix('#f5ecd3', '#f2d9aa', '#232c37'));
    setPaint('grass-parks', 'fill-color', mix('#b5cea0', '#b9c993', '#152a20'));
    setPaint('parks', 'fill-color', mix('#a4c18e', '#a9bc82', '#12261c'));
    setPaint('pitches', 'fill-color', mix('#8fb17b', '#96ae73', '#142d20'));
    setPaint('sea', 'fill-color', mix('#569bb6', '#4d829f', '#071523'));
    setPaint('sea-reef-shelf', 'fill-color', mix('#71bccc', '#699fb3', '#0e243b'));
    setPaint('sea-swash-foam', 'fill-color', mix('#9ddce2', '#d7c3a3', '#183959'));
    setPaint('sea-shallow-rim', 'line-color', mix('#90cddb', '#a8c2bd', '#15324e'));
    setPaint('sea-shoreline', 'line-color', mix('#f3fbfc', '#f8ebd4', '#2a4d70'));
    setPaint('rivers', 'line-color', mix('#6cb0c7', '#669bb0', '#10263c'));

    setPaint('roads-sidewalk-minor', 'line-color', mix('#f4f2eb', '#ede5d2', '#253244'));
    setPaint('roads-sidewalk-major', 'line-color', mix('#faf9f5', '#f3ebd8', '#2c3a4f'));
    setPaint('roads-bridge-parapet', 'line-color', mix('#ffffff', '#faf4e4', '#465c7d'));
    setPaint('roads-surface-path', 'line-color', mix('#d2d4cc', '#cccbb9', '#242e3d'));
    setPaint('roads-surface-service', 'line-color', mix('#c2c7ca', '#bebfb9', '#253042'));
    setPaint('roads-surface-minor', 'line-color', mix('#adb5ba', '#abaeb0', '#293548'));
    setPaint('roads-surface-tertiary', 'line-color', mix('#7c8995', '#7b838d', '#243043'));
    setPaint('roads-surface-secondary', 'line-color', mix('#5d6b78', '#5d6772', '#1f2a3b'));
    setPaint('roads-surface-major', 'line-color', mix('#45515e', '#464f5b', '#172130'));
    setPaint('roads-center-secondary', 'line-color', mix('#f5f4ee', '#f2e9d6', '#607696'));
    setPaint('roads-center-major', 'line-color', mix('#f0c44d', '#f5bd45', '#f5c556'));

    setPaint('order', 'line-color', mix('#0b6e68', '#099288', '#7be3d5'));
    setPaint('done-path', 'line-color', mix('#0b8a82', '#ff9868', '#ffb085'));
    setPaint('outline', 'line-color', mix('#ffffff', '#fff7eb', '#0d2234'));

    try {
      map.setSky?.({
        'sky-color': mix('#7fb9d8', '#6080a9', '#071122'),
        'sky-horizon-blend': 0.56,
        'horizon-color': mix('#eef4f1', '#f6c289', '#162a45'),
        'horizon-fog-blend': 0.60,
        'fog-color': mix('#e9ede7', '#edd2ad', '#0c182a'),
        'fog-ground-blend': 0.76,
      });
    } catch {
      /* optional on older WebGL contexts */
    }

    const darkLabels = n >= 0.45 || satelliteActive;
    if (satelliteActive) {
      setPaint('satellite-imagery', 'raster-brightness-max', Math.max(0.46, 1.0 - n * 0.48));
    }
    setPaint('landmark-labels', 'text-color', darkLabels ? '#f7efda' : '#102536');
    setPaint('landmark-labels', 'text-halo-color', darkLabels ? 'rgba(9,16,30,0.92)' : 'rgba(255,255,255,0.97)');
    setPaint('streetnames-minor', 'text-color', darkLabels ? '#cad6ea' : '#263442');
    setPaint('streetnames-minor', 'text-halo-color', darkLabels ? '#0d1727' : '#f9f8f4');
    setPaint('place-labels', 'text-color', darkLabels ? '#d6e3f7' : '#1b354d');
    setPaint('place-labels', 'text-halo-color', darkLabels ? 'rgba(10,18,32,0.90)' : 'rgba(252,252,249,0.95)');
    setPaint('water-labels', 'text-color', darkLabels ? '#7aa4c9' : '#f1fafc');
    setPaint('water-labels', 'text-halo-color', darkLabels ? '#0a1626' : '#357189');
  }

  function setLightingMode(mode, immediate = false) {
    lightingMode = mode === 'night' ? 'night' : mode === 'golden' ? 'golden' : 'day';
    if (mapPageEl) mapPageEl.dataset.atmosphere = lightingMode;
    document.body.dataset.atmosphere = lightingMode;
    document.querySelectorAll('[data-light]').forEach((b) => {
      const active = b.dataset.light === lightingMode;
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', active);
    });
    updateTelemetry();
    const targetW = lightingMode === 'golden' ? 1.0 : 0.0;
    const targetN = lightingMode === 'night' ? 1.0 : 0.0;
    if (lightingAnimRaf) cancelAnimationFrame(lightingAnimRaf);
    lightingAnimRaf = 0;
    if (immediate || reducedMotion) {
      applyLightingFrame(targetW, targetN);
      return;
    }
    const startW = currentWarmth,
      startN = currentNight,
      startTs = performance.now();
    const tick = (now) => {
      if (disposed) return;
      const p = Math.min(1, (now - startTs) / 420);
      const ease = 1 - Math.pow(1 - p, 3);
      applyLightingFrame(startW + (targetW - startW) * ease, startN + (targetN - startN) * ease);
      if (p < 1) lightingAnimRaf = requestAnimationFrame(tick);
      else lightingAnimRaf = 0;
    };
    lightingAnimRaf = requestAnimationFrame(tick);
  }

  function openSpotInspector(lm) {
    const panel = $('#spot-inspector');
    if (!panel || !lm) return;
    activeSpotId = lm.id;
    const allLandmarks = window.VERIFIED_LANDMARKS || [];
    const matchPlaceIds = [lm.placeId, ...(Array.isArray(lm.extraPlaceIds) ? lm.extraPlaceIds : [])].filter(Boolean);
    const linkedTrips = matchPlaceIds.length
      ? db.trips.filter((tr) => tr.stops.some((s) => matchPlaceIds.includes(s.place_id)))
      : [];
    const matchedStops = linkedTrips.flatMap((tr) =>
      tr.stops
        .filter((s) => matchPlaceIds.includes(s.place_id))
        .map((s) => ({ trip: tr, stop: s })),
    );
    const verifiedCount = matchedStops.filter((x) => x.stop.price_status === 'verified').length;
    const nearbySpots = (Array.isArray(lm.nearbyIds) ? lm.nearbyIds : [])
      .map((nid) => allLandmarks.find((x) => x.id === nid))
      .filter(Boolean);

    const catKey = lm.sundanCategory || 'beach';
    const catMeta = categories[catKey];
    const heroPhoto = lm.photo || (lm.id.startsWith('sj-') ? 'assets/images/tide.jpg' : 'assets/images/sky.jpg');

    // Find next San Juan / La Union spot for effortless tour hopping
    const sjList = allLandmarks.filter((v) => v.id.startsWith('sj-'));
    const curSjIdx = sjList.findIndex((v) => v.id === lm.id);
    const nextSpot = curSjIdx >= 0 ? sjList[(curSjIdx + 1) % sjList.length] : sjList[0];

    panel.innerHTML = `
      <div class="spot-hero">
        <img src="${esc(heroPhoto)}" alt="${esc(lm.name)}" loading="eager">
        <div class="spot-hero-scrim"></div>
        <div class="spot-hero-top">
          <span class="spot-cat-pill ${esc(catKey)}">${catMeta ? i(catMeta[1], 12) + ' ' : ''}${esc(lm.category)}</span>
          <button type="button" class="spot-close-btn" id="close-spot-inspector" aria-label="Close spot details">${i('X', 16)}</button>
        </div>
        <div class="spot-hero-bottom">
          <h3>${esc(lm.name)}</h3>
          <p class="spot-hero-area">${i('MapPin', 12)} ${esc(lm.area || 'La Union')}${lm.crowdLevel ? ' · ' + esc(lm.crowdLevel) : ''}</p>
        </div>
      </div>

      <div class="spot-body">
        ${lm.tagline ? `<p class="spot-tagline">${esc(lm.tagline)}</p>` : ''}

        ${
          Array.isArray(lm.vibe) && lm.vibe.length
            ? `<div class="spot-vibes">${lm.vibe.map((v) => `<span>${esc(v)}</span>`).join('')}</div>`
            : ''
        }

        <div class="spot-bento">
          <div class="bento-tile">
            <span class="bento-k">${i('Clock3', 13)} Best Time</span>
            <strong>${esc((lm.bestTime || 'Daytime').split('(')[0].trim())}</strong>
          </div>
          <div class="bento-tile">
            <span class="bento-k">${i('Wallet', 13)} Typical Spend</span>
            <strong>${esc((lm.typicalSpend || 'Varies').split('·')[0].trim())}</strong>
          </div>
          <div class="bento-tile">
            <span class="bento-k">${i('Footprints', 13)} Access</span>
            <strong>${esc(lm.walkFromSurf || 'Walkable')}</strong>
          </div>
        </div>

        <p class="spot-summary">${esc(lm.summary || '')}</p>

        ${
          Array.isArray(lm.highlights) && lm.highlights.length
            ? `<div class="spot-section">
                <span class="spot-label">Highlights & What to Experience</span>
                <ul class="spot-highlights">${lm.highlights.map((h) => `<li>${i('Check', 13)}<span>${esc(h)}</span></li>`).join('')}</ul>
              </div>`
            : ''
        }

        ${
          lm.hours || lm.heightNote
            ? `<div class="spot-meta-strip">
                ${lm.hours ? `<span>${i('Clock3', 12)} ${esc(lm.hours)}</span>` : ''}
                ${lm.heightNote ? `<span>${i('Building2', 12)} ${esc(lm.heightNote)}</span>` : ''}
              </div>`
            : ''
        }

        ${
          lm.insiderTip
            ? `<div class="spot-tip">
                <span class="spot-tip-ico">${i('Sparkles', 15)}</span>
                <div><strong>Local Insider Tip</strong><p>${esc(lm.insiderTip)}</p></div>
              </div>`
            : ''
        }

        ${
          linkedTrips.length
            ? `<div class="spot-section spot-community">
                <div class="between">
                  <span class="spot-label">Community Trip Intel (${linkedTrips.length})</span>
                  ${verifiedCount ? `<span class="spot-verified-pill">${i('BadgeCheck', 12)} ${verifiedCount} receipt${verifiedCount > 1 ? 's' : ''}</span>` : ''}
                </div>
                <div class="spot-trip-pills">
                  ${linkedTrips
                    .map((tr) => {
                      const st = tr.stops.find((s) => matchPlaceIds.includes(s.place_id));
                      const amt = st ? costFor(st, tr.travelers, {}) : null;
                      return `<a href="#trip/${tr.id}" class="spot-trip-link"><span>${esc(tr.title)}</span>${amt !== null ? `<b>${pesos(amt)}</b>` : ''} ${i('ArrowUpRight', 12)}</a>`;
                    })
                    .join('')}
                </div>
              </div>`
            : ''
        }

        ${
          nearbySpots.length
            ? `<div class="spot-section">
                <span class="spot-label">Hop to Nearby 3D Spots</span>
                <div class="spot-nearby">
                  ${nearbySpots
                    .map(
                      (nb) =>
                        `<button type="button" class="nearby-chip" data-hop-id="${esc(nb.id)}">${esc(nb.shortName || nb.name)} ${i('ArrowRight', 12)}</button>`,
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      </div>

      <div class="spot-actions">
        <button type="button" class="spot-act-btn" id="spot-street-btn" title="Dramatic close-up 3D view">${i('Eye', 14)} Close-up</button>
        <button type="button" class="spot-act-btn" id="spot-orbit-btn" title="360-degree camera orbit">${i('RotateCcw', 14)} Orbit</button>
        ${
          linkedTrips[0]
            ? `<a href="#plan/${linkedTrips[0].id}" class="spot-act-btn primary">${i('Copy', 14)} Plan Trip</a>`
            : nextSpot
              ? `<button type="button" class="spot-act-btn primary" id="spot-next-btn">Next Spot ${i('ArrowRight', 14)}</button>`
              : ''
        }
      </div>`;

    panel.hidden = false;
    $('#close-spot-inspector').onclick = () => closeSpotInspector();
    $('#spot-street-btn').onclick = () => {
      stopGuidedTour();
      stopAutoOrbit();
      is3d = true;
      map?.flyTo({
        center: [lm.lng, lm.lat],
        zoom: 18.35,
        pitch: 62,
        bearing: (lm.bearing ?? 22) + 28,
        duration: motion ? 850 : 0,
        essential: true,
      });
    };
    $('#spot-orbit-btn').onclick = () => {
      stopGuidedTour();
      if (window.innerWidth < 960) closeSpotInspector();
      flyToLandmark(lm, false);
      setTimeout(() => setAutoOrbit(true), motion ? 650 : 50);
    };
    const nextBtn = $('#spot-next-btn');
    if (nextBtn && nextSpot) {
      nextBtn.onclick = () => flyToLandmark(nextSpot, true);
    }
    panel.querySelectorAll('[data-hop-id]').forEach((btn) => {
      btn.onclick = () => {
        stopGuidedTour();
        const target = allLandmarks.find((x) => x.id === btn.dataset.hopId);
        if (target) flyToLandmark(target, true);
      };
    });
  }

  function closeSpotInspector() {
    activeSpotId = null;
    const panel = $('#spot-inspector');
    if (panel) panel.hidden = true;
  }

  function flyToLandmark(lm, showDetails = true, fromTour = false) {
    if (!map || !lm) return;
    if (!fromTour) stopGuidedTour();
    stopAutoOrbit();
    playing = false;
    clearTimeout(timeout);
    // Offset slightly left on desktop when inspector panel is open on the right so landmark centers cleanly!
    const rightPad = showDetails && window.innerWidth >= 960 ? 340 : 0;
    map.flyTo({
      center: [lm.lng, lm.lat],
      zoom: lm.zoom || 17.7,
      pitch: is3d ? lm.pitch || 58 : 0,
      bearing: is3d ? lm.bearing ?? 22 : 0,
      padding: { top: 124, bottom: window.innerWidth < 960 ? 150 : 60, left: 20, right: rightPad },
      duration: motion ? 950 : 0,
      essential: true,
    });
    if (showDetails) openSpotInspector(lm);
  }

  function renderJumpMenu(filterText = '') {
    const listEl = $('#jump-spot-list');
    if (!listEl) return;
    const q = filterText.trim().toLowerCase();
    const full = window.VERIFIED_LANDMARKS || [];
    const sjTotal = full.filter((lm) => lm.id.startsWith('sj-')).length;
    const badge = $('#spot-count-badge');
    if (badge && sjTotal) badge.textContent = String(sjTotal);

    const all = full.filter((lm) => {
      const isSj = lm.id.startsWith('sj-');
      if (activeJumpCat === 'sf' && isSj) return false;
      if (activeJumpCat === 'surf' && (!isSj || !['surf', 'beach'].includes(lm.sundanCategory))) return false;
      if (activeJumpCat === 'food' && (!isSj || lm.sundanCategory !== 'food')) return false;
      if (activeJumpCat === 'stay' && (!isSj || lm.sundanCategory !== 'stay')) return false;
      if (!q) return true;
      return (
        lm.name.toLowerCase().includes(q) ||
        (lm.shortName || '').toLowerCase().includes(q) ||
        (lm.category || '').toLowerCase().includes(q) ||
        (lm.area || '').toLowerCase().includes(q) ||
        (lm.tagline || '').toLowerCase().includes(q)
      );
    });

    const sanJuan = all.filter((lm) => lm.id.startsWith('sj-'));
    const sanFernando = all.filter((lm) => !lm.id.startsWith('sj-')).slice(0, q || activeJumpCat === 'sf' ? 28 : 7);

    const renderItem = (lm) => {
      const cat = lm.sundanCategory || 'beach';
      const spendShort = lm.typicalSpend ? lm.typicalSpend.split('·')[0].trim() : '';
      return `<button type="button" class="jump-item ${activeSpotId === lm.id ? 'active' : ''}" data-jump-id="${esc(lm.id)}">
        <span class="jump-dot ${esc(cat)}"></span>
        <div class="jump-copy">
          <strong>${esc(lm.shortName || lm.name)}</strong>
          <small>${esc(lm.category)}${spendShort ? ' · ' + esc(spendShort) : ''}</small>
        </div>
        ${i('ChevronRight', 14)}
      </button>`;
    };

    const groupHtml = (title, items) =>
      items.length ? `<div class="jump-group-title">${title} (${items.length})</div>${items.map(renderItem).join('')}` : '';

    listEl.innerHTML =
      groupHtml('San Juan · Urbiztondo Spots', sanJuan) +
        groupHtml('San Fernando, La Union', sanFernando) ||
      '<p class="jump-empty">No matching 3D spots found.</p>';

    listEl.querySelectorAll('[data-jump-id]').forEach((btn) => {
      btn.onclick = () => {
        const lm = full.find((v) => v.id === btn.dataset.jumpId);
        $('#jump-spot-menu').hidden = true;
        $('#jump-spot-btn').setAttribute('aria-expanded', 'false');
        if (lm) flyToLandmark(lm, true);
      };
    });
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

  if ($('#choose-route')) {
    $('#choose-route').onchange = (e) => {
      if (findTrip(e.target.value)) location.hash = 'map/' + e.target.value;
    };
  }

  function update(focus = true) {
    if (disposed) return;
    const stop = stops[index];
    const amount = costFor(stop, people, quotes);
    const catKey = stop.place?.category || 'other';
    const catMeta = categories[catKey];
    const matchedLm = findLandmarkForStop(stop);

    const badge = $('#dock-day-badge');
    if (badge) badge.textContent = `Day ${stop.day_no} · ${index + 1}/${stops.length}`;
    const miniTitle = $('#dock-mini-title');
    if (miniTitle) miniTitle.textContent = stop.title;

    $('#stop-preview').innerHTML = `
      <div class="between stop-row-top">
        <span class="tag ${esc(catKey)}">${catMeta ? i(catMeta[1], 12) + ' ' + catMeta[0] : ''} · ${people} pax</span>
        <strong class="stop-price">${pesos(amount)}</strong>
      </div>
      <div class="between stop-row-main">
        <div class="stop-title-wrap">
          <h2>${esc(stop.title)}</h2>
          <p>${esc(stop.place.name)} · ${amount === null ? 'Check rate' : 'Group cost'}</p>
        </div>
        <div class="row dock-links">
          ${matchedLm ? `<button type="button" class="dock-spot-btn" id="open-stop-spot">${i('Info', 13)} Details</button>` : ''}
          <a class="text-link dock-link" href="#${plan ? 'plan' : 'trip'}/${t.id}">${plan ? 'Plan' : 'Trip'} ${i('ChevronRight', 13)}</a>
        </div>
      </div>`;

    const spotBtn = $('#open-stop-spot');
    if (spotBtn && matchedLm) {
      spotBtn.onclick = () => openSpotInspector(matchedLm);
    }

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
      ? i('Pause', 16) + ' Pause'
      : i('Play', 16) + (index === 0 || index === stops.length - 1 ? ' Replay trip' : ' Continue');
    const miniPlay = $('#dock-mini-play');
    if (miniPlay) miniPlay.innerHTML = i(playing ? 'Pause' : 'Play', 13);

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
      placeLabels();
    }

    if (map && focus) {
      stopGuidedTour();
      stopAutoOrbit();
      const lm = findLandmarkForStop(stop);
      map.easeTo({
        center: positions[index],
        zoom: lm?.zoom || 17.6,
        pitch: is3d ? 58 : 0,
        bearing: is3d ? (lm?.bearing ?? 22) : 0,
        padding: { top: 124, bottom: window.innerWidth < 960 ? 180 : 60, left: 20, right: 20 },
        duration: motion,
        essential: true,
      });
    }
  }

  function choose(k) {
    stopGuidedTour();
    playing = false;
    clearTimeout(timeout);
    closeSpotInspector();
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
    }, 2900);
  }

  function togglePlayback() {
    stopGuidedTour();
    if (playing) {
      playing = false;
      clearTimeout(timeout);
      update(false);
      return;
    }
    closeSpotInspector();
    if (index === stops.length - 1) index = 0;
    playing = true;
    advance();
  }

  // Swipe left/right on stop preview card
  const previewEl = $('#stop-preview');
  let touchStartX = null,
    touchStartY = null;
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
  $('#replay').onclick = togglePlayback;
  $('#dock-mini-play').onclick = togglePlayback;
  $('#dock-toggle').onclick = () => {
    const dock = $('#hud-dock');
    setDockCollapsed(!dock.classList.contains('collapsed'));
  };

  document.querySelectorAll('[data-light]').forEach((btn) => {
    btn.onclick = () => setLightingMode(btn.dataset.light);
  });

  renderScrubber();
  update(false);

  async function mount() {
    try {
      const ml = await loadEngine();
      if (disposed) return;
      ensureAtlasProtocol(ml);
      host.innerHTML = '';

      const route = positions.length > 1 ? buildCurvedPath(positions) : emptyGeo;

      map = new ml.Map({
        container: host,
        antialias: !isMobileGpu,
        fadeDuration: isAndroid ? 120 : 220,
        style: buildAtlasStyle(route, completedPath(), segment()),
        center: [120.32165, 16.65865],
        zoom: 17.05,
        bearing: 24,
        pitch: 58,
        minZoom: 11.2,
        maxZoom: 19.0,
        maxPitch: 62,
        maxBounds: [
          [120.255, 16.54],
          [120.445, 16.685],
        ],
        attributionControl: false,
      });

      if (isMobileGpu && typeof map.setPixelRatio === 'function') {
        map.setPixelRatio(Math.min(window.devicePixelRatio || 1, isAndroid ? 1.15 : 1.4));
      }

      cityBuildingsLayer = window.createCityBuildingsLayer({
        id: 'sundan-3d-buildings',
        tiles: window.SUNDAN_TILES,
        minZoom: 14.0,
        lowGpu: isMobileGpu,
        isAndroid,
      });
      landmarkLayer = window.createLandmarkLayer({
        id: 'sundan-3d-landmarks',
        visible: true,
        meshHitDepth: cityBuildingsLayer.meshHitDepth,
        lowGpu: isMobileGpu,
        isAndroid,
      });
      livingCityLayer =
        typeof window.createLivingCityLayer === 'function'
          ? window.createLivingCityLayer({
              id: 'sundan-3d-living',
              visible: true,
              densityScale: isAndroid ? 0.35 : isMobileGpu ? 0.55 : 1.0,
              lowGpu: isMobileGpu,
              isAndroid,
            })
          : null;

      map.on('style.load', () => {
        if (disposed) return;
        if (cityBuildingsLayer.isSupported() && !map.getLayer('sundan-3d-buildings')) {
          map.addLayer(cityBuildingsLayer, 'water-labels');
        }
        if (!map.getLayer('sundan-3d-landmarks')) {
          map.addLayer(landmarkLayer, 'water-labels');
        }
        if (livingCityLayer && !map.getLayer('sundan-3d-living')) {
          map.addLayer(livingCityLayer, 'water-labels');
        }
        setLightingMode(lightingMode, true);
        cityBuildingsLayer.startBackgroundIndexing(() => {
          if (disposed) return;
          if (livingCityLayer && typeof livingCityLayer.setFoliageObstacleTest === 'function') {
            livingCityLayer.setFoliageObstacleTest((lng, lat) => {
              const m = cityBuildingsLayer.matchPointSync(lng, lat);
              return m.status === 'inside_footprint' || (m.nearestDistM !== null && m.nearestDistM < 4.0);
            });
          }
        });
      });

      const fit = (duration = motion) => {
        stopGuidedTour();
        stopAutoOrbit();
        const padBottom = window.innerWidth < 960 ? 190 : 84;
        const padLeft = window.innerWidth >= 960 ? 380 : 40;
        const bounds = positions.reduce((b, p) => b.extend(p), new ml.LngLatBounds(positions[0], positions[0]));
        if (positions.some(([lng, lat]) => lng !== positions[0][0] || lat !== positions[0][1])) {
          map.fitBounds(bounds, {
            maxZoom: 17.15,
            padding: { top: 132, bottom: padBottom, left: padLeft, right: 64 },
            bearing: is3d ? 24 : 0,
            pitch: is3d ? 56 : 0,
            duration,
          });
        } else {
          map.easeTo({ center: positions[0], zoom: 17.4, pitch: is3d ? 56 : 0, duration });
        }
      };

      // Quick area camera presets
      const areaViews = {
        urbiztondo: { center: [120.32165, 16.65855], zoom: 17.05, pitch: 58, bearing: 24 },
        surfbreak: { center: [120.32085, 16.65810], zoom: 17.65, pitch: 60, bearing: 38 },
        sanjuan: { center: [120.3268, 16.6626], zoom: 15.15, pitch: 52, bearing: 18 },
        sanfernando: { center: [120.3172, 16.61645], zoom: 17.35, pitch: 58, bearing: -24 },
      };
      document.querySelectorAll('[data-area]').forEach((btn) => {
        btn.onclick = () => {
          stopGuidedTour();
          stopAutoOrbit();
          closeSpotInspector();
          document.querySelectorAll('[data-area]').forEach((b) => b.classList.toggle('on', b === btn));
          const view = areaViews[btn.dataset.area];
          if (view) {
            map.flyTo({
              ...view,
              pitch: is3d ? view.pitch : 0,
              bearing: is3d ? view.bearing : 0,
              padding: { top: 64, bottom: 70, left: 20, right: 20 },
              duration: motion ? 1100 : 0,
            });
          }
        };
      });

      // Explore Spots searchable menu + category filters
      renderJumpMenu('');
      $('#jump-spot-btn').onclick = (e) => {
        e.stopPropagation();
        const menu = $('#jump-spot-menu');
        $('#layers-menu').hidden = true;
        $('#layers-btn').setAttribute('aria-expanded', 'false');
        const nextOpen = menu.hidden;
        menu.hidden = !nextOpen;
        $('#jump-spot-btn').setAttribute('aria-expanded', String(nextOpen));
        if (nextOpen) $('#jump-spot-query').focus();
      };
      $('#jump-spot-query').oninput = (e) => renderJumpMenu(e.target.value);
      $('#jump-cat-pills').querySelectorAll('[data-jcat]').forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          activeJumpCat = btn.dataset.jcat;
          $('#jump-cat-pills').querySelectorAll('[data-jcat]').forEach((b) => b.classList.toggle('on', b === btn));
          renderJumpMenu($('#jump-spot-query').value);
        };
      });

      // Layers & Visuals Popover
      $('#layers-btn').onclick = (e) => {
        e.stopPropagation();
        const menu = $('#layers-menu');
        $('#jump-spot-menu').hidden = true;
        $('#jump-spot-btn').setAttribute('aria-expanded', 'false');
        const nextOpen = menu.hidden;
        menu.hidden = !nextOpen;
        $('#layers-btn').setAttribute('aria-expanded', String(nextOpen));
      };
      $('#lyr-buildings').onchange = (e) => {
        const show = e.target.checked;
        if (map.getLayer('sundan-3d-buildings')) {
          map.setLayoutProperty('sundan-3d-buildings', 'visibility', show ? 'visible' : 'none');
        }
        if (map.getLayer('buildings-mid')) {
          map.setLayoutProperty('buildings-mid', 'visibility', show ? 'visible' : 'none');
        }
      };
      $('#lyr-living').onchange = (e) => {
        const show = e.target.checked;
        livingCityLayer?.setVisible?.(show);
        if (map.getLayer('sundan-3d-living')) {
          map.setLayoutProperty('sundan-3d-living', 'visibility', show ? 'visible' : 'none');
        }
      };
      $('#lyr-route').onchange = (e) => {
        routeVisible = e.target.checked;
        const vis = routeVisible ? 'visible' : 'none';
        for (const id of ['order', 'done-path', 'leg-glow', 'outline', 'trip']) {
          if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
        }
        markers.forEach((m) => (m.hidden = !routeVisible));
        if (routeVisible) placeLabels();
      };
      $('#lyr-labels').onchange = (e) => {
        const vis = e.target.checked ? 'visible' : 'none';
        for (const id of ['landmark-labels', 'landmark-dots']) {
          if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
        }
      };
      $('#lyr-sat').onchange = (e) => {
        satelliteActive = e.target.checked;
        if (map.getLayer('satellite-imagery')) {
          map.setLayoutProperty('satellite-imagery', 'visibility', satelliteActive ? 'visible' : 'none');
        }
        applyLightingFrame(currentWarmth, currentNight);
      };

      // Guided Showcase Tour & Orbit
      $('#tour-btn').onclick = () => (tourActive ? stopGuidedTour() : startGuidedTour());
      $('#tour-next').onclick = () => stepGuidedTour(tourIdx + 1);
      $('#tour-stop').onclick = () => stopGuidedTour();
      $('#orbit-btn').onclick = () => {
        stopGuidedTour();
        setAutoOrbit(!autoOrbitRaf);
      };

      // Right Camera Controls Capsule
      $('#zoom-plus').onclick = () => map.zoomIn({ duration: motion ? 280 : 0 });
      $('#zoom-minus').onclick = () => map.zoomOut({ duration: motion ? 280 : 0 });
      $('#turn').onclick = () => {
        stopAutoOrbit();
        map.rotateTo(map.getBearing() + 45, { duration: motion ? 420 : 0 });
      };
      $('#turn').ondblclick = () => {
        stopAutoOrbit();
        map.rotateTo(0, { duration: motion ? 420 : 0 });
      };
      $('#dimension').onclick = () => {
        stopAutoOrbit();
        is3d = !is3d;
        const btn = $('#dimension');
        btn.classList.toggle('on', !is3d);
        btn.setAttribute('aria-pressed', String(!is3d));
        map.easeTo({ pitch: is3d ? 58 : 0, bearing: is3d ? 24 : 0, duration: motion });
      };
      $('#overview').onclick = () => fit();

      // Hover cursor affordance on interactive 3D landmark labels
      for (const lid of ['landmark-labels', 'landmark-dots']) {
        map.on('mouseenter', lid, () => (map.getCanvas().style.cursor = 'pointer'));
        map.on('mouseleave', lid, () => (map.getCanvas().style.cursor = ''));
      }

      map.on('movestart', () => livingCityLayer?.setInteracting?.(true));
      map.on('dragstart', () => {
        stopAutoOrbit();
        stopGuidedTour();
      });
      map.on('pitchstart', stopAutoOrbit);
      map.on('move', () => {
        scheduleLabels();
        syncCompass();
      });
      map.on('moveend', () => {
        livingCityLayer?.setInteracting?.(false);
        placeLabels();
        syncCompass();
        updateTelemetry();
      });

      // Click any 3D tourist landmark, label, or procedural 3D building
      map.on('click', (e) => {
        $('#jump-spot-menu').hidden = true;
        $('#jump-spot-btn').setAttribute('aria-expanded', 'false');
        $('#layers-menu').hidden = true;
        $('#layers-btn').setAttribute('aria-expanded', 'false');

        const labelHits = map.queryRenderedFeatures(e.point, { layers: ['landmark-labels', 'landmark-dots'] });
        if (labelHits.length) {
          const id = labelHits[0].properties?.id;
          const lm = (window.VERIFIED_LANDMARKS || []).find((v) => v.id === id);
          if (lm) {
            flyToLandmark(lm, true);
            return;
          }
        }
        const hitLm = landmarkLayer?.pickLandmarkAtPoint(e.point);
        if (hitLm) {
          flyToLandmark(hitLm, true);
          return;
        }
        const bHit = cityBuildingsLayer?.pickBuildingAtPoint(e.point, e.lngLat);
        cityBuildingsLayer?.setSelectedBuilding(bHit ? bHit.id : null, { soft: true });
        closeSpotInspector();
      });

      map.on('load', () => {
        if (disposed) return;
        if (positions.length > 1) {
          map.getSource('leg')?.setData(segment());
          map.getSource('done')?.setData(completedPath());
        }
        placeLabels();
        syncCompass();
        updateTelemetry();
      });

      positions.forEach((pos, k) => {
        const el = document.createElement('button');
        const catKey = stops[k].place?.category || 'other';
        el.className = `route-pin ${catKey}`;
        el.setAttribute('aria-label', `Stop ${k + 1} · ${stops[k].place.name}`);
        el.onclick = (ev) => {
          ev.stopPropagation();
          choose(k);
        };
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
        const data = await loadArea();
        if (!disposed) {
          flatMap(data, stops, choose);
          update(false);
        }
      } catch {
        if (!disposed) {
          host.innerHTML = '<div class="empty">Map data unavailable. Use the stop list below.</div>';
          $('.hud-camera').hidden = true;
          $('.hud-areas').hidden = true;
          $('.hud-tools').hidden = true;
        }
      }
    }
  }

  const onKeyDown = (e) => {
    const tag = e.target?.tagName;
    if (e.key === 'Escape') {
      if (!$('#layers-menu').hidden) {
        $('#layers-menu').hidden = true;
        $('#layers-btn')?.setAttribute('aria-expanded', 'false');
      } else if (!$('#jump-spot-menu').hidden) {
        $('#jump-spot-menu').hidden = true;
        $('#jump-spot-btn')?.setAttribute('aria-expanded', 'false');
      } else if (tourActive) {
        stopGuidedTour();
      } else {
        closeSpotInspector();
      }
      return;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowRight' && index < stops.length - 1) choose(index + 1);
    else if (e.key === 'ArrowLeft' && index > 0) choose(index - 1);
  };
  document.addEventListener('keydown', onKeyDown);

  mount();

  return () => {
    disposed = true;
    delete document.body.dataset.atmosphere;
    document.removeEventListener('keydown', onKeyDown);
    stopGuidedTour();
    stopAutoOrbit();
    cancelAnimationFrame(rafId);
    cancelAnimationFrame(lightingAnimRaf);
    clearTimeout(timeout);
    livingCityLayer?.setPaused?.(true);
    map?.remove();
  };
}
