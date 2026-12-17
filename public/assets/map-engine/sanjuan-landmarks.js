/* SUNDAN — Bespoke 3D Architectural Tourist Landmarks for San Juan, La Union
 *
 * Crafted in the exact sunlit coastal architectural scale-model language of
 * landmarks.js (MeshBuilder + harmonized palette + Day / Golden Hour / Night shaders).
 * Anchored to verified OpenStreetMap coordinates in Urbiztondo & San Juan Poblacion.
 */
(function (global) {
  const kit = global.SUNDAN_LANDMARK_KIT;
  if (!kit) return;
  const { MeshBuilder, PAL, addScaleTree, register } = kit;

  // San Juan coastal material accents (harmonized automatically by MeshBuilder)
  const SJ = {
    sandDeck: [0.91, 0.85, 0.74],
    warmWood: [0.68, 0.49, 0.34],
    darkWood: [0.43, 0.31, 0.22],
    bamboo: [0.80, 0.70, 0.48],
    thatch: [0.76, 0.63, 0.42],
    terracotta: [0.82, 0.48, 0.35],
    coral: [0.95, 0.48, 0.30],
    teal: [0.06, 0.50, 0.48],
    seaGlass: [0.58, 0.88, 0.84],
    poolWater: [0.22, 0.76, 0.86],
    poolHi: [0.52, 0.90, 0.96],
    navyBox: [0.16, 0.27, 0.37],
    mustard: [0.90, 0.72, 0.28],
    sage: [0.58, 0.72, 0.58],
    stucco: [0.96, 0.93, 0.86],
    white: PAL.pureWhite,
    alabaster: PAL.alabaster,
    glass: PAL.tealGlass,
    darkGlass: PAL.windowDark,
    silver: PAL.silverPanel,
    slate: PAL.slateRoof,
    lantern: [1.0, 0.82, 0.36],
    palmTrunk: [0.52, 0.40, 0.29],
    palmLeafA: [0.34, 0.62, 0.28],
    palmLeafB: [0.48, 0.72, 0.33],
  };

  function addCoconutPalm(m, cx, cy, scale = 1.0, leanX = 0.7, leanY = -0.3) {
    const segs = 4;
    const totalH = 6.2 * scale;
    let px = cx, py = cy, pz = 0;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const nx = cx + leanX * scale * t1 * t1;
      const ny = cy + leanY * scale * t1 * t1;
      const nz = totalH * t1;
      const r0 = (0.24 - t0 * 0.08) * scale;
      const r1 = (0.24 - t1 * 0.08) * scale;
      m.prism((px + nx) * 0.5, (py + ny) * 0.5, pz, r0, nz, r1, 6, SJ.palmTrunk, null, 0, i < 3);
      px = nx; py = ny; pz = nz;
    }
    // Crown coconuts
    m.prism(px, py, pz - 0.25 * scale, 0.32 * scale, pz + 0.20 * scale, 0.16 * scale, 6, SJ.darkWood, SJ.palmLeafA, 0, false);
    // 7 arching coastal palm fronds radiating cleanly from the crown
    const fronds = 7;
    for (let f = 0; f < fronds; f++) {
      const a = (f / fronds) * Math.PI * 2 + (cx * 0.3);
      const dx = Math.cos(a), dy = Math.sin(a);
      const rx = -dy, ry = dx;
      const fLen = (2.2 + (f % 2) * 0.45) * scale;
      const fWid = 0.46 * scale;
      const col = f % 2 === 0 ? SJ.palmLeafA : SJ.palmLeafB;
      const p0 = [px, py, pz + 0.1 * scale];
      const pm = [px + dx * fLen * 0.55, py + dy * fLen * 0.55, pz + 0.52 * scale];
      const p1 = [px + dx * fLen, py + dy * fLen, pz - 0.55 * scale];
      const ml = [pm[0] - rx * fWid, pm[1] - ry * fWid, pm[2] - 0.08 * scale];
      const mr = [pm[0] + rx * fWid, pm[1] + ry * fWid, pm[2] - 0.08 * scale];
      m.tri(p0, ml, p1, col, true);
      m.tri(p0, p1, mr, col, false);
    }
  }

  function addSurfboardRack(m, cx, cy, z0, count = 6, horizontal = true) {
    const span = count * 0.55 + 0.6;
    const cols = [SJ.coral, SJ.teal, SJ.mustard, SJ.white, SJ.seaGlass, SJ.terracotta];
    if (horizontal) {
      m.box(cx, cy, z0, span, 0.85, 0.12, SJ.warmWood, SJ.bamboo, false);
      m.box(cx, cy + 0.25, z0 + 0.95, span, 0.14, 0.12, SJ.darkWood, SJ.warmWood, false);
      for (let i = 0; i < count; i++) {
        const bx = cx - (span * 0.5 - 0.55) + i * 0.55;
        const c = cols[i % cols.length];
        m.box(bx, cy, z0 + 0.12, 0.28, 0.46, 2.05, c, c, false);
        m.prism(bx, cy, z0 + 2.17, 0.18, z0 + 2.55, 0.03, 5, c, c, 0, false);
      }
    } else {
      m.box(cx, cy, z0, 0.85, span, 0.12, SJ.warmWood, SJ.bamboo, false);
      m.box(cx + 0.25, cy, z0 + 0.95, 0.14, span, 0.12, SJ.darkWood, SJ.warmWood, false);
      for (let i = 0; i < count; i++) {
        const by = cy - (span * 0.5 - 0.55) + i * 0.55;
        const c = cols[i % cols.length];
        m.box(cx, by, z0 + 0.12, 0.46, 0.28, 2.05, c, c, false);
        m.prism(cx, by, z0 + 2.17, 0.18, z0 + 2.55, 0.03, 5, c, c, 0, false);
      }
    }
  }

  function addBeachUmbrella(m, cx, cy, z0, canopyCol = SJ.coral) {
    m.prism(cx, cy, z0, 0.08, z0 + 2.25, 0.06, 5, SJ.white, null, 0, false);
    m.prism(cx, cy, z0 + 1.95, 1.45, z0 + 2.55, 0.12, 8, canopyCol, SJ.white, 0, true);
    // Flanking beach sun loungers
    m.box(cx - 0.85, cy - 0.2, z0, 0.72, 1.85, 0.34, SJ.warmWood, SJ.white, false);
    m.box(cx + 0.85, cy - 0.2, z0, 0.72, 1.85, 0.34, SJ.warmWood, SJ.white, false);
  }

  function addStringLightPost(m, cx, cy, z0, h = 3.4) {
    m.prism(cx, cy, z0, 0.09, z0 + h, 0.07, 5, SJ.darkWood, null, 0, false);
    m.prism(cx, cy, z0 + h, 0.22, z0 + h + 0.28, 0.16, 6, SJ.lantern, SJ.lantern, 0, false);
  }

  function addWoodTable(m, cx, cy, z0, sx = 2.0, sy = 1.1) {
    m.box(cx, cy, z0 + 0.68, sx, sy, 0.14, SJ.warmWood, SJ.bamboo, false);
    m.box(cx, cy - sy * 0.75, z0 + 0.38, sx * 0.92, 0.34, 0.10, SJ.darkWood, SJ.warmWood, false);
    m.box(cx, cy + sy * 0.75, z0 + 0.38, sx * 0.92, 0.34, 0.10, SJ.darkWood, SJ.warmWood, false);
  }

  /* =========================================================================
   * 1. URBIZTONDO SURF POINT & BEACH — Surfing Capital of the North
   * ========================================================================= */
  register(
    {
      id: 'sj-urbiztondo-beach',
      placeId: 4,
      extraPlaceIds: [7],
      name: 'Urbiztondo Beach & Surf Point',
      shortName: 'Urbiztondo Beach',
      category: 'Surf Break & Beachfront',
      sundanCategory: 'surf',
      area: 'Urbiztondo, San Juan',
      lng: 120.32085,
      lat: 16.65845,
      rotDeg: -31,
      excludeRadiusM: 16,
      fullSculpted: true,
      zoom: 17.55,
      pitch: 58,
      bearing: 24,
      vibe: ['Beginner-Friendly Waves', 'Iconic Sunset', 'Surf Lessons'],
      bestTime: '6:00–9:00 AM (clean swells) · 5:00–6:15 PM (golden hour)',
      typicalSpend: '₱0 beach access · ₱500–₱700 surf lesson + board rental',
      insiderTip: 'Start at the mellow sandy point break near the lifeguard tower before afternoon crowds roll in.',
      heightNote: 'Illustrative coastal surf tower, boardwalk & cabanas (~7.2 m watchtower ridge)',
      summary: 'San Juan’s famed golden-sand surf break along the West Philippine Sea, lined with timber lifeguard watchtowers, colorful longboard rental racks, shaded bamboo kubos, and sunset beach decks.',
      kind: 'sj_urbiztondo_beach',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Warm timber beachfront boardwalk deck
      m.box(0, 0, 0, 26.0, 7.6, 0.26, SJ.warmWood, SJ.sandDeck, false);
      // Iconic elevated Surf Lifeguard & Surf School Watchtower
      for (const sx of [-1.8, 1.8]) {
        for (const sy of [-1.8, 1.8]) {
          m.box(sx, sy, 0.26, 0.34, 0.34, 3.2, SJ.darkWood, SJ.darkWood, true);
        }
      }
      m.box(0, 0, 3.46, 4.6, 4.6, 0.28, SJ.warmWood, SJ.bamboo, true);
      // Guardrail & lookout cabin
      m.box(0, 0, 3.74, 3.2, 3.2, 2.1, SJ.white, SJ.alabaster, true);
      m.box(0, -1.62, 4.35, 2.4, 0.18, 1.15, SJ.glass, SJ.glass, false);
      m.box(0, 1.62, 4.35, 2.4, 0.18, 1.15, SJ.glass, SJ.glass, false);
      m.rectFrustum(0, 0, 5.84, 5.2, 5.2, 7.35, 0.4, 0.4, SJ.teal, SJ.white, true);
      // Flanking bamboo surf-school kubos (beach huts)
      for (const kx of [-8.8, 8.8]) {
        m.box(kx, 0.5, 0.26, 4.4, 3.8, 0.22, SJ.warmWood, SJ.bamboo, false);
        for (const px of [-1.9, 1.9]) for (const py of [-1.6, 1.6]) {
          m.box(kx + px, 0.5 + py, 0.48, 0.24, 0.24, 2.45, SJ.darkWood, SJ.darkWood, false);
        }
        m.rectFrustum(kx, 0.5, 2.93, 5.2, 4.6, 4.55, 0.8, 0.4, SJ.thatch, SJ.bamboo, true);
      }
      // Colorful standing surfboard racks facing the surf break
      addSurfboardRack(m, -4.6, -2.1, 0.26, 5, true);
      addSurfboardRack(m, 4.6, -2.1, 0.26, 5, true);
      // Striped beach umbrellas & sun loungers along the sand edge
      addBeachUmbrella(m, -11.5, -5.2, 0.0, SJ.coral);
      addBeachUmbrella(m, -5.0, -5.6, 0.0, SJ.teal);
      addBeachUmbrella(m, 5.0, -5.6, 0.0, SJ.mustard);
      addBeachUmbrella(m, 11.5, -5.2, 0.0, SJ.coral);
      // Swaying beachfront coconut palms
      addCoconutPalm(m, -13.4, 2.6, 1.05, -0.8, -0.5);
      addCoconutPalm(m, 13.4, 2.4, 0.96, 0.7, -0.6);
      addCoconutPalm(m, 0.0, 5.2, 0.90, -0.4, -0.7);
      return m;
    },
  );

  /* =========================================================================
   * 2. SAN JUAN SURF RESORT — Iconic Beachfront Surf Resort
   * ========================================================================= */
  register(
    {
      id: 'sj-surf-resort',
      placeId: 2,
      name: 'San Juan Surf Resort',
      shortName: 'San Juan Surf Resort',
      category: 'Beachfront Surf Resort',
      sundanCategory: 'stay',
      area: 'Urbiztondo, San Juan',
      lng: 120.320233,
      lat: 16.657014,
      rotDeg: -22,
      excludeRadiusM: 18,
      fullSculpted: true,
      zoom: 17.65,
      pitch: 58,
      bearing: 22,
      vibe: ['Classic Surf Resort', 'Steps to the Break', 'Oceanfront Deck'],
      bestTime: 'Early morning surf check right off the deck',
      typicalSpend: '₱1,600–₱4,800 / room (shared)',
      insiderTip: 'Book a beachfront room ahead on weekends — you can check wave sets directly from the veranda.',
      heightNote: 'Illustrative 2-story beachfront surf resort (~8.4 m ridge)',
      summary: 'A pioneering Urbiztondo beachfront surf resort with overhanging terracotta hipped roofs, breezy timber surf verandas, ocean-facing dining terrace, surfboard racks, and beachfront coconut palms.',
      kind: 'sj_surf_resort',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Elevated resort stone & timber plinth
      m.box(0, 0, 0, 22.0, 17.5, 0.45, SJ.sandDeck, SJ.alabaster, false);
      // Main 2-story guest wing (warm cream stucco + dark coastal glass)
      m.box(2.0, 1.2, 0.45, 16.0, 10.6, 5.6, SJ.stucco, SJ.alabaster, true);
      // 1st & 2nd floor recessed balcony loggias facing the beach (-y)
      m.box(2.0, -4.1, 0.9, 13.8, 0.35, 2.1, SJ.darkGlass, SJ.darkGlass, false);
      m.box(2.0, -4.1, 3.6, 13.8, 0.35, 2.0, SJ.glass, SJ.glass, false);
      // Cantilevered 2nd-floor timber surf deck with crisp white railing
      m.box(2.0, -5.2, 3.2, 15.6, 2.4, 0.26, SJ.warmWood, SJ.bamboo, true);
      m.box(2.0, -6.3, 3.46, 15.6, 0.18, 0.92, SJ.white, SJ.white, false);
      // Overhanging coastal terracotta hipped roof
      m.rectFrustum(2.0, 0.6, 6.05, 18.2, 13.4, 8.35, 8.6, 3.2, SJ.terracotta, SJ.terracotta, true);
      // Beachfront surf-school & bar pavilion wing
      m.box(-7.8, -2.5, 0.45, 6.2, 9.6, 3.3, SJ.white, SJ.alabaster, true);
      m.box(-7.8, -7.35, 0.85, 4.6, 0.25, 2.2, SJ.glass, SJ.glass, false);
      m.rectFrustum(-7.8, -2.5, 3.75, 7.6, 11.0, 5.4, 1.4, 3.8, SJ.thatch, SJ.bamboo, true);
      // Oceanfront lounge terrace with surfboard rack & umbrellas
      m.box(0, -8.8, 0.0, 21.0, 4.8, 0.32, SJ.warmWood, SJ.sandDeck, false);
      addSurfboardRack(m, -7.2, -9.2, 0.32, 6, true);
      addBeachUmbrella(m, 1.2, -9.2, 0.32, SJ.teal);
      addBeachUmbrella(m, 7.0, -9.2, 0.32, SJ.coral);
      addCoconutPalm(m, -11.4, -7.0, 1.02, -0.7, -0.6);
      addCoconutPalm(m, 11.2, -6.5, 0.94, 0.6, -0.6);
      addCoconutPalm(m, 10.6, 6.8, 0.88, 0.5, 0.4);
      return m;
    },
  );

  /* =========================================================================
   * 3. KAHUNA BEACH RESORT & SPA — Balinese Villas & Infinity Pool
   * ========================================================================= */
  register(
    {
      id: 'sj-kahuna',
      placeId: 15,
      name: 'Kahuna Beach Resort & Spa',
      shortName: 'Kahuna Resort',
      category: 'Balinese Beachfront Resort',
      sundanCategory: 'stay',
      area: 'Urbiztondo, San Juan',
      lng: 120.321544,
      lat: 16.657902,
      rotDeg: -26,
      excludeRadiusM: 22,
      fullSculpted: true,
      zoom: 17.55,
      pitch: 58,
      bearing: 24,
      vibe: ['Balinese Villas', 'Infinity Pool', 'Oceanfront Dining'],
      bestTime: 'Late afternoon poolside sunset cocktails',
      typicalSpend: '₱6,500–₱14,000 / cottage · ₱450–₱900 dining',
      insiderTip: 'Even if staying elsewhere, Kahuna’s beachfront deck is a classic sunset dinner spot overlooking the surf.',
      heightNote: 'Illustrative Balinese beachfront villa complex & pool (~9.6 m main pavilion)',
      summary: 'Urbiztondo’s signature Balinese-inspired resort featuring tiered hipped resort cottages, an open-timber oceanfront restaurant pavilion, a glowing turquoise infinity pool, and palm-lined stone terraces.',
      kind: 'sj_kahuna',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Lush resort garden terrace
      m.box(0, 0, 0, 26.0, 21.0, 0.35, SJ.sage, SJ.sandDeck, false);
      // Shimmering turquoise infinity pool overlooking the coast (-x / -y)
      m.box(-5.5, -5.8, 0.35, 11.4, 6.2, 0.42, SJ.white, SJ.alabaster, false);
      m.box(-5.5, -5.8, 0.77, 10.2, 5.0, 0.14, SJ.poolWater, SJ.poolHi, false);
      // Poolside sun umbrellas & loungers
      addBeachUmbrella(m, -8.5, -1.5, 0.35, SJ.white);
      addBeachUmbrella(m, -2.5, -1.5, 0.35, SJ.teal);
      // Grand Balinese double-tier beachfront restaurant pavilion
      m.box(5.8, -4.5, 0.35, 10.6, 8.8, 3.6, SJ.stucco, SJ.alabaster, true);
      m.box(5.8, -8.92, 0.9, 8.2, 0.25, 2.4, SJ.glass, SJ.glass, false);
      m.rectFrustum(5.8, -4.5, 3.95, 12.2, 10.4, 6.4, 6.4, 5.2, SJ.terracotta, SJ.terracotta, true);
      m.rectFrustum(5.8, -4.5, 6.4, 7.2, 5.8, 8.6, 1.2, 0.8, SJ.thatch, SJ.terracotta, true);
      // Twin 2-story Balinese guest cottages behind the pool
      for (const vx of [-7.2, 1.8, 9.2]) {
        m.box(vx, 5.6, 0.35, 6.4, 6.8, 4.4, SJ.stucco, SJ.alabaster, true);
        m.box(vx, 2.18, 1.1, 4.6, 0.25, 2.5, SJ.darkGlass, SJ.darkGlass, false);
        m.rectFrustum(vx, 5.6, 4.75, 7.6, 8.0, 7.1, 2.0, 1.8, SJ.terracotta, SJ.terracotta, true);
      }
      // Lush resort coconut palms & shade trees
      addCoconutPalm(m, -12.0, -8.5, 1.06, -0.8, -0.5);
      addCoconutPalm(m, 0.8, -9.2, 0.98, -0.4, -0.8);
      addCoconutPalm(m, 12.2, -1.2, 0.92, 0.7, -0.4);
      addScaleTree(m, -11.5, 6.2, 0.95, PAL.treeLeafA);
      addScaleTree(m, 12.4, 8.2, 0.90, PAL.treeLeafB);
      return m;
    },
  );

  /* =========================================================================
   * 4. FLOTSAM AND JETSAM ARTIST BEACH HOSTEL — Boho Sunset Courtyard
   * ========================================================================= */
  register(
    {
      id: 'sj-flotsam',
      placeId: 14,
      name: 'Flotsam and Jetsam Artist Beach Hostel',
      shortName: 'Flotsam & Jetsam',
      category: 'Artist Hostel & Sunset Bar',
      sundanCategory: 'stay',
      area: 'Urbiztondo North, San Juan',
      lng: 120.324555,
      lat: 16.661986,
      rotDeg: -34,
      excludeRadiusM: 20,
      fullSculpted: true,
      zoom: 17.65,
      pitch: 58,
      bearing: 28,
      vibe: ['Boho Sunset Bar', 'Art Hostel', 'Live DJs & String Lights'],
      bestTime: '5:00 PM onward for sunset music & string-lit courtyard',
      typicalSpend: '₱950–₱1,500 dorm · ₱4,200+ private hut · ₱350–₱600 drinks/food',
      insiderTip: 'Switch the map to Golden Hour or Night mode to see the glowing sunset courtyard lights!',
      heightNote: 'Illustrative artist hostel cottages, thatched bar & courtyard (~6.6 m ridge)',
      summary: 'San Juan’s bohemian icon uniting artistic timber beach cottages, an open-air bamboo kitchen & sunset bar, a circular beanbag lounge courtyard, warm string-light poles, and tropical palms.',
      kind: 'sj_flotsam',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Sandy boho courtyard ground deck
      m.box(0, 0, 0, 23.0, 19.0, 0.25, SJ.sandDeck, SJ.sandDeck, false);
      // Iconic open-air thatched bamboo kitchen & sunset bar pavilion (east side)
      m.box(6.2, 1.0, 0.25, 8.4, 12.0, 0.28, SJ.warmWood, SJ.bamboo, false);
      for (const px of [2.4, 6.2, 10.0]) for (const py of [-4.4, 1.0, 6.4]) {
        m.box(px, py, 0.53, 0.26, 0.26, 3.1, SJ.darkWood, SJ.darkWood, true);
      }
      // Colorful painted bar counter inside
      m.box(6.4, 1.0, 0.53, 2.2, 7.2, 1.25, SJ.teal, SJ.warmWood, false);
      m.rectFrustum(6.2, 1.0, 3.63, 9.8, 13.6, 6.45, 2.0, 5.2, SJ.thatch, SJ.bamboo, true);
      // Twin colorful artist hostel cottages (coral & teal tropical accents)
      m.box(-5.6, 5.4, 0.25, 9.6, 5.8, 3.5, SJ.stucco, SJ.alabaster, true);
      m.box(-5.6, 2.48, 0.9, 7.2, 0.24, 2.1, SJ.teal, SJ.teal, false);
      m.gableX(-5.6, 5.4, 3.75, 10.6, 6.8, 2.1, SJ.coral, SJ.stucco);

      m.box(-6.8, -4.6, 0.25, 7.6, 5.6, 3.3, SJ.stucco, SJ.alabaster, true);
      m.box(-6.8, -1.78, 0.9, 5.2, 0.24, 2.0, SJ.coral, SJ.coral, false);
      m.gableX(-6.8, -4.6, 3.55, 8.6, 6.6, 1.9, SJ.teal, SJ.stucco);

      // Circular boho lounge & beanbag sunset circle in the heart of the courtyard
      m.prism(-0.8, -1.2, 0.25, 3.6, 0.42, 3.5, 12, SJ.warmWood, SJ.bamboo, 0, false);
      const seatCols = [SJ.coral, SJ.mustard, SJ.teal, SJ.seaGlass, SJ.terracotta, SJ.white];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        m.prism(-0.8 + Math.cos(a) * 2.1, -1.2 + Math.sin(a) * 2.1, 0.42, 0.62, 0.88, 0.46, 8, seatCols[i], seatCols[i], 0, false);
      }
      // Four glowing string-light poles framing the sunset courtyard
      for (const [lx, ly] of [[-4.2, -0.5], [2.0, -5.2], [-3.8, -7.2], [1.8, 5.2]]) {
        addStringLightPost(m, lx, ly, 0.25, 3.6);
      }
      addCoconutPalm(m, -10.8, 1.0, 1.04, -0.7, -0.5);
      addCoconutPalm(m, 9.8, -7.4, 0.95, 0.6, -0.7);
      addCoconutPalm(m, -0.2, 8.4, 0.92, -0.4, 0.6);
      return m;
    },
  );

  /* =========================================================================
   * 5. VESSEL HOSTEL — Iconic Stacked Shipping-Container Hostel
   * ========================================================================= */
  register(
    {
      id: 'sj-vessel',
      placeId: 6,
      name: 'Vessel Hostel',
      shortName: 'Vessel Hostel',
      category: 'Shipping-Container Boutique Hostel',
      sundanCategory: 'stay',
      area: 'Urbiztondo, San Juan',
      lng: 120.321613,
      lat: 16.656572,
      rotDeg: -31,
      excludeRadiusM: 15,
      fullSculpted: true,
      zoom: 17.7,
      pitch: 58,
      bearing: 20,
      vibe: ['Container Architecture', 'Budget-Friendly', 'Social Rooftop'],
      bestTime: 'Great base right at the Urbiztondo drop-off corner',
      typicalSpend: '₱900–₱1,400 bunk · ₱3,000–₱4,200 private container room',
      insiderTip: 'Steps from the Manila bus drop-off point and Olas Banditos tacos — super easy for weekenders.',
      heightNote: 'Illustrative 2-tier stacked shipping-container hostel (~6.8 m rooftop deck)',
      summary: 'San Juan’s unmistakable surf-inspired shipping-container hostel with corrugated navy, teal, and terracotta steel modules, cantilevered 2nd-floor walkways, glazed café bays, and an open rooftop chill deck.',
      kind: 'sj_vessel',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Concrete courtyard slab
      m.box(0, 0, 0, 17.6, 14.0, 0.30, PAL.doveGrey, SJ.alabaster, false);
      // Ground-floor shipping containers (deep coastal navy + ocean teal)
      m.box(-4.2, -1.8, 0.30, 7.6, 3.2, 2.85, SJ.navyBox, SJ.slate, true);
      m.box(4.2, -1.8, 0.30, 7.6, 3.2, 2.85, SJ.teal, SJ.slate, true);
      m.box(0.0, 3.4, 0.30, 13.8, 3.4, 2.85, SJ.navyBox, SJ.slate, true);
      // Glazed storefront doors on ground level
      m.box(-4.2, -3.44, 0.55, 5.2, 0.18, 2.15, SJ.glass, SJ.glass, false);
      m.box(4.2, -3.44, 0.55, 5.2, 0.18, 2.15, SJ.glass, SJ.glass, false);
      // Second-story cantilevered shipping containers (sunset coral & white/steel accents)
      m.box(-3.6, 2.4, 3.15, 7.8, 3.4, 2.85, SJ.coral, SJ.terracotta, true);
      m.box(4.4, 1.4, 3.15, 7.2, 3.4, 2.85, SJ.white, SJ.silver, true);
      // Ribbed industrial corrugated accents on container sides
      for (let rx = -6.8; rx <= -0.4; rx += 0.9) {
        m.box(rx, 0.68, 3.3, 0.18, 0.12, 2.5, SJ.terracotta, SJ.terracotta, false);
      }
      // Second-floor timber walkway & dark steel railing
      m.box(0, -1.4, 3.15, 14.8, 2.6, 0.22, SJ.warmWood, SJ.bamboo, true);
      m.box(0, -2.65, 3.37, 14.8, 0.14, 0.95, SJ.navyBox, SJ.navyBox, false);
      // Rooftop pergola canopy & warm café deck tables
      m.box(4.4, 1.4, 6.0, 6.4, 2.8, 0.18, SJ.darkWood, SJ.bamboo, false);
      addWoodTable(m, -3.2, -5.2, 0.30, 2.2, 1.0);
      addWoodTable(m, 3.2, -5.2, 0.30, 2.2, 1.0);
      addCoconutPalm(m, -8.2, 5.4, 0.92, -0.5, 0.5);
      addCoconutPalm(m, 8.2, -5.4, 0.88, 0.6, -0.5);
      return m;
    },
  );

  /* =========================================================================
   * 6. URBIZ GARDEN — Boutique Coastal Garden Lodge
   * ========================================================================= */
  register(
    {
      id: 'sj-urbiz-garden',
      placeId: 8,
      name: 'Urbiz Garden Bed & Breakfast',
      shortName: 'Urbiz Garden',
      category: 'Garden Boutique Stay',
      sundanCategory: 'stay',
      area: 'Urbiztondo North, San Juan',
      lng: 120.323613,
      lat: 16.661841,
      rotDeg: -35,
      excludeRadiusM: 18,
      fullSculpted: true,
      zoom: 17.65,
      pitch: 58,
      bearing: 26,
      vibe: ['Lush Garden Courtyard', 'Barkada Rooms', 'Near Clean Beach'],
      bestTime: 'Quiet morning coffee in the garden before walking to Clean Beach',
      typicalSpend: '₱3,800–₱6,000 / shared room (2–4 pax)',
      insiderTip: 'Ideal for a barkada of 4 — split one spacious garden room right next to Clean Beach Coffee.',
      heightNote: 'Illustrative 2-story garden lodge with shaded verandas (~7.4 m ridge)',
      summary: 'A serene garden-courtyard bed & breakfast steps from the northern Urbiztondo surf break, designed with warm cream stucco wings, sage shutters, timber verandas, and a leafy pergola courtyard.',
      kind: 'sj_urbiz_garden',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 20.0, 17.0, 0.30, SJ.sage, SJ.sage, false);
      // Courtyard gravel & stepping path
      m.box(0, -1.8, 0.30, 11.0, 8.4, 0.14, SJ.sandDeck, SJ.alabaster, false);
      // L-shaped 2-story coastal garden lodge
      m.box(0, 4.2, 0.30, 16.8, 6.2, 5.1, SJ.stucco, SJ.alabaster, true);
      m.box(-5.6, -2.4, 0.30, 5.6, 7.6, 4.4, SJ.stucco, SJ.alabaster, true);
      // Shaded timber veranda & glass sliders
      m.box(0, 0.85, 0.7, 14.0, 0.25, 2.2, SJ.glass, SJ.glass, false);
      m.box(0, 0.85, 3.25, 14.0, 0.25, 1.8, SJ.glass, SJ.glass, false);
      m.box(0, 0.1, 2.95, 16.2, 2.0, 0.22, SJ.warmWood, SJ.bamboo, true);
      // Pitched coastal slate roofs
      m.rectFrustum(0, 4.2, 5.4, 18.2, 7.6, 7.45, 11.4, 1.4, SJ.slate, SJ.slate, true);
      m.rectFrustum(-5.6, -2.4, 4.7, 6.8, 8.8, 6.5, 1.2, 3.4, SJ.slate, SJ.slate, true);
      // White garden pergola & lush hedge beds
      m.box(3.4, -3.2, 0.44, 5.2, 4.6, 0.18, SJ.warmWood, SJ.bamboo, false);
      for (const px of [1.1, 5.7]) for (const py of [-5.2, -1.2]) {
        m.box(px, py, 0.62, 0.24, 0.24, 2.6, SJ.white, SJ.white, false);
      }
      m.box(3.4, -3.2, 3.22, 5.6, 5.0, 0.22, SJ.white, SJ.white, true);
      addScaleTree(m, 7.4, -5.8, 0.95, PAL.treeLeafA);
      addCoconutPalm(m, -8.8, -6.8, 0.92, -0.6, -0.5);
      addCoconutPalm(m, 8.6, 5.6, 0.94, 0.5, 0.5);
      return m;
    },
  );

  /* =========================================================================
   * 7. EL UNION COFFEE — Iconic Specialty Coffee House
   * ========================================================================= */
  register(
    {
      id: 'sj-el-union',
      placeId: 3,
      name: 'El Union Coffee',
      shortName: 'El Union Coffee',
      category: 'Specialty Coffee Landmark',
      sundanCategory: 'food',
      area: 'The Great Northwest · Urbiztondo',
      lng: 120.322399,
      lat: 16.659647,
      rotDeg: -12,
      excludeRadiusM: 12,
      fullSculpted: true,
      zoom: 17.8,
      pitch: 58,
      bearing: 22,
      vibe: ['Dirty Horchata', 'Grilled Cheese', 'Specialty Espresso'],
      bestTime: '8:00–10:00 AM (beat the afternoon queue!)',
      typicalSpend: '₱190–₱360 / person',
      insiderTip: 'Order the iconic Dirty Horchata and Indoor S’mores — morning visits have the shortest line.',
      heightNote: 'Illustrative rustic-modern timber coffee pavilion (~5.4 m ridge)',
      summary: 'San Juan’s beloved specialty coffee landmark tucked inside The Great Northwest compound, crafted with dark espresso timber cladding, a standing-seam metal roof, wide wooden porch deck, and sunlit café tables.',
      kind: 'sj_el_union',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Warm slatted wooden café deck
      m.box(0, 0, 0, 12.6, 11.4, 0.28, SJ.warmWood, SJ.sandDeck, false);
      // Coffee house main pavilion (dark espresso wood + crisp white trim)
      m.box(0, 1.4, 0.28, 9.6, 6.4, 3.4, SJ.darkWood, SJ.alabaster, true);
      // Glowing glass espresso counter window & awning
      m.box(0, -1.84, 0.9, 6.8, 0.24, 2.0, SJ.glass, SJ.glass, false);
      m.box(0, -2.55, 2.95, 7.6, 1.6, 0.18, SJ.warmWood, SJ.bamboo, true);
      // Standing-seam galvanized sloped café roof
      m.gableX(0, 1.4, 3.68, 10.8, 7.8, 1.75, SJ.silver, SJ.darkWood);
      // Outdoor porch tables & warm coffee umbrellas
      addWoodTable(m, -2.8, -3.8, 0.28, 2.2, 1.0);
      addWoodTable(m, 2.8, -3.8, 0.28, 2.2, 1.0);
      addStringLightPost(m, -5.2, -4.6, 0.28, 3.1);
      addStringLightPost(m, 5.2, -4.6, 0.28, 3.1);
      addScaleTree(m, -5.8, 4.4, 0.78, PAL.treeLeafB);
      addCoconutPalm(m, 5.8, 4.4, 0.82, 0.6, 0.3);
      return m;
    },
  );

  /* =========================================================================
   * 8. BEACH BUM FOOD PARK — Bustling Open-Air Coastal Food Park
   * ========================================================================= */
  register(
    {
      id: 'sj-beach-bum',
      placeId: 5,
      name: 'Beach Bum Food Park',
      shortName: 'Beach Bum Park',
      category: 'Open-Air Food Park',
      sundanCategory: 'food',
      area: 'Urbiztondo, San Juan',
      lng: 120.322182,
      lat: 16.65904,
      rotDeg: -19,
      excludeRadiusM: 18,
      fullSculpted: true,
      zoom: 17.65,
      pitch: 58,
      bearing: 24,
      vibe: ['Group Dinner Hub', 'Local Stalls', 'Lively Evenings'],
      bestTime: '6:00–9:30 PM for post-sunset barkada dinner',
      typicalSpend: '₱250–₱450 / person',
      insiderTip: 'Great for mixed groups — everyone picks a different stall (grilled seafood, rice bowls, drinks) and shares one table.',
      heightNote: 'Illustrative open-air coastal food park courtyard (~5.2 m awnings)',
      summary: 'A vibrant open-air food park steps from Urbiztondo Beach, featuring colorful timber-and-metal food stalls arranged around a breezy communal dining yard lit by overhead string lights.',
      kind: 'sj_beach_bum',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Open-air stone & timber dining court
      m.box(0, 0, 0, 22.0, 17.0, 0.26, SJ.sandDeck, SJ.alabaster, false);
      // U-shaped perimeter of 6 colorful local food stalls
      const stalls = [
        [-7.6, 5.4, 5.6, 3.6, SJ.teal],
        [0.0, 5.4, 6.2, 3.6, SJ.coral],
        [7.6, 5.4, 5.6, 3.6, SJ.mustard],
        [-8.2, -1.8, 4.0, 6.8, SJ.terracotta],
        [8.2, -1.8, 4.0, 6.8, SJ.teal],
      ];
      for (const [sx, sy, sw, sd, col] of stalls) {
        m.box(sx, sy, 0.26, sw, sd, 3.1, SJ.stucco, SJ.alabaster, true);
        m.rectFrustum(sx, sy, 3.36, sw + 0.8, sd + 0.8, 4.55, sw * 0.45, sd * 0.45, col, col, true);
      }
      // Central communal timber tables for barkadas
      for (const tx of [-3.2, 3.2]) {
        for (const ty of [-3.8, -0.4, 1.8]) {
          addWoodTable(m, tx, ty, 0.26, 2.5, 1.15);
        }
      }
      // Four string-light truss poles illuminating the food park at night
      for (const [lx, ly] of [[-5.0, -6.2], [5.0, -6.2], [-5.0, 2.6], [5.0, 2.6]]) {
        addStringLightPost(m, lx, ly, 0.26, 3.8);
      }
      addCoconutPalm(m, -10.2, -7.2, 0.90, -0.6, -0.5);
      addCoconutPalm(m, 10.2, -7.2, 0.92, 0.6, -0.5);
      return m;
    },
  );

  /* =========================================================================
   * 9. CLEAN BEACH COFFEE — Minimalist Beachfront Eco-Café
   * ========================================================================= */
  register(
    {
      id: 'sj-clean-beach',
      placeId: 9,
      name: 'Clean Beach Coffee',
      shortName: 'Clean Beach',
      category: 'Beachfront Eco-Café',
      sundanCategory: 'food',
      area: 'Urbiztondo North, San Juan',
      lng: 120.323797,
      lat: 16.662071,
      rotDeg: -34,
      excludeRadiusM: 16,
      fullSculpted: true,
      zoom: 17.7,
      pitch: 58,
      bearing: 28,
      vibe: ['Oceanfront Minimalism', 'Morning Brew', 'Eco-Conscious'],
      bestTime: '7:30–10:30 AM (quiet sea breeze & morning light)',
      typicalSpend: '₱200–₱420 / person',
      insiderTip: 'Bring a reusable tumbler — Clean Beach sits directly on the sand with panoramic views of the surf.',
      heightNote: 'Illustrative minimalist whitewashed beachfront café (~5.6 m canopy)',
      summary: 'A bright minimalist eco-café right on the golden sand of Urbiztondo North, styled with crisp whitewashed walls, warm timber slat screens, wide ocean-facing decks, and canvas shade sails.',
      kind: 'sj_clean_beach',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Wide oceanfront timber & sand deck
      m.box(0, 0, 0, 17.0, 14.0, 0.28, SJ.warmWood, SJ.sandDeck, false);
      // Minimalist whitewashed café building
      m.box(0, 2.2, 0.28, 13.6, 6.8, 3.8, SJ.white, SJ.alabaster, true);
      // Panoramic coastal glass facade facing the waves (-y)
      m.box(0, -1.24, 0.65, 10.4, 0.22, 2.6, SJ.glass, SJ.glass, false);
      // Signature vertical timber slat screens framing the glass
      for (const tx of [-6.0, -5.4, 5.4, 6.0]) {
        m.box(tx, -1.3, 0.4, 0.22, 0.24, 3.2, SJ.warmWood, SJ.warmWood, false);
      }
      // Crisp overhanging white parapet roof
      m.box(0, 2.0, 4.08, 14.8, 8.2, 0.46, SJ.white, SJ.alabaster, true);
      // Breezy white canvas shade sail over the beachfront deck
      for (const px of [-5.8, 0, 5.8]) {
        m.prism(px, -5.6, 0.28, 0.09, 3.2, 0.07, 5, SJ.silver, null, 0, false);
      }
      m.box(0, -3.5, 3.1, 12.2, 4.6, 0.14, SJ.white, SJ.stucco, true);
      addWoodTable(m, -3.4, -4.0, 0.28, 2.1, 1.0);
      addWoodTable(m, 3.4, -4.0, 0.28, 2.1, 1.0);
      addSurfboardRack(m, -7.2, 1.2, 0.28, 4, false);
      addCoconutPalm(m, 7.8, -5.2, 0.96, 0.6, -0.6);
      addCoconutPalm(m, -7.8, -5.6, 0.90, -0.7, -0.5);
      return m;
    },
  );

  /* =========================================================================
   * 10. OLAS BANDITOS — California-Mexican Surf Cantina
   * ========================================================================= */
  register(
    {
      id: 'sj-olas-banditos',
      placeId: 10,
      name: 'Olas Banditos',
      shortName: 'Olas Banditos',
      category: 'Surf-Shack Taqueria',
      sundanCategory: 'food',
      area: 'Urbiztondo, San Juan',
      lng: 120.321519,
      lat: 16.656959,
      rotDeg: -28,
      excludeRadiusM: 12,
      fullSculpted: true,
      zoom: 17.8,
      pitch: 58,
      bearing: 20,
      vibe: ['Fish Tacos & Burritos', 'Post-Surf Brunch', 'Lively Cantina'],
      bestTime: '11:30 AM post-surf brunch or 7:00 PM taco night',
      typicalSpend: '₱250–₱450 / person',
      insiderTip: 'Crispy fish tacos and loaded nachos pair great after a morning surf session.',
      heightNote: 'Illustrative Baja-inspired surf cantina (~5.2 m ridge)',
      summary: 'A sun-baked Baja-inspired taqueria along Urbiztondo’s main strip, marked by warm stucco walls, terracotta tile roof, coral-and-cream awning, and a lively open-air sidewalk taco deck.',
      kind: 'sj_olas_banditos',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 12.0, 11.2, 0.26, SJ.sandDeck, SJ.alabaster, false);
      m.box(0, 1.2, 0.26, 9.8, 6.8, 3.3, SJ.stucco, SJ.alabaster, true);
      m.box(0, -2.24, 0.85, 7.2, 0.24, 1.9, SJ.darkGlass, SJ.darkGlass, false);
      // Striped coral & cream cantina awning
      for (let i = 0; i < 5; i++) {
        m.box(-3.6 + i * 1.8, -3.1, 2.75, 1.75, 1.8, 0.22, i % 2 === 0 ? SJ.coral : SJ.white, i % 2 === 0 ? SJ.coral : SJ.white, true);
      }
      m.gableX(0, 1.2, 3.56, 10.8, 8.0, 1.75, SJ.terracotta, SJ.stucco);
      addWoodTable(m, -2.4, -4.2, 0.26, 2.0, 0.95);
      addWoodTable(m, 2.4, -4.2, 0.26, 2.0, 0.95);
      addStringLightPost(m, -4.8, -4.6, 0.26, 3.0);
      addStringLightPost(m, 4.8, -4.6, 0.26, 3.0);
      return m;
    },
  );

  /* =========================================================================
   * 11. MAKAI BOWLS — Tropical Smoothie Bowl Hut
   * ========================================================================= */
  register(
    {
      id: 'sj-makai-bowls',
      placeId: 11,
      name: 'Makai Bowls',
      shortName: 'Makai Bowls',
      category: 'Smoothie Bowl Shack',
      sundanCategory: 'food',
      area: 'Urbiztondo Beach Path, San Juan',
      lng: 120.321961,
      lat: 16.659585,
      rotDeg: -22,
      excludeRadiusM: 11,
      fullSculpted: true,
      zoom: 17.85,
      pitch: 58,
      bearing: 24,
      vibe: ['Acai & Mango Bowls', 'Healthy Post-Surf', 'Beach Shack'],
      bestTime: '8:30–11:30 AM right after your morning surf',
      typicalSpend: '₱240–₱340 / person',
      insiderTip: 'Grab a chilled tropical smoothie bowl right off the beach access lane next to El Union.',
      heightNote: 'Illustrative bamboo-and-thatch beach hut (~4.8 m ridge)',
      summary: 'A breezy bamboo-and-nipa tropical smoothie-bowl shack steps off Urbiztondo Beach, distinguished by its turquoise fascia trim, thatched pitched roof, and open-air wooden serving counter.',
      kind: 'sj_makai_bowls',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 10.2, 9.6, 0.24, SJ.warmWood, SJ.sandDeck, false);
      m.box(0, 0.8, 0.24, 7.4, 5.4, 2.9, SJ.bamboo, SJ.alabaster, true);
      m.box(0, -1.94, 1.1, 4.8, 0.22, 1.35, SJ.darkGlass, SJ.darkGlass, false);
      m.box(0, -2.05, 0.95, 5.4, 0.65, 0.18, SJ.teal, SJ.seaGlass, false);
      m.rectFrustum(0, 0.8, 3.14, 8.8, 6.8, 4.85, 2.2, 0.6, SJ.thatch, SJ.bamboo, true);
      addBeachUmbrella(m, -2.6, -3.4, 0.24, SJ.seaGlass);
      addCoconutPalm(m, 4.2, -3.2, 0.84, 0.6, -0.5);
      return m;
    },
  );

  /* =========================================================================
   * 12. SURF SHACK LA UNION — Wood-Fired Pizza & Live Music Hangout
   * ========================================================================= */
  register(
    {
      id: 'sj-surf-shack',
      placeId: 13,
      name: 'Surf Shack La Union',
      shortName: 'Surf Shack',
      category: 'Beachfront Grill & Live Music',
      sundanCategory: 'food',
      area: 'Urbiztondo South, San Juan',
      lng: 120.320715,
      lat: 16.656141,
      rotDeg: -36,
      excludeRadiusM: 14,
      fullSculpted: true,
      zoom: 17.7,
      pitch: 58,
      bearing: 20,
      vibe: ['Wood-Fired Pizza', 'Live Acoustic Bands', 'Nightlife'],
      bestTime: '7:00–11:00 PM for live bands & brick-oven pizza',
      typicalSpend: '₱320–₱650 / person',
      insiderTip: 'A classic Elyu evening stop — arrive before 7:30 PM on Saturdays to snag an upper deck table.',
      heightNote: 'Illustrative 2-story timber beach house & stage deck (~7.6 m ridge)',
      summary: 'One of Urbiztondo’s longest-running coastal hangouts, styled as a two-story rustic timber beach house with a steep tropical gable roof, open acoustic stage veranda, and warm evening lights.',
      kind: 'sj_surf_shack',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 14.0, 12.0, 0.28, SJ.warmWood, SJ.sandDeck, false);
      m.box(0, 1.0, 0.28, 10.8, 7.6, 4.8, SJ.warmWood, SJ.bamboo, true);
      m.box(0, -2.84, 0.7, 8.2, 0.24, 2.2, SJ.darkGlass, SJ.darkGlass, false);
      m.box(0, -2.84, 3.25, 8.2, 0.24, 1.5, SJ.glass, SJ.glass, false);
      // Upper balcony & railing
      m.box(0, -3.75, 2.95, 10.6, 2.0, 0.22, SJ.darkWood, SJ.bamboo, true);
      m.box(0, -4.68, 3.17, 10.6, 0.16, 0.85, SJ.white, SJ.white, false);
      // Steep tropical gable roof
      m.gableX(0, 1.0, 5.08, 12.2, 9.0, 2.55, SJ.terracotta, SJ.warmWood);
      // Brick pizza-oven nook & warm stage lights
      m.prism(-5.4, -3.8, 0.28, 1.25, 2.4, 0.9, 8, SJ.terracotta, SJ.coral, 0, false);
      addStringLightPost(m, 5.4, -4.6, 0.28, 3.4);
      addCoconutPalm(m, -6.2, 4.4, 0.92, -0.6, 0.4);
      return m;
    },
  );

  /* =========================================================================
   * 13. SAN JUAN HERITAGE PLAZA & PARISH — Poblacion Town Center
   * ========================================================================= */
  register(
    {
      id: 'sj-town-plaza',
      placeId: null,
      name: 'San Juan Heritage Plaza & Parish',
      shortName: 'San Juan Plaza',
      category: 'Heritage & Civic Landmark',
      sundanCategory: 'beach',
      area: 'Poblacion, San Juan',
      lng: 120.34085,
      lat: 16.67155,
      rotDeg: -14,
      excludeRadiusM: 28,
      fullSculpted: true,
      zoom: 17.3,
      pitch: 58,
      bearing: 16,
      vibe: ['Town Center', 'Heritage Parish', 'Local Market'],
      bestTime: 'Morning stroll or Sunday plaza market',
      typicalSpend: '₱0 · 5 min tricycle north of Urbiztondo',
      insiderTip: 'Take a quick tricycle north from Urbiztondo to explore San Juan’s historic town plaza and local eateries.',
      heightNote: 'Illustrative heritage parish facade & civic square (~16.5 m bell tower)',
      summary: 'The historic heart of San Juan Poblacion north of Urbiztondo, pairing St. John the Baptist Parish’s white arched facade and bell tower with a shaded civic plaza lawn along MacArthur Highway.',
      kind: 'sj_town_plaza',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Shaded civic plaza stone terrace
      m.box(0, 0, 0, 30.0, 22.0, 0.36, PAL.plinth, SJ.alabaster, false);
      // Heritage white parish nave + scrolled pediment facade
      m.box(0, 2.5, 0.36, 15.6, 22.0, 8.2, SJ.white, SJ.alabaster, true);
      m.gableY(0, 2.5, 8.56, 16.4, 22.4, 3.6, SJ.terracotta, SJ.white);
      // Grand arched front portal & rose window
      m.box(0, -8.56, 0.36, 16.6, 1.4, 11.4, SJ.white, SJ.alabaster, true);
      m.box(0, -9.32, 0.8, 4.2, 0.24, 4.2, SJ.darkWood, SJ.darkWood, false);
      m.prism(0, -9.35, 6.2, 1.4, 6.5, 1.4, 12, SJ.glass, SJ.glass, 0, false);
      // Flanking colonial bell tower
      m.box(9.8, -6.8, 0.36, 4.6, 4.6, 12.8, SJ.white, SJ.alabaster, true);
      m.rectFrustum(9.8, -6.8, 13.16, 5.2, 5.2, 16.4, 0.4, 0.4, SJ.terracotta, SJ.terracotta, true);
      // Plaza shade trees
      addScaleTree(m, -11.5, -7.2, 1.05, PAL.treeLeafA);
      addScaleTree(m, -11.5, 2.2, 0.96, PAL.treeLeafB);
      addCoconutPalm(m, 12.2, 4.2, 0.95, 0.6, 0.4);
      return m;
    },
  );

  // Enrich signature San Fernando La Union tourist highlights so tapping them also shows rich traveler details!
  const SF_TRAVELER_EXTRAS = {
    'ma-cho-temple': {
      area: 'San Fernando City · 12 min south of Urbiztondo',
      sundanCategory: 'beach',
      vibe: ['Hilltop Taoist Temple', 'Panoramic Sea View', 'Cultural Icon'],
      bestTime: '8:00–11:00 AM or late afternoon',
      typicalSpend: '₱0 admission (donations welcome)',
      insiderTip: 'Easy 15-minute jeepney or trike side-trip south from San Juan along MacArthur Highway.',
    },
    'sf-city-fountain': {
      area: 'Downtown San Fernando City',
      sundanCategory: 'beach',
      vibe: ['Dancing Fountain', 'Evening Light Show', 'Civic Promenade'],
      bestTime: '6:30–9:00 PM for the illuminated water show',
      typicalSpend: '₱0 public plaza',
      insiderTip: 'Switch the map to Night mode to watch the choreographed 3D dancing fountain light show!',
    },
    'thunderbird-poro': {
      area: 'Poro Point · San Fernando City',
      sundanCategory: 'stay',
      vibe: ['Santorini Architecture', 'Cliffside Views', 'Resort & Sunset'],
      bestTime: '4:30–6:30 PM for dramatic cliffside golden hour',
      typicalSpend: '₱500–₱1,000 consumable day-pass · luxury stays',
      insiderTip: 'Combine with Poro Point Lighthouse nearby for a scenic La Union afternoon loop.',
    },
    'poro-point-lighthouse': {
      area: 'Poro Point Baywalk · San Fernando City',
      sundanCategory: 'beach',
      vibe: ['Historic Lighthouse', 'Baywalk Sunset', 'Ocean Breeze'],
      bestTime: '5:00–6:30 PM',
      typicalSpend: '₱0 public scenic point',
      insiderTip: 'Great golden-hour photo spot overlooking Lingayen Gulf and the West Philippine Sea.',
    },
    'st-william-cathedral': {
      area: 'Downtown San Fernando City',
      sundanCategory: 'beach',
      vibe: ['Heritage Architecture', 'City Plaza', 'Historic Center'],
      bestTime: 'Morning or late afternoon',
      typicalSpend: '₱0',
      insiderTip: 'Right beside City Plaza and City Fountain — easy walking loop in downtown San Fernando.',
    },
    'sf-city-hall': {
      area: 'Downtown San Fernando City',
      sundanCategory: 'beach',
      vibe: ['Modern Civic Landmark', 'Lion’s Park', 'Downtown Hub'],
      bestTime: 'Anytime',
      typicalSpend: '₱0',
      insiderTip: 'Directly faces City Fountain and City Plaza across Francisco Ortega Highway.',
    },
    'sm-city-la-union': {
      area: 'Brgy. Biday · San Fernando City',
      sundanCategory: 'food',
      vibe: ['Coastal Wave Mall', 'Dining & Supplies', '10 min from Elyu'],
      bestTime: '10:00 AM–9:00 PM',
      typicalSpend: '₱200–₱600 dining / essentials',
      insiderTip: 'Handy stop along Diversion Rd if you need surf gear, cash/ATMs, or air-conditioned dining near San Juan.',
    },
  };

  if (Array.isArray(global.VERIFIED_LANDMARKS)) {
    for (const lm of global.VERIFIED_LANDMARKS) {
      const extra = SF_TRAVELER_EXTRAS[lm.id];
      if (extra) Object.assign(lm, extra);
      else if (!lm.area) lm.area = 'San Fernando City, La Union';
    }
  }
})(window);
