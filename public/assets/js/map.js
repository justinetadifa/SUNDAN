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
      // Load offline OpenMapTiles vector tiles + WebGL 3D architectural buildings, landmarks, San Juan spots & living simulation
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

// Soft coastal green relief contours beneath real OSM urban blocks, beaches, sea & roads (San Juan + San Fernando)
const botanicalMeadowsGeoJSON = fc([
  // San Juan · Urbiztondo & Poblacion coastal hills and greenbelts
  makeOrganicPatch(120.3268, 16.6584, 0.0046, 0.0034, 0.25, 0.7),
  makeOrganicPatch(120.3324, 16.6645, 0.0058, 0.0040, -0.20, 1.5),
  makeOrganicPatch(120.3418, 16.6708, 0.0052, 0.0036, 0.32, 2.2),
  makeOrganicPatch(120.3248, 16.6524, 0.0044, 0.0030, -0.35, 0.9),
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
  makeOrganicPatch(120.3282, 16.6578, 0.0022, 0.0017, 0.35, 1.1),
  makeOrganicPatch(120.3342, 16.6638, 0.0028, 0.0021, -0.28, 2.0),
  makeOrganicPatch(120.3193, 16.6144, 0.0018, 0.0021, -0.25, 1.6),
  makeOrganicPatch(120.3182, 16.6215, 0.0017, 0.0014, 0.12, 0.7),
  makeOrganicPatch(120.3266, 16.6264, 0.0026, 0.0019, -0.35, 2.1),
  makeOrganicPatch(120.2928, 16.6108, 0.0028, 0.0020, 0.36, 2.5),
]);

// Crisp zebra crosswalks at Urbiztondo Surf Town + Downtown San Fernando crossings
const crosswalksGeoJSON = fc(
  [
    // Urbiztondo Surf Town MacArthur Hwy crossings
    [[120.32122, 16.65661], [120.32134, 16.65654]],
    [[120.32255, 16.65947], [120.32268, 16.65944]],
    [[120.32356, 16.66134], [120.32366, 16.66143]],
    // San Fernando Downtown (City Hall / City Fountain / Plaza)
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
      'sky-color': '#87bed9',
      'sky-horizon-blend': 0.58,
      'horizon-color': '#edf2ee',
      'horizon-fog-blend': 0.62,
      'fog-color': '#e8ece6',
      'fog-ground-blend': 0.78,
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
      crosswalks: { type: 'geojson', data: crosswalksGeoJSON },
      landmarkPoints: { type: 'geojson', data: makeLandmarkPointsGeoJSON() },
      route: { type: 'geojson', data: route },
      done: { type: 'geojson', data: done },
      leg: { type: 'geojson', data: leg },
    },
    layers: [
      // Warm travertine architectural maquette base (matching sfcelerate-bizstart)
      { id: 'land', type: 'background', paint: { 'background-color': '#e6e4dd' } },

      // Optional Satellite 3D Hybrid imagery (off by default -> 100% offline until toggled!)
      {
        id: 'satellite-imagery',
        type: 'raster',
        source: 'satelliteImagery',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 1.0, 'raster-fade-duration': 220, 'raster-saturation': -0.04, 'raster-contrast': 0.05 },
      },

      // Soft organic green coastal hills & woodlands
      { id: 'botanical-meadows', type: 'fill', source: 'botanicalMeadows', paint: { 'fill-color': '#cad7b8', 'fill-opacity': 0.42 } },
      { id: 'botanical-woodlands', type: 'fill', source: 'botanicalWoodlands', paint: { 'fill-color': '#9eb88c', 'fill-opacity': 0.40 } },

      // Real OSM landcover & urban blocks
      baseLayer('farmland', 'fill', 'landcover', { 'fill-color': '#c8d6b2', 'fill-opacity': 0.72 }, { filter: ['==', ['get', 'class'], 'farmland'] }),
      baseLayer('woods', 'fill', 'landcover', { 'fill-color': '#95b384', 'fill-opacity': 0.82 }, { filter: ['==', ['get', 'class'], 'wood'] }),
      baseLayer('civic-greens', 'fill', 'landuse', { 'fill-color': '#bacaa7', 'fill-opacity': 0.56 }, { filter: ['in', ['get', 'class'], ['literal', ['cemetery', 'military']]] }),
      baseLayer('urban-commercial', 'fill', 'landuse', { 'fill-color': '#f2f0e9', 'fill-outline-color': '#dbd8ce', 'fill-opacity': 0.92 }, { filter: ['in', ['get', 'class'], ['literal', ['commercial', 'retail', 'industrial', 'residential', 'bus_station', 'garages']]] }),
      baseLayer('campus-grounds', 'fill', 'landuse', { 'fill-color': '#dde4d5', 'fill-outline-color': '#c4ceb9', 'fill-opacity': 0.84 }, { filter: ['in', ['get', 'class'], ['literal', ['school', 'college', 'university', 'hospital', 'kindergarten']]] }),
      baseLayer('beaches', 'fill', 'landcover', { 'fill-color': '#f3ead0', 'fill-outline-color': '#dfd2ab', 'fill-opacity': 0.96 }, { filter: ['==', ['get', 'class'], 'sand'] }),
      baseLayer('grass-parks', 'fill', 'landcover', { 'fill-color': '#b5cea0', 'fill-outline-color': '#9eb989' }, { filter: ['==', ['get', 'class'], 'grass'] }),
      baseLayer('parks', 'fill', 'park', { 'fill-color': '#a4c18e', 'fill-opacity': 0.88 }),
      baseLayer('pitches', 'fill', 'landuse', { 'fill-color': '#8fb17b', 'fill-outline-color': '#c3d8b2', 'fill-opacity': 0.90 }, { filter: ['in', ['get', 'class'], ['literal', ['pitch', 'playground', 'track']]] }),

      // Architectural marine cerulean-slate sea, shallow shelf, crisp shoreline & rivers
      baseLayer('sea', 'fill', 'water', { 'fill-color': '#64a4bc' }),
      baseLayer('sea-shallow-rim', 'line', 'water', {
        'line-color': '#8cc2d3',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.0, 14, 6.2, 17, 12.0],
        'line-opacity': 0.68,
      }),
      baseLayer('sea-shoreline', 'line', 'water', {
        'line-color': '#eef6f7',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.4, 15, 2.4, 18, 3.2],
        'line-opacity': 0.92,
      }),
      baseLayer('rivers', 'line', 'waterway', {
        'line-color': '#72afc4',
        'line-width': ['interpolate', ['exponential', 1.4], ['zoom'], 10, 1.3, 14, 3.6, 17, 8.2],
      }, { layout: { 'line-cap': 'round', 'line-join': 'round' } }),

      // Crisp architectural concrete sidewalks & slate asphalt road hierarchy (exact sfcelerate-bizstart craft!)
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

      // SUNDAN visit-order itinerary route (dotted = visit order only; active leg highlighted in SUNDAN sunset!)
      {
        id: 'order',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#006d68', 'line-width': 3.2, 'line-dasharray': [2, 1.7], 'line-opacity': 0.82 },
      },
      {
        id: 'done-path',
        type: 'line',
        source: 'done',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#006d68', 'line-width': 4.4, 'line-opacity': 0.62 },
      },
      {
        id: 'outline',
        type: 'line',
        source: 'leg',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 8.2, 'line-opacity': 0.96 },
      },
      {
        id: 'trip',
        type: 'line',
        source: 'leg',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ff6a36', 'line-width': 4.8 },
      },

      // Custom WebGL 3D layers (buildings, landmarks, living city) are inserted directly before `water-labels`!
      baseLayer('water-labels', 'symbol', 'water_name', {
        'text-color': '#f1fafc',
        'text-halo-color': '#3a748b',
        'text-halo-width': 1.4,
      }, { minzoom: 10, layout: { ...labelLayout('name', 12), 'text-letter-spacing': 0.12 } }),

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
        minzoom: 11,
        maxzoom: 15.4,
        paint: {
          'circle-color': ['case', ['==', ['get', 'isSanJuan'], true], '#ff7847', '#fffcf2'],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3.0, 14.5, 4.4],
          'circle-stroke-width': 2.0,
          'circle-stroke-color': ['case', ['==', ['get', 'isSanJuan'], true], '#102c3a', '#1b476e'],
        },
      },

      {
        id: 'landmark-labels',
        type: 'symbol',
        source: 'landmarkPoints',
        minzoom: 13.0,
        layout: {
          ...labelLayout('shortName', ['interpolate', ['linear'], ['zoom'], 13.0, 10.6, 16.5, 12.6]),
          'text-variable-anchor': ['bottom', 'top', 'left', 'right'],
          'text-radial-offset': 1.15,
          'text-letter-spacing': 0.02,
          'symbol-sort-key': ['case', ['==', ['get', 'isSanJuan'], true], 0, 5],
          'text-max-width': 11,
          'text-padding': 10,
        },
        paint: {
          'text-color': '#0f1d2e',
          'text-halo-color': 'rgba(255,255,255,0.97)',
          'text-halo-width': 2.5,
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
  return `<div class="map-page">
    <header class="map-nav"><a class="circle" aria-label="Back" href="#${forPlan ? 'plan' : 'trip'}/${t.id}">${i('ArrowLeft')}</a>
     <div><small>San Juan · La Union 3D</small>
     ${forPlan ? `<h3>${esc(t.title)}</h3>` : `<select id="choose-route" aria-label="Choose a route">${db.trips.map((v) => `<option value="${v.id}" ${v.id === t.id ? 'selected' : ''}>${esc(v.title)}</option>`).join('')}</select>`}</div>
     <div class="light-pill" role="group" aria-label="Map lighting">
       <button type="button" data-light="day" class="on" aria-pressed="true" title="Daylight">${i('Sun', 16)}</button>
       <button type="button" data-light="golden" aria-pressed="false" title="Golden hour">${i('Sunset', 16)}</button>
       <button type="button" data-light="night" aria-pressed="false" title="Night mode">${i('Sparkles', 16)}</button>
     </div>
    </header>
    <div class="map-space">
     <div id="map" aria-label="San Juan and La Union 3D map"><div class="loading">Loading 3D La Union…</div></div>

     <div class="map-floating-top">
       <div class="jump-wrap">
         <button type="button" id="jump-spot-btn" class="glass-pill jump-pill" aria-expanded="false" aria-controls="jump-spot-menu">
           ${i('MapPin', 15)} <span>Spots</span> ${i('ChevronDown', 14)}
         </button>
         <div id="jump-spot-menu" class="jump-spot-menu" hidden>
           <input type="search" id="jump-spot-query" placeholder="Search San Juan & La Union spots…" autocomplete="off">
           <div id="jump-spot-list" class="jump-spot-list"></div>
         </div>
       </div>
       <div class="area-pills" role="group" aria-label="Quick views">
         <button type="button" class="glass-pill on" data-area="urbiztondo">Urbiztondo</button>
         <button type="button" class="glass-pill" data-area="sanjuan">San Juan</button>
         <button type="button" class="glass-pill" data-area="sanfernando">San Fernando</button>
         <button type="button" class="glass-pill" id="dimension" aria-pressed="false">Top view</button>
         <button type="button" class="glass-pill" id="orbit-btn" aria-pressed="false">${i('RotateCcw', 14)} Orbit</button>
         <button type="button" class="glass-pill" id="sat-btn" aria-pressed="false">${i('Layers3', 14)} Satellite</button>
       </div>
     </div>

     <div class="map-buttons">
       <button id="zoom-plus" aria-label="Zoom in">${i('Plus', 19)}</button>
       <button id="zoom-minus" aria-label="Zoom out">${i('Minus', 19)}</button>
       <button id="turn" aria-label="Rotate map">${i('Compass', 20)}</button>
       <button id="overview" aria-label="Fit whole route">${i('LocateFixed', 19)}</button>
     </div>

     <aside id="spot-drawer" class="spot-drawer" hidden aria-live="polite"></aside>

     <div class="map-credit"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · OpenFreeMap · <a href="#about">Info</a></div>
    </div>
    <div class="map-caption" id="map-caption">Tap any 3D tourist spot for details · Dotted line shows stop order only</div>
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
  const colors = { ocean: '#64a4bc', sand: '#f3ead0', building: '#dfc092' };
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
  $('.map-buttons').hidden = true;
  $('.map-floating-top').hidden = true;
  $('.light-pill').hidden = true;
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
  const pins = [];
  const host = $('#map');

  let index = Math.max(0, stops.findIndex((s) => s.id === Number(selected)));
  let map = null;
  let cityBuildingsLayer = null;
  let landmarkLayer = null;
  let livingCityLayer = null;
  let timeout = null;
  let rafId = 0;
  let lightingAnimRaf = 0;
  let autoOrbitRaf = 0;
  let autoOrbitPrevTs = 0;
  let currentWarmth = 0;
  let currentNight = 0;
  let lightingMode = 'day';
  let satelliteActive = false;
  let playing = false;
  let disposed = false;
  let is3d = true;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion = reducedMotion ? 0 : 840;
  const isMobileGpu = Boolean(
    /Android/i.test(navigator.userAgent || '') ||
      window.matchMedia('(max-width: 760px), (pointer: coarse)').matches ||
      (Number.isFinite(navigator.hardwareConcurrency) && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4),
  );
  const isAndroid = /Android/i.test(navigator.userAgent || '');

  const emptyGeo = fc([]);
  const segment = () =>
    index > 0 && positions.length > 1
      ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [positions[index - 1], positions[index]] } }
      : emptyGeo;
  const completedPath = () =>
    index > 0 && positions.length > 1
      ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: positions.slice(0, index + 1) } }
      : emptyGeo;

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
          if (x > hostW - 54 - radius && y < 220 + radius) continue;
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
      $('#dimension').classList.remove('on');
      $('#dimension').textContent = 'Top view';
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
      map.setBearing(map.getBearing() + dt * 9.5);
      autoOrbitRaf = requestAnimationFrame(step);
    };
    autoOrbitRaf = requestAnimationFrame(step);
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

    setPaint('land', 'background-color', mix('#e6e4dd', '#e2d9c6', '#101923'));
    setPaint('botanical-meadows', 'fill-color', mix('#cad7b8', '#cecfa8', '#13231c'));
    setPaint('botanical-woodlands', 'fill-color', mix('#9eb88c', '#a3ae80', '#0f1f18'));
    setPaint('farmland', 'fill-color', mix('#c8d6b2', '#cdd0a4', '#14251d'));
    setPaint('woods', 'fill-color', mix('#95b384', '#9aa97a', '#0e2017'));
    setPaint('civic-greens', 'fill-color', mix('#bacaa7', '#c0c69c', '#14241c'));
    setPaint('urban-commercial', 'fill-color', mix('#f2f0e9', '#eee4d0', '#182330'));
    setPaint('urban-commercial', 'fill-outline-color', mix('#dbd8ce', '#d5c8ad', '#243447'));
    setPaint('campus-grounds', 'fill-color', mix('#dde4d5', '#ddd9c1', '#16262c'));
    setPaint('beaches', 'fill-color', mix('#f3ead0', '#f0d9ae', '#242d37'));
    setPaint('grass-parks', 'fill-color', mix('#b5cea0', '#b9c993', '#152a20'));
    setPaint('parks', 'fill-color', mix('#a4c18e', '#a9bc82', '#12261c'));
    setPaint('pitches', 'fill-color', mix('#8fb17b', '#96ae73', '#142d20'));
    setPaint('sea', 'fill-color', mix('#64a4bc', '#5c92ab', '#091826'));
    setPaint('sea-shallow-rim', 'line-color', mix('#8cc2d3', '#85b3c1', '#132c45'));
    setPaint('sea-shoreline', 'line-color', mix('#eef6f7', '#f1ebd8', '#27486a'));
    setPaint('rivers', 'line-color', mix('#72afc4', '#6a9eb2', '#10263c'));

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

    setPaint('order', 'line-color', mix('#006d68', '#098a82', '#7be3d5'));
    setPaint('done-path', 'line-color', mix('#006d68', '#ff9868', '#ffb085'));
    setPaint('outline', 'line-color', mix('#ffffff', '#fff7eb', '#102c3a'));

    try {
      map.setSky?.({
        'sky-color': mix('#87bed9', '#678ab0', '#081224'),
        'sky-horizon-blend': 0.58,
        'horizon-color': mix('#edf2ee', '#f4c690', '#162942'),
        'horizon-fog-blend': 0.62,
        'fog-color': mix('#e8ece6', '#ebd4b2', '#0d192b'),
        'fog-ground-blend': 0.78,
      });
    } catch {
      /* optional on older WebGL contexts */
    }

    const darkLabels = n >= 0.45 || satelliteActive;
    if (satelliteActive) {
      setPaint('satellite-imagery', 'raster-brightness-max', Math.max(0.46, 1.0 - n * 0.48));
    }
    setPaint('landmark-labels', 'text-color', darkLabels ? '#f5ecd5' : '#0f1d2e');
    setPaint('landmark-labels', 'text-halo-color', darkLabels ? 'rgba(9,16,30,0.92)' : 'rgba(255,255,255,0.98)');
    setPaint('streetnames-minor', 'text-color', darkLabels ? '#cad6ea' : '#263442');
    setPaint('streetnames-minor', 'text-halo-color', darkLabels ? '#0d1727' : '#f9f8f4');
    setPaint('place-labels', 'text-color', darkLabels ? '#d6e3f7' : '#1b354d');
    setPaint('place-labels', 'text-halo-color', darkLabels ? 'rgba(10,18,32,0.90)' : 'rgba(252,252,249,0.95)');
    setPaint('water-labels', 'text-color', darkLabels ? '#7aa4c9' : '#f1fafc');
    setPaint('water-labels', 'text-halo-color', darkLabels ? '#0a1626' : '#3a748b');
  }

  function setLightingMode(mode, immediate = false) {
    lightingMode = mode === 'night' ? 'night' : mode === 'golden' ? 'golden' : 'day';
    document.querySelectorAll('[data-light]').forEach((b) => {
      const active = b.dataset.light === lightingMode;
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', active);
    });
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

  function openSpotDrawer(lm) {
    const drawer = $('#spot-drawer');
    if (!drawer || !lm) return;
    const linkedTrips = lm.placeId
      ? db.trips.filter((tr) =>
          tr.stops.some((s) => s.place_id === lm.placeId || (Array.isArray(lm.extraPlaceIds) && lm.extraPlaceIds.includes(s.place_id))),
        )
      : [];
    const catKey = lm.sundanCategory || 'beach';
    const catMeta = categories[catKey];
    drawer.innerHTML = `
      <div class="spot-drawer-head">
        <div>
          <span class="tag ${esc(catKey)}">${catMeta ? i(catMeta[1], 12) + ' ' : ''}${esc(lm.category)}</span>
          <h3>${esc(lm.name)}</h3>
          <small>${esc(lm.area || 'La Union')}</small>
        </div>
        <button type="button" class="square spot-close" id="close-spot-drawer" aria-label="Close spot details">${i('X', 17)}</button>
      </div>
      ${
        Array.isArray(lm.vibe) && lm.vibe.length
          ? `<div class="spot-vibes">${lm.vibe.map((v) => `<span>${esc(v)}</span>`).join('')}</div>`
          : ''
      }
      <p class="spot-summary">${esc(lm.summary || '')}</p>
      <div class="spot-facts">
        ${lm.bestTime ? `<div>${i('Clock3', 14)}<span><strong>Best time:</strong> ${esc(lm.bestTime)}</span></div>` : ''}
        ${lm.typicalSpend ? `<div>${i('Wallet', 14)}<span><strong>Typical spend:</strong> ${esc(lm.typicalSpend)}</span></div>` : ''}
        ${lm.insiderTip ? `<div>${i('Sparkles', 14)}<span><strong>Local tip:</strong> ${esc(lm.insiderTip)}</span></div>` : ''}
      </div>
      ${
        linkedTrips.length
          ? `<div class="spot-trips"><small>Included in SUNDAN trips:</small><div class="spot-trip-pills">${linkedTrips
              .map((tr) => `<a href="#trip/${tr.id}" class="spot-trip-link">${esc(tr.title)} ${i('ArrowUpRight', 13)}</a>`)
              .join('')}</div></div>`
          : ''
      }
      <div class="spot-drawer-actions">
        <button type="button" class="btn soft" id="spot-orbit-btn">${i('RotateCcw', 15)} Orbit in 3D</button>
        ${linkedTrips[0] ? `<a href="#plan/${linkedTrips[0].id}" class="btn primary">${i('Copy', 15)} Plan a trip</a>` : ''}
      </div>`;
    drawer.hidden = false;
    $('#close-spot-drawer').onclick = () => {
      drawer.hidden = true;
    };
    $('#spot-orbit-btn').onclick = () => {
      drawer.hidden = true;
      flyToLandmark(lm, false);
      setTimeout(() => setAutoOrbit(true), motion ? 650 : 50);
    };
  }

  function closeSpotDrawer() {
    const drawer = $('#spot-drawer');
    if (drawer) drawer.hidden = true;
  }

  function flyToLandmark(lm, showDetails = true) {
    if (!map || !lm) return;
    stopAutoOrbit();
    playing = false;
    clearTimeout(timeout);
    map.flyTo({
      center: [lm.lng, lm.lat],
      zoom: lm.zoom || 17.6,
      pitch: is3d ? lm.pitch || 58 : 0,
      bearing: is3d ? lm.bearing ?? 22 : 0,
      duration: motion ? 950 : 0,
      essential: true,
    });
    if (showDetails) openSpotDrawer(lm);
  }

  function renderJumpMenu(filterText = '') {
    const listEl = $('#jump-spot-list');
    if (!listEl) return;
    const q = filterText.trim().toLowerCase();
    const all = (window.VERIFIED_LANDMARKS || []).filter(
      (lm) =>
        !q ||
        lm.name.toLowerCase().includes(q) ||
        (lm.shortName || '').toLowerCase().includes(q) ||
        (lm.category || '').toLowerCase().includes(q) ||
        (lm.area || '').toLowerCase().includes(q),
    );
    const sanJuan = all.filter((lm) => lm.id.startsWith('sj-'));
    const sanFernando = all.filter((lm) => !lm.id.startsWith('sj-')).slice(0, q ? 20 : 8);
    const groupHtml = (title, items) =>
      items.length
        ? `<div class="jump-group-title">${title}</div>${items
            .map(
              (lm) =>
                `<button type="button" class="jump-item" data-jump-id="${esc(lm.id)}"><strong>${esc(lm.shortName || lm.name)}</strong><small>${esc(lm.category)}</small></button>`,
            )
            .join('')}`
        : '';
    listEl.innerHTML =
      groupHtml('San Juan · Urbiztondo Tourist Spots', sanJuan) +
        groupHtml('San Fernando, La Union Highlights', sanFernando) ||
      '<p class="jump-empty">No matching landmarks.</p>';
    listEl.querySelectorAll('[data-jump-id]').forEach((btn) => {
      btn.onclick = () => {
        const lm = (window.VERIFIED_LANDMARKS || []).find((v) => v.id === btn.dataset.jumpId);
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
    $('#stop-preview').innerHTML =
      `<div class="between"><small>Day ${stop.day_no} · Stop ${index + 1} of ${stops.length}</small><span class="tag ${esc(catKey)}">${catMeta ? i(catMeta[1], 12) + ' ' + catMeta[0] : ''} · ${people} pax</span></div>
      <div class="between"><h2>${esc(stop.title)}</h2><strong>${pesos(amount)}</strong></div>
      <div class="between"><p>${esc(stop.place.name)} · ${amount === null ? 'Check rate' : 'Group cost'}</p><div class="row dock-links">${matchedLm ? `<button type="button" class="text-link dock-link" id="open-stop-spot">${i('Info', 14)} Spot info</button>` : ''}<a class="text-link dock-link" href="#${plan ? 'plan' : 'trip'}/${t.id}">${plan ? 'Plan' : 'Trip'} ${i('ChevronRight', 14)}</a></div></div>`;

    const spotBtn = $('#open-stop-spot');
    if (spotBtn && matchedLm) {
      spotBtn.onclick = () => openSpotDrawer(matchedLm);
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
      placeLabels();
    }

    if (map && focus) {
      stopAutoOrbit();
      const lm = findLandmarkForStop(stop);
      map.easeTo({
        center: positions[index],
        zoom: lm?.zoom || 17.55,
        pitch: is3d ? 58 : 0,
        bearing: is3d ? (lm?.bearing ?? 22) : 0,
        duration: motion,
        essential: true,
      });
    }
  }

  function choose(k) {
    playing = false;
    clearTimeout(timeout);
    closeSpotDrawer();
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
    }, 2800);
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
  $('#replay').onclick = () => {
    if (playing) {
      playing = false;
      clearTimeout(timeout);
      update(false);
      return;
    }
    closeSpotDrawer();
    if (index === stops.length - 1) index = 0;
    playing = true;
    advance();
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

      const route =
        positions.length > 1
          ? { type: 'Feature', geometry: { type: 'LineString', coordinates: positions }, properties: {} }
          : emptyGeo;

      map = new ml.Map({
        container: host,
        antialias: !isMobileGpu,
        fadeDuration: isAndroid ? 120 : 220,
        style: buildAtlasStyle(route, completedPath(), segment()),
        center: [120.32165, 16.65865],
        zoom: 17.0,
        bearing: 22,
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
        stopAutoOrbit();
        const padding = Math.min(72, Math.floor(Math.min(host.clientWidth, host.clientHeight) * 0.22));
        const bounds = positions.reduce((b, p) => b.extend(p), new ml.LngLatBounds(positions[0], positions[0]));
        if (positions.some(([lng, lat]) => lng !== positions[0][0] || lat !== positions[0][1])) {
          map.fitBounds(bounds, { maxZoom: 17.4, padding, bearing: is3d ? 22 : 0, pitch: is3d ? 55 : 0, duration });
        } else {
          map.easeTo({ center: positions[0], zoom: 17.5, pitch: is3d ? 55 : 0, duration });
        }
      };

      // Quick area camera presets (Urbiztondo Surf Town / San Juan Coast / San Fernando Downtown)
      const areaViews = {
        urbiztondo: { center: [120.32165, 16.65865], zoom: 17.05, pitch: 58, bearing: 22 },
        sanjuan: { center: [120.3275, 16.6630], zoom: 15.1, pitch: 52, bearing: 16 },
        sanfernando: { center: [120.3172, 16.61645], zoom: 17.35, pitch: 58, bearing: -24 },
      };
      document.querySelectorAll('[data-area]').forEach((btn) => {
        btn.onclick = () => {
          stopAutoOrbit();
          closeSpotDrawer();
          document.querySelectorAll('[data-area]').forEach((b) => b.classList.toggle('on', b === btn));
          const view = areaViews[btn.dataset.area];
          if (view) {
            map.flyTo({ ...view, pitch: is3d ? view.pitch : 0, bearing: is3d ? view.bearing : 0, duration: motion ? 1100 : 0 });
          }
        };
      });

      // Jump to tourist spot searchable menu
      renderJumpMenu('');
      $('#jump-spot-btn').onclick = (e) => {
        e.stopPropagation();
        const menu = $('#jump-spot-menu');
        const nextOpen = menu.hidden;
        menu.hidden = !nextOpen;
        $('#jump-spot-btn').setAttribute('aria-expanded', String(nextOpen));
        if (nextOpen) $('#jump-spot-query').focus();
      };
      $('#jump-spot-query').oninput = (e) => renderJumpMenu(e.target.value);

      $('#zoom-plus').onclick = () => map.zoomIn({ duration: motion ? 280 : 0 });
      $('#zoom-minus').onclick = () => map.zoomOut({ duration: motion ? 280 : 0 });
      $('#turn').onclick = () => {
        stopAutoOrbit();
        map.rotateTo(map.getBearing() + 45, { duration: motion ? 450 : 0 });
      };
      $('#overview').onclick = () => fit();
      $('#dimension').onclick = () => {
        stopAutoOrbit();
        is3d = !is3d;
        const btn = $('#dimension');
        btn.classList.toggle('on', !is3d);
        btn.setAttribute('aria-pressed', String(!is3d));
        btn.textContent = is3d ? 'Top view' : '3D view';
        map.easeTo({ pitch: is3d ? 58 : 0, bearing: is3d ? 22 : 0, duration: motion });
      };
      $('#orbit-btn').onclick = () => setAutoOrbit(!autoOrbitRaf);
      $('#sat-btn').onclick = () => {
        satelliteActive = !satelliteActive;
        const btn = $('#sat-btn');
        btn.classList.toggle('on', satelliteActive);
        btn.setAttribute('aria-pressed', String(satelliteActive));
        if (map.getLayer('satellite-imagery')) {
          map.setLayoutProperty('satellite-imagery', 'visibility', satelliteActive ? 'visible' : 'none');
        }
        applyLightingFrame(currentWarmth, currentNight);
      };

      // Pause dynamic living-city VBO uploads during pan/pinch on mobile GPUs so camera stays 60fps
      map.on('movestart', () => {
        livingCityLayer?.setInteracting?.(true);
      });
      map.on('dragstart', stopAutoOrbit);
      map.on('pitchstart', stopAutoOrbit);
      map.on('move', () => {
        scheduleLabels();
        syncCompass();
      });
      map.on('moveend', () => {
        livingCityLayer?.setInteracting?.(false);
        placeLabels();
        syncCompass();
      });

      // Tap any 3D tourist landmark, landmark label, or 3D building!
      map.on('click', (e) => {
        if (!$('#jump-spot-menu').hidden) {
          $('#jump-spot-menu').hidden = true;
          $('#jump-spot-btn').setAttribute('aria-expanded', 'false');
        }
        // 1. Check landmark label / dot click
        const labelHits = map.queryRenderedFeatures(e.point, { layers: ['landmark-labels', 'landmark-dots'] });
        if (labelHits.length) {
          const id = labelHits[0].properties?.id;
          const lm = (window.VERIFIED_LANDMARKS || []).find((v) => v.id === id);
          if (lm) {
            flyToLandmark(lm, true);
            return;
          }
        }
        // 2. Check custom WebGL 3D landmark mesh raycast
        const hitLm = landmarkLayer?.pickLandmarkAtPoint(e.point);
        if (hitLm) {
          flyToLandmark(hitLm, true);
          return;
        }
        // 3. Highlight clicked procedural 3D architectural building
        const bHit = cityBuildingsLayer?.pickBuildingAtPoint(e.point, e.lngLat);
        cityBuildingsLayer?.setSelectedBuilding(bHit ? bHit.id : null, { soft: true });
        closeSpotDrawer();
      });

      map.on('load', () => {
        if (disposed) return;
        if (positions.length > 1) {
          map.getSource('leg')?.setData(segment());
          map.getSource('done')?.setData(completedPath());
        }
        placeLabels();
        syncCompass();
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
          $('.map-buttons').hidden = true;
          $('.map-floating-top').hidden = true;
          $('.light-pill').hidden = true;
        }
      }
    }
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      const menu = $('#jump-spot-menu');
      if (menu && !menu.hidden) {
        menu.hidden = true;
        $('#jump-spot-btn')?.setAttribute('aria-expanded', 'false');
      } else {
        closeSpotDrawer();
      }
    }
  };
  document.addEventListener('keydown', onKeyDown);

  mount();

  return () => {
    disposed = true;
    document.removeEventListener('keydown', onKeyDown);
    stopAutoOrbit();
    cancelAnimationFrame(rafId);
    cancelAnimationFrame(lightingAnimRaf);
    clearTimeout(timeout);
    livingCityLayer?.setPaused?.(true);
    map?.remove();
  };
}
