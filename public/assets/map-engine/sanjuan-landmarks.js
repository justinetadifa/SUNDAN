/* SUNDAN — Bespoke 3D Architectural Tourist Landmarks for San Juan, La Union
 *
 * 18 hand-sculpted coastal architectural landmarks across Urbiztondo & San Juan Poblacion
 * crafted in the exact sunlit scale-model language of landmarks.js (MeshBuilder + harmonized
 * palette + Day / Golden Hour / Night shaders), plus rich editorial traveler intelligence.
 */
(function (global) {
  const kit = global.SUNDAN_LANDMARK_KIT;
  if (!kit) return;
  const { MeshBuilder, PAL, addScaleTree, register } = kit;

  // Sunlit San Juan coastal material palette (harmonized by MeshBuilder)
  const SJ = {
    sandDeck: [0.92, 0.87, 0.76],
    warmSand: [0.95, 0.90, 0.78],
    warmWood: [0.69, 0.50, 0.34],
    honeyWood: [0.78, 0.60, 0.40],
    darkWood: [0.40, 0.29, 0.21],
    bamboo: [0.82, 0.72, 0.50],
    thatch: [0.76, 0.63, 0.42],
    terracotta: [0.82, 0.46, 0.34],
    coral: [0.96, 0.48, 0.30],
    teal: [0.05, 0.49, 0.47],
    seaGlass: [0.56, 0.87, 0.83],
    poolWater: [0.20, 0.76, 0.87],
    poolHi: [0.55, 0.92, 0.98],
    navyBox: [0.15, 0.26, 0.36],
    steelBlue: [0.24, 0.42, 0.56],
    mustard: [0.91, 0.72, 0.28],
    sage: [0.58, 0.73, 0.57],
    botanical: [0.42, 0.64, 0.34],
    stucco: [0.96, 0.94, 0.88],
    limestone: [0.91, 0.89, 0.84],
    white: PAL.pureWhite,
    alabaster: PAL.alabaster,
    glass: PAL.tealGlass,
    darkGlass: PAL.windowDark,
    warmGlow: [0.98, 0.84, 0.54],
    silver: PAL.silverPanel,
    slate: PAL.slateRoof,
    lantern: [1.0, 0.82, 0.36],
    palmTrunk: [0.52, 0.40, 0.29],
    palmLeafA: [0.33, 0.62, 0.27],
    palmLeafB: [0.47, 0.73, 0.32],
    bougainvillea: [0.86, 0.30, 0.48],
  };

  function addCoconutPalm(m, cx, cy, scale = 1.0, leanX = 0.7, leanY = -0.3) {
    const segs = 4;
    const totalH = 6.4 * scale;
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
    m.prism(px, py, pz - 0.24 * scale, 0.32 * scale, pz + 0.18 * scale, 0.16 * scale, 6, SJ.darkWood, SJ.palmLeafA, 0, false);
    const fronds = 8;
    for (let f = 0; f < fronds; f++) {
      const a = (f / fronds) * Math.PI * 2 + (cx * 0.3);
      const dx = Math.cos(a), dy = Math.sin(a);
      const rx = -dy, ry = dx;
      const fLen = (2.3 + (f % 2) * 0.45) * scale;
      const fWid = 0.46 * scale;
      const col = f % 2 === 0 ? SJ.palmLeafA : SJ.palmLeafB;
      const p0 = [px, py, pz + 0.12 * scale];
      const pm = [px + dx * fLen * 0.55, py + dy * fLen * 0.55, pz + 0.54 * scale];
      const p1 = [px + dx * fLen, py + dy * fLen, pz - 0.56 * scale];
      const ml = [pm[0] - rx * fWid, pm[1] - ry * fWid, pm[2] - 0.08 * scale];
      const mr = [pm[0] + rx * fWid, pm[1] + ry * fWid, pm[2] - 0.08 * scale];
      m.tri(p0, ml, p1, col, true);
      m.tri(p0, p1, mr, col, false);
    }
  }

  function addTropicalShrub(m, cx, cy, z0, r = 0.85, blossom = false) {
    m.prism(cx, cy, z0, r, z0 + r * 0.72, r * 0.65, 7, SJ.palmLeafA, SJ.palmLeafB, 0, false);
    if (blossom) {
      m.prism(cx + r * 0.25, cy - r * 0.18, z0 + r * 0.55, r * 0.36, z0 + r * 0.95, r * 0.18, 6, SJ.bougainvillea, SJ.coral, 0, false);
    }
  }

  function addSurfboardRack(m, cx, cy, z0, count = 6, horizontal = true) {
    const span = count * 0.54 + 0.6;
    const cols = [SJ.coral, SJ.teal, SJ.mustard, SJ.white, SJ.seaGlass, SJ.terracotta];
    if (horizontal) {
      m.box(cx, cy, z0, span, 0.85, 0.12, SJ.warmWood, SJ.bamboo, false);
      m.box(cx, cy + 0.24, z0 + 0.95, span, 0.14, 0.12, SJ.darkWood, SJ.warmWood, false);
      for (let i = 0; i < count; i++) {
        const bx = cx - (span * 0.5 - 0.55) + i * 0.54;
        const c = cols[i % cols.length];
        m.box(bx, cy, z0 + 0.12, 0.26, 0.44, 2.08, c, c, false);
        m.prism(bx, cy, z0 + 2.20, 0.17, z0 + 2.60, 0.03, 5, c, c, 0, false);
      }
    } else {
      m.box(cx, cy, z0, 0.85, span, 0.12, SJ.warmWood, SJ.bamboo, false);
      m.box(cx + 0.24, cy, z0 + 0.95, 0.14, span, 0.12, SJ.darkWood, SJ.warmWood, false);
      for (let i = 0; i < count; i++) {
        const by = cy - (span * 0.5 - 0.55) + i * 0.54;
        const c = cols[i % cols.length];
        m.box(cx, by, z0 + 0.12, 0.44, 0.26, 2.08, c, c, false);
        m.prism(cx, by, z0 + 2.20, 0.17, z0 + 2.60, 0.03, 5, c, c, 0, false);
      }
    }
  }

  function addBeachUmbrella(m, cx, cy, z0, canopyCol = SJ.coral, loungers = true) {
    m.prism(cx, cy, z0, 0.07, z0 + 2.25, 0.05, 5, SJ.white, null, 0, false);
    m.prism(cx, cy, z0 + 1.92, 1.48, z0 + 2.54, 0.12, 8, canopyCol, SJ.white, 0, true);
    if (loungers) {
      m.box(cx - 0.85, cy - 0.15, z0, 0.70, 1.85, 0.34, SJ.warmWood, SJ.white, false);
      m.box(cx + 0.85, cy - 0.15, z0, 0.70, 1.85, 0.34, SJ.warmWood, SJ.white, false);
    }
  }

  function addStringLightPost(m, cx, cy, z0, h = 3.5) {
    m.prism(cx, cy, z0, 0.08, z0 + h, 0.06, 5, SJ.darkWood, null, 0, false);
    m.prism(cx, cy, z0 + h, 0.22, z0 + h + 0.30, 0.15, 6, SJ.lantern, SJ.lantern, 0, false);
  }

  function addWoodTable(m, cx, cy, z0, sx = 2.0, sy = 1.05) {
    m.box(cx, cy, z0 + 0.68, sx, sy, 0.14, SJ.warmWood, SJ.honeyWood, false);
    m.box(cx, cy - sy * 0.74, z0 + 0.36, sx * 0.92, 0.34, 0.10, SJ.darkWood, SJ.warmWood, false);
    m.box(cx, cy + sy * 0.74, z0 + 0.36, sx * 0.92, 0.34, 0.10, SJ.darkWood, SJ.warmWood, false);
  }

  function addPergola(m, cx, cy, z0, w, d, h = 2.75, beamCol = SJ.warmWood, postCol = SJ.darkWood) {
    for (const px of [-w * 0.46, w * 0.46]) {
      for (const py of [-d * 0.46, d * 0.46]) {
        m.box(cx + px, cy + py, z0, 0.22, 0.22, h, postCol, postCol, false);
      }
    }
    const slats = Math.max(4, Math.round(w / 1.15));
    for (let i = 0; i < slats; i++) {
      const sx = cx - w * 0.48 + (i / (slats - 1)) * w * 0.96;
      m.box(sx, cy, z0 + h, 0.16, d, 0.16, beamCol, SJ.bamboo, true);
    }
    m.box(cx, cy - d * 0.46, z0 + h - 0.14, w, 0.18, 0.18, postCol, beamCol, false);
    m.box(cx, cy + d * 0.46, z0 + h - 0.14, w, 0.18, 0.18, postCol, beamCol, false);
  }

  /* =========================================================================
   * 1. URBIZTONDO SURF POINT & LIFEGUARD TOWER (placeId: 7) — Planted on Sand!
   * ========================================================================= */
  register(
    {
      id: 'sj-surf-point',
      placeId: 7,
      name: 'Urbiztondo Surf Point & Lifeguard Tower',
      shortName: 'Urbiztondo Surf Point',
      category: 'Surf Break & Surf School',
      sundanCategory: 'surf',
      area: 'Urbiztondo Beachfront · South Point',
      lng: 120.32048,
      lat: 16.65752,
      rotDeg: -32,
      excludeRadiusM: 14,
      fullSculpted: true,
      featuredTour: true,
      photo: 'assets/images/surf.jpg',
      tagline: 'Where first-timers stand up on mellow golden-hour swells',
      zoom: 17.7,
      pitch: 58,
      bearing: 26,
      vibe: ['Beginner Longboards', 'Surf Instructors', 'Iconic Point Break'],
      bestTime: '6:00–9:00 AM (glassy morning sets)',
      hours: '6:00 AM – 6:00 PM daily',
      crowdLevel: 'Active · Beginner-Friendly',
      walkFromSurf: '0 min — right on the surf line',
      typicalSpend: '₱500–₱700 / hr (board + local coach)',
      highlights: [
        '1-on-1 local surf lesson with soft-top longboard',
        'Elevated timber lifeguard watchtower for swell spotting',
        'Colorful surfboard rental huts & shaded bamboo rest decks',
      ],
      insiderTip: 'Arrive before 8:00 AM for cleaner glassy faces and less lineup traffic; Oct–Mar brings the biggest northern swells.',
      nearbyIds: ['sj-surf-resort', 'sj-kahuna', 'sj-urbiztondo-beach'],
      heightNote: 'Elevated coastal lifeguard watchtower, surf racks & bamboo school kubos (~7.5 m)',
      summary: 'The beating heart of the Surfing Capital of the Northern Philippines — a breezy timber watchtower overlooking the sandy reef break, flanked by nipa surf-school huts, standing rows of colorful longboards, and swaying beachfront palms.',
      kind: 'sj_surf_point',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Natural timber boardwalk resting cleanly on the golden beach sand
      m.box(0, 0, 0, 22.0, 7.0, 0.24, SJ.warmWood, SJ.sandDeck, false);
      // Iconic elevated Surf Lifeguard Watchtower
      for (const sx of [-1.75, 1.75]) {
        for (const sy of [-1.75, 1.75]) {
          m.box(sx, sy, 0.24, 0.34, 0.34, 3.3, SJ.darkWood, SJ.darkWood, true);
        }
      }
      // Diagonal timber cross-bracing & access stairs
      m.box(0, 0, 3.54, 4.7, 4.7, 0.28, SJ.warmWood, SJ.honeyWood, true);
      m.box(0, 2.8, 1.7, 1.4, 1.8, 0.22, SJ.warmWood, SJ.bamboo, false);
      m.box(0, 0, 3.82, 3.3, 3.3, 2.15, SJ.white, SJ.alabaster, true);
      m.box(0, -1.68, 4.45, 2.5, 0.18, 1.15, SJ.glass, SJ.glass, false);
      m.box(0, 1.68, 4.45, 2.5, 0.18, 1.15, SJ.glass, SJ.glass, false);
      m.box(-1.68, 0, 4.45, 0.18, 2.3, 1.15, SJ.glass, SJ.glass, false);
      m.box(1.68, 0, 4.45, 0.18, 2.3, 1.15, SJ.glass, SJ.glass, false);
      // Crisp coastal teal hipped watchtower roof + flagpole
      m.rectFrustum(0, 0, 5.97, 5.4, 5.4, 7.55, 0.38, 0.38, SJ.teal, SJ.white, true);
      m.prism(2.1, -2.1, 3.82, 0.06, 8.1, 0.04, 5, SJ.white, null, 0, false);
      m.box(2.65, -2.1, 7.55, 1.1, 0.08, 0.62, SJ.coral, SJ.coral, false);
      // Flanking nipa surf-school huts
      for (const kx of [-7.6, 7.6]) {
        m.box(kx, 0.4, 0.24, 4.2, 3.6, 0.22, SJ.warmWood, SJ.bamboo, false);
        for (const px of [-1.8, 1.8]) for (const py of [-1.5, 1.5]) {
          m.box(kx + px, 0.4 + py, 0.46, 0.22, 0.22, 2.4, SJ.darkWood, SJ.darkWood, false);
        }
        m.rectFrustum(kx, 0.4, 2.86, 5.0, 4.4, 4.45, 0.85, 0.45, SJ.thatch, SJ.bamboo, true);
      }
      addSurfboardRack(m, -4.1, -2.0, 0.24, 5, true);
      addSurfboardRack(m, 4.1, -2.0, 0.24, 5, true);
      addBeachUmbrella(m, -9.2, -4.4, 0.0, SJ.coral);
      addBeachUmbrella(m, 0.0, -4.8, 0.0, SJ.teal);
      addBeachUmbrella(m, 9.2, -4.4, 0.0, SJ.mustard);
      addCoconutPalm(m, -11.4, 2.4, 1.05, -0.8, -0.5);
      addCoconutPalm(m, 11.4, 2.2, 0.96, 0.7, -0.6);
      return m;
    },
  );

  /* =========================================================================
   * 2. URBIZTONDO BEACHFRONT & SUNSET LOUNGE (placeId: 4) — Squarely on Sand!
   * ========================================================================= */
  register(
    {
      id: 'sj-urbiztondo-beach',
      placeId: 4,
      name: 'Urbiztondo Beach & Sunset Boardwalk',
      shortName: 'Urbiztondo Beach',
      category: 'Golden-Sand Beachfront',
      sundanCategory: 'beach',
      area: 'Central Urbiztondo · San Juan',
      lng: 120.32168,
      lat: 16.65896,
      rotDeg: -16,
      excludeRadiusM: 14,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/tide.jpg',
      tagline: 'Wide golden shoreline framed by striped cabanas & glowing dusk skies',
      zoom: 17.65,
      pitch: 58,
      bearing: 24,
      vibe: ['Golden Hour Sunset', 'Beach Loungers', 'Free Public Shore'],
      bestTime: '5:00–6:20 PM for burning coral West Philippine Sea sunsets',
      hours: 'Open 24 hours (public beach)',
      crowdLevel: 'Breezy · Sunset Hub',
      walkFromSurf: '2 min walk north along the sand',
      typicalSpend: '₱0 public access · ₱150–₱300 beachfront drinks',
      highlights: [
        'Unobstructed sunset promenade facing the West Philippine Sea',
        'Shaded coastal bamboo cabanas, beanbags & beach volleyball',
        'Direct sand-path entrance into Beach Bum Park & El Union Coffee',
      ],
      insiderTip: 'Switch to Golden Hour lighting on the top bar to preview how Urbiztondo Beach glows around 5:30 PM.',
      nearbyIds: ['sj-beach-bum', 'sj-el-union', 'sj-kabsat'],
      heightNote: 'Timber sunset boardwalk, bamboo lounge cabanas & striped umbrellas (~4.6 m)',
      summary: 'Central Urbiztondo’s broad golden sandy expanse right off the El Union and Beach Bum lanes, complete with a timber sunset boardwalk, thatched open-air beach cabanas, colorful loungers, and tall leaning palms.',
      kind: 'sj_urbiztondo_beach',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Curved timber beachfront promenade & sand lounge terrace
      m.box(0, 0, 0, 22.0, 6.2, 0.24, SJ.warmWood, SJ.sandDeck, false);
      // Twin thatched sunset lounge cabanas with woven beanbags
      for (const kx of [-5.8, 5.8]) {
        m.box(kx, 0.3, 0.24, 5.2, 4.0, 0.22, SJ.honeyWood, SJ.bamboo, false);
        for (const px of [-2.2, 2.2]) for (const py of [-1.6, 1.6]) {
          m.box(kx + px, 0.3 + py, 0.46, 0.22, 0.22, 2.55, SJ.darkWood, SJ.darkWood, false);
        }
        m.rectFrustum(kx, 0.3, 3.01, 6.0, 4.8, 4.55, 1.2, 0.5, SJ.thatch, SJ.bamboo, true);
        addWoodTable(m, kx, 0.3, 0.46, 2.2, 1.0);
      }
      // Central timber pergola arch opening to the sand path
      addPergola(m, 0, 0.4, 0.24, 4.4, 3.8, 2.9, SJ.warmWood, SJ.darkWood);
      addSurfboardRack(m, 0, -1.8, 0.24, 4, true);
      // Beach umbrellas & loungers facing the water
      addBeachUmbrella(m, -8.8, -4.4, 0.0, SJ.coral);
      addBeachUmbrella(m, -2.8, -4.7, 0.0, SJ.seaGlass);
      addBeachUmbrella(m, 3.2, -4.7, 0.0, SJ.mustard);
      addBeachUmbrella(m, 9.2, -4.4, 0.0, SJ.teal);
      addStringLightPost(m, -10.5, 2.5, 0.24, 3.4);
      addStringLightPost(m, 10.5, 2.5, 0.24, 3.4);
      addCoconutPalm(m, -11.6, 2.0, 1.04, -0.7, -0.6);
      addCoconutPalm(m, 11.6, 1.8, 0.96, 0.8, -0.5);
      addCoconutPalm(m, 0.2, 4.4, 0.92, -0.3, -0.6);
      return m;
    },
  );

  /* =========================================================================
   * 3. SAN JUAN SURF TOWN GATEWAY ARCH & DROP-OFF (placeId: 1, extra: 12)
   * ========================================================================= */
  register(
    {
      id: 'sj-gateway-arch',
      placeId: 1,
      extraPlaceIds: [12],
      name: 'Urbiztondo Welcome Arch & Transit Hub',
      shortName: 'Urbiztondo Gateway',
      category: 'Surf Town Gateway & Drop-Off',
      sundanCategory: 'ride',
      area: 'MacArthur Highway · Urbiztondo Entry',
      lng: 120.32128,
      lat: 16.65664,
      rotDeg: -42,
      excludeRadiusM: 9,
      fullSculpted: true,
      featuredTour: true,
      photo: 'assets/images/sky.jpg',
      tagline: 'First step off the Manila bus into La Union’s sunlit surf strip',
      zoom: 17.8,
      pitch: 56,
      bearing: 28,
      vibe: ['Manila Bus Drop-Off', 'Trike Stand', 'Surf Town Welcome'],
      bestTime: 'Any arrival — early morning buses land around 4–6 AM',
      hours: '24/7 Partas, Viron & Dominion bus corridor',
      crowdLevel: 'Bustling · Easy Transfers',
      walkFromSurf: '3 min walk straight to the surf break',
      typicalSpend: '₱450–₱750 Manila bus · ₱50–₱100 local trike',
      highlights: [
        'Iconic sculpted wave-crest gateway arch spanning MacArthur Highway',
        'Shaded commuter waiting shed & painted surfboard welcome sign',
        'Direct footpath linking to Vessel Hostel, Olas Banditos & Surf Point',
      ],
      insiderTip: 'Ask the Partas/Viron conductor for "Urbiztondo 7-Eleven / Sebay / Surf Resort" — everything in Surf Town is a short walk from here.',
      nearbyIds: ['sj-vessel', 'sj-olas-banditos', 'sj-surf-shack'],
      heightNote: 'Architectural coastal highway gateway arch (~8.2 m span clearance)',
      summary: 'The lively entry landmark of Urbiztondo along MacArthur Highway where Manila buses drop travelers off right beside surf cafes, container hostels, and tricycles ready to whisk you up and down the coast.',
      kind: 'sj_gateway_arch',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Twin crisp whitewashed coastal gate piers flanking MacArthur Highway (clear span > 11m so traffic drives cleanly underneath!)
      for (const sx of [-6.4, 6.4]) {
        m.box(sx, 0, 0, 1.85, 2.2, 1.4, SJ.limestone, SJ.alabaster, true);
        m.box(sx, 0, 1.4, 1.35, 1.6, 4.9, SJ.white, SJ.alabaster, true);
        m.box(sx, 0, 2.4, 1.45, 0.45, 2.8, SJ.teal, SJ.teal, false);
        m.prism(sx, 0, 6.3, 0.95, 7.1, 0.35, 4, SJ.coral, SJ.coral, 0, true);
      }
      // Sweeping overhead highway portal beam with coastal wave crest trim
      m.box(0, 0, 5.85, 14.6, 1.25, 1.15, SJ.white, SJ.alabaster, true);
      m.box(0, 0, 7.0, 13.8, 0.85, 0.55, SJ.teal, SJ.seaGlass, true);
      // Stylized surfboard wave crest crown at the apex of the arch
      m.box(0, 0, 7.55, 6.4, 0.42, 0.82, SJ.coral, SJ.mustard, true);
      m.prism(0, 0, 7.95, 1.2, 8.45, 0.15, 6, SJ.mustard, SJ.white, 0, false);
      // Cozy roadside commuter waiting shed & surfboard monument on the east sidewalk (+x)
      m.box(9.0, 0.8, 0, 3.6, 5.2, 0.24, SJ.sandDeck, SJ.alabaster, false);
      for (const py of [-1.4, 2.8]) {
        m.box(7.8, py, 0.24, 0.22, 0.22, 2.5, SJ.darkWood, SJ.darkWood, false);
        m.box(10.2, py, 0.24, 0.22, 0.22, 2.5, SJ.darkWood, SJ.darkWood, false);
      }
      m.rectFrustum(9.0, 0.8, 2.74, 4.2, 5.6, 3.65, 1.4, 2.2, SJ.teal, SJ.seaGlass, true);
      m.box(9.5, 0.8, 0.55, 0.65, 3.4, 0.42, SJ.warmWood, SJ.honeyWood, false);
      addCoconutPalm(m, -8.8, -1.6, 0.92, -0.5, -0.4);
      addCoconutPalm(m, 9.6, -2.8, 0.88, 0.6, -0.4);
      addTropicalShrub(m, -8.2, 1.8, 0, 0.8, true);
      return m;
    },
  );

  /* =========================================================================
   * 4. SAN JUAN SURF RESORT (placeId: 2)
   * ========================================================================= */
  register(
    {
      id: 'sj-surf-resort',
      placeId: 2,
      name: 'San Juan Surf Resort',
      shortName: 'San Juan Surf Resort',
      category: 'Beachfront Surf Resort',
      sundanCategory: 'stay',
      area: 'Urbiztondo · South Beachfront',
      lng: 120.320233,
      lat: 16.657014,
      rotDeg: -22,
      excludeRadiusM: 18,
      fullSculpted: true,
      featuredTour: true,
      photo: 'assets/images/surf.jpg',
      tagline: 'Elyu’s pioneering beachfront surf resort steps from the Mona Lisa break',
      zoom: 17.65,
      pitch: 58,
      bearing: 22,
      vibe: ['Classic Surf Resort', 'Steps to the Break', 'Oceanfront Deck'],
      bestTime: 'Dawn patrol surf check straight from the veranda',
      hours: 'Check-in 2:00 PM · Beach deck open 7 AM – 10 PM',
      crowdLevel: 'Classic · Surfer Favorite',
      walkFromSurf: '1 min walk right onto the sand',
      typicalSpend: '₱1,800–₱4,800 / room (shared)',
      highlights: [
        'Breezy 2nd-floor timber surf verandas overlooking the break',
        'On-site pioneer surf school & quiver of classic longboards',
        'Shaded beachfront restaurant deck for post-surf silog',
      ],
      insiderTip: 'Book beachfront rooms 2–3 weeks ahead for long weekends — you can watch the dawn lineup from bed.',
      nearbyIds: ['sj-surf-point', 'sj-surf-shack', 'sj-kahuna'],
      heightNote: '2-story beachfront surf resort with overhanging terracotta roof (~8.5 m)',
      summary: 'A pioneering Urbiztondo beachfront surf resort with overhanging terracotta hipped roofs, cantilevered timber surf verandas, ocean-facing dining terrace, surfboard racks, and beachfront coconut palms.',
      kind: 'sj_surf_resort',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 22.0, 17.5, 0.45, SJ.sandDeck, SJ.alabaster, false);
      // Main 2-story guest wing
      m.box(2.0, 1.2, 0.45, 16.0, 10.6, 5.65, SJ.stucco, SJ.alabaster, true);
      // Warm backlit coastal sliding glass doors on both levels
      m.box(2.0, -4.12, 0.9, 13.8, 0.32, 2.1, SJ.darkGlass, SJ.darkGlass, false);
      m.box(2.0, -4.12, 3.6, 13.8, 0.32, 2.0, SJ.glass, SJ.glass, false);
      // Timber privacy louver dividers between rooms
      for (const lx of [-3.2, 2.0, 7.2]) {
        m.box(lx, -5.0, 0.45, 0.24, 2.2, 5.4, SJ.warmWood, SJ.darkWood, false);
      }
      // Cantilevered 2nd-floor timber surf deck & crisp white railing
      m.box(2.0, -5.2, 3.2, 15.8, 2.5, 0.26, SJ.warmWood, SJ.honeyWood, true);
      m.box(2.0, -6.35, 3.46, 15.8, 0.18, 0.92, SJ.white, SJ.white, false);
      // Overhanging coastal terracotta hipped roof
      m.rectFrustum(2.0, 0.6, 6.1, 18.4, 13.6, 8.45, 8.8, 3.2, SJ.terracotta, SJ.terracotta, true);
      // Beachfront surf-school & bar pavilion wing
      m.box(-7.8, -2.5, 0.45, 6.2, 9.6, 3.3, SJ.white, SJ.alabaster, true);
      m.box(-7.8, -7.35, 0.85, 4.6, 0.25, 2.2, SJ.glass, SJ.glass, false);
      m.rectFrustum(-7.8, -2.5, 3.75, 7.6, 11.0, 5.45, 1.4, 3.8, SJ.thatch, SJ.bamboo, true);
      // Oceanfront lounge terrace
      m.box(0, -8.8, 0.0, 21.0, 4.8, 0.32, SJ.warmWood, SJ.sandDeck, false);
      addSurfboardRack(m, -7.2, -9.2, 0.32, 6, true);
      addBeachUmbrella(m, 1.2, -9.2, 0.32, SJ.teal);
      addBeachUmbrella(m, 7.0, -9.2, 0.32, SJ.coral);
      addCoconutPalm(m, -11.4, -7.0, 1.04, -0.7, -0.6);
      addCoconutPalm(m, 11.2, -6.5, 0.96, 0.6, -0.6);
      addCoconutPalm(m, 10.6, 6.8, 0.90, 0.5, 0.4);
      addTropicalShrub(m, -10.8, 5.8, 0.45, 0.95, true);
      return m;
    },
  );

  /* =========================================================================
   * 5. KAHUNA BEACH RESORT & SPA (placeId: 15)
   * ========================================================================= */
  register(
    {
      id: 'sj-kahuna',
      placeId: 15,
      name: 'Kahuna Beach Resort & Spa',
      shortName: 'Kahuna Resort',
      category: 'Balinese Beachfront Resort',
      sundanCategory: 'stay',
      area: 'Urbiztondo · Central Beachfront',
      lng: 120.321544,
      lat: 16.657902,
      rotDeg: -26,
      excludeRadiusM: 21,
      fullSculpted: true,
      featuredTour: true,
      photo: 'assets/images/amber.jpg',
      tagline: 'Balinese hillside cottages & Urbiztondo’s signature oceanfront infinity pool',
      zoom: 17.55,
      pitch: 58,
      bearing: 24,
      vibe: ['Balinese Villas', 'Infinity Pool', 'Sunset Dining'],
      bestTime: '4:30–6:30 PM poolside sunset cocktails & dinner',
      hours: 'Restaurant open 7:00 AM – 10:00 PM daily',
      crowdLevel: 'Polished · Relaxed Luxury',
      walkFromSurf: '1 min walk right on the beach',
      typicalSpend: '₱6,500–₱14,000 / villa · ₱450–₱900 dining',
      highlights: [
        'Turquoise oceanfront infinity pool glowing at dusk',
        'Double-tier Balinese open-timber dining pavilion',
        'Full-service resort spa & beachfront cabanas',
      ],
      insiderTip: 'Even if staying at a hostel nearby, Kahuna’s restaurant deck welcomes walk-in diners for sunset cocktails and grilled seafood.',
      nearbyIds: ['sj-surf-point', 'sj-beach-bum', 'sj-surf-resort'],
      heightNote: 'Balinese beachfront villa complex, tiered pavilion & infinity pool (~9.6 m)',
      summary: 'Urbiztondo’s signature Balinese-inspired resort featuring tiered hipped resort cottages, an open-timber oceanfront restaurant pavilion, a glowing turquoise infinity pool, and lush palm-lined stone terraces.',
      kind: 'sj_kahuna',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 25.5, 20.5, 0.35, SJ.sage, SJ.sandDeck, false);
      // Sculpted stone pool terrace & luminous turquoise infinity pool
      m.box(-5.5, -5.8, 0.35, 11.8, 6.6, 0.44, SJ.white, SJ.limestone, false);
      m.box(-5.5, -5.8, 0.79, 10.4, 5.2, 0.14, SJ.poolWater, SJ.poolHi, false);
      // Pool infinity shimmer ledge facing ocean
      m.box(-5.5, -8.6, 0.55, 10.6, 0.35, 0.25, SJ.poolHi, SJ.white, false);
      addBeachUmbrella(m, -8.6, -1.2, 0.35, SJ.white);
      addBeachUmbrella(m, -2.4, -1.2, 0.35, SJ.teal);
      // Grand Balinese double-tier beachfront restaurant pavilion
      m.box(5.8, -4.5, 0.35, 10.6, 8.8, 3.6, SJ.stucco, SJ.alabaster, true);
      m.box(5.8, -8.92, 0.9, 8.2, 0.25, 2.4, SJ.glass, SJ.glass, false);
      m.rectFrustum(5.8, -4.5, 3.95, 12.4, 10.6, 6.4, 6.4, 5.2, SJ.terracotta, SJ.terracotta, true);
      m.rectFrustum(5.8, -4.5, 6.4, 7.2, 5.8, 8.75, 1.2, 0.8, SJ.thatch, SJ.terracotta, true);
      // Three Balinese guest cottages behind the garden walkway
      for (const vx of [-7.4, 1.4, 9.0]) {
        m.box(vx, 5.6, 0.35, 6.4, 6.8, 4.4, SJ.stucco, SJ.alabaster, true);
        m.box(vx, 2.18, 1.1, 4.6, 0.25, 2.5, SJ.darkGlass, SJ.darkGlass, false);
        m.rectFrustum(vx, 5.6, 4.75, 7.6, 8.0, 7.15, 2.0, 1.8, SJ.terracotta, SJ.terracotta, true);
      }
      addCoconutPalm(m, -11.8, -8.5, 1.08, -0.8, -0.5);
      addCoconutPalm(m, 0.8, -9.2, 0.98, -0.4, -0.8);
      addCoconutPalm(m, 12.0, -1.2, 0.94, 0.7, -0.4);
      addScaleTree(m, -11.2, 6.0, 0.95, PAL.treeLeafA);
      addScaleTree(m, 12.2, 8.0, 0.90, PAL.treeLeafB);
      addTropicalShrub(m, -0.5, 0.2, 0.35, 0.85, true);
      return m;
    },
  );

  /* =========================================================================
   * 6. FLOTSAM AND JETSAM ARTIST BEACH HOSTEL (placeId: 14)
   * ========================================================================= */
  register(
    {
      id: 'sj-flotsam',
      placeId: 14,
      name: 'Flotsam and Jetsam Artist Beach Hostel',
      shortName: 'Flotsam & Jetsam',
      category: 'Artist Hostel & Sunset Bar',
      sundanCategory: 'stay',
      area: 'Urbiztondo North · San Juan',
      lng: 120.324555,
      lat: 16.661986,
      rotDeg: -34,
      excludeRadiusM: 19,
      fullSculpted: true,
      featuredTour: true,
      photo: 'assets/images/dusk.jpg',
      tagline: 'Bohemian artist hostel, circular beanbag lounge & iconic Elyu sunset DJs',
      zoom: 17.65,
      pitch: 58,
      bearing: 28,
      vibe: ['Boho Sunset Bar', 'Art Hostel', 'DJs & String Lights'],
      bestTime: '5:00 PM onward for golden-hour music & glowing lanterns',
      hours: 'Kitchen & Bar 8:00 AM – 12:00 MN (weekends late)',
      crowdLevel: 'Electric · Social Icon',
      walkFromSurf: '7 min walk north along Urbiztondo',
      typicalSpend: '₱950–₱1,500 dorm · ₱4,200+ hut · ₱350–₱650 food/drinks',
      highlights: [
        'Open-air thatched bamboo bar & handcrafted signature cocktails',
        'Circular beanbag sunset courtyard strung with warm fairy lights',
        'Vibrant artist-painted coastal cottages & weekend live DJs',
      ],
      insiderTip: 'Switch the map to Night mode to see the entire bohemian courtyard light up in warm lantern amber!',
      nearbyIds: ['sj-clean-beach', 'sj-urbiz-garden', 'sj-sebay-surf'],
      heightNote: 'Artist hostel cottages, thatched bar pavilion & courtyard (~6.6 m)',
      summary: 'San Juan’s bohemian icon uniting artistic timber beach cottages, an open-air bamboo kitchen & sunset bar, a circular beanbag lounge courtyard, warm string-light poles, and tropical palms.',
      kind: 'sj_flotsam',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 22.5, 18.5, 0.25, SJ.sandDeck, SJ.warmSand, false);
      // Iconic open-air thatched bamboo kitchen & sunset bar pavilion
      m.box(6.0, 1.0, 0.25, 8.2, 11.8, 0.28, SJ.warmWood, SJ.bamboo, false);
      for (const px of [2.3, 6.0, 9.7]) for (const py of [-4.3, 1.0, 6.3]) {
        m.box(px, py, 0.53, 0.26, 0.26, 3.15, SJ.darkWood, SJ.darkWood, true);
      }
      m.box(6.2, 1.0, 0.53, 2.2, 7.0, 1.28, SJ.teal, SJ.honeyWood, false);
      m.rectFrustum(6.0, 1.0, 3.68, 9.6, 13.4, 6.55, 2.0, 5.2, SJ.thatch, SJ.bamboo, true);
      // Twin colorful artist hostel cottages
      m.box(-5.5, 5.3, 0.25, 9.4, 5.6, 3.5, SJ.stucco, SJ.alabaster, true);
      m.box(-5.5, 2.48, 0.9, 7.0, 0.24, 2.1, SJ.teal, SJ.teal, false);
      m.gableX(-5.5, 5.3, 3.75, 10.4, 6.6, 2.1, SJ.coral, SJ.stucco);

      m.box(-6.6, -4.5, 0.25, 7.4, 5.4, 3.3, SJ.stucco, SJ.alabaster, true);
      m.box(-6.6, -1.78, 0.9, 5.0, 0.24, 2.0, SJ.coral, SJ.coral, false);
      m.gableX(-6.6, -4.5, 3.55, 8.4, 6.4, 1.9, SJ.teal, SJ.stucco);

      // Circular boho lounge & beanbag sunset circle
      m.prism(-0.8, -1.2, 0.25, 3.65, 0.44, 3.55, 12, SJ.warmWood, SJ.honeyWood, 0, false);
      const seatCols = [SJ.coral, SJ.mustard, SJ.teal, SJ.seaGlass, SJ.terracotta, SJ.white];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        m.prism(-0.8 + Math.cos(a) * 2.1, -1.2 + Math.sin(a) * 2.1, 0.44, 0.62, 0.90, 0.46, 8, seatCols[i], seatCols[i], 0, false);
      }
      for (const [lx, ly] of [[-4.2, -0.5], [2.0, -5.2], [-3.8, -7.2], [1.8, 5.2]]) {
        addStringLightPost(m, lx, ly, 0.25, 3.65);
      }
      addCoconutPalm(m, -10.5, 1.0, 1.05, -0.7, -0.5);
      addCoconutPalm(m, 9.6, -7.2, 0.95, 0.6, -0.7);
      addCoconutPalm(m, -0.2, 8.2, 0.92, -0.4, 0.6);
      addTropicalShrub(m, 2.2, 7.4, 0.25, 0.9, true);
      return m;
    },
  );

  /* =========================================================================
   * 7. VESSEL HOSTEL (placeId: 6) — Refined Crisp Industrial Container Icon!
   * ========================================================================= */
  register(
    {
      id: 'sj-vessel',
      placeId: 6,
      name: 'Vessel Hostel',
      shortName: 'Vessel Hostel',
      category: 'Shipping-Container Boutique Hostel',
      sundanCategory: 'stay',
      area: 'Urbiztondo · MacArthur Highway Corner',
      lng: 120.321613,
      lat: 16.656572,
      rotDeg: -31,
      excludeRadiusM: 14,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/sky.jpg',
      tagline: 'Photogenic stacked shipping-container hostel with breezy rooftop chill deck',
      zoom: 17.75,
      pitch: 58,
      bearing: 20,
      vibe: ['Container Architecture', 'Budget-Friendly', 'Rooftop Lounge'],
      bestTime: 'Ideal base right beside the Urbiztondo bus drop-off',
      hours: 'Front desk 7:00 AM – 10:00 PM · 24h guest access',
      crowdLevel: 'Social · Weekender Favorite',
      walkFromSurf: '3 min walk to Urbiztondo Surf Point',
      typicalSpend: '₱900–₱1,400 bunk · ₱3,000–₱4,200 private container',
      highlights: [
        'Architectural stacked navy, sea-teal & white corrugated steel containers',
        'Cantilevered 2nd-floor timber gallery & shaded rooftop pergola deck',
        'Steps from Olas Banditos tacos and the Manila bus stop',
      ],
      insiderTip: 'Drop your bags here straight off the morning bus — you can be on a surfboard in under 10 minutes.',
      nearbyIds: ['sj-gateway-arch', 'sj-olas-banditos', 'sj-surf-shack'],
      heightNote: '2-tier stacked shipping-container hostel with rooftop pergola (~6.9 m)',
      summary: 'San Juan’s unmistakable surf-inspired shipping-container hostel with ribbed navy, ocean-teal, and alabaster steel modules, glazed café bays, timber catwalks, and an open string-lit rooftop chill deck.',
      kind: 'sj_vessel',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Clean warm stone & timber deck plinth (harmonized with coastal surroundings)
      m.box(0, 0, 0, 16.4, 13.0, 0.28, SJ.limestone, SJ.sandDeck, false);
      // Ground-floor containers (deep coastal navy + ocean teal)
      m.box(-3.8, -1.6, 0.28, 7.0, 3.0, 2.8, SJ.navyBox, SJ.slate, true);
      m.box(3.8, -1.6, 0.28, 7.0, 3.0, 2.8, SJ.teal, SJ.slate, true);
      m.box(0.0, 3.1, 0.28, 12.8, 3.2, 2.8, SJ.navyBox, SJ.slate, true);
      // Glazed café & lobby doors with warm interior accents
      m.box(-3.8, -3.14, 0.55, 4.8, 0.16, 2.1, SJ.glass, SJ.glass, false);
      m.box(3.8, -3.14, 0.55, 4.8, 0.16, 2.1, SJ.glass, SJ.glass, false);
      // Second-story stacked containers (crisp white steel + coastal steel-blue + warm coral accent trim)
      m.box(-3.3, 2.3, 3.08, 7.2, 3.1, 2.8, SJ.steelBlue, SJ.slate, true);
      m.box(4.0, 1.5, 3.08, 6.6, 3.1, 2.8, SJ.white, SJ.silver, true);
      m.box(-3.3, 0.72, 3.3, 5.2, 0.16, 1.9, SJ.glass, SJ.glass, false);
      m.box(4.0, -0.08, 3.3, 4.6, 0.16, 1.9, SJ.darkGlass, SJ.darkGlass, false);
      // Crisp coral accent signboard fascia & corrugated ribs
      m.box(-3.3, 0.70, 5.55, 7.2, 0.22, 0.36, SJ.coral, SJ.coral, false);
      for (let rx = -6.2; rx <= -0.4; rx += 0.95) {
        m.box(rx, 3.88, 3.22, 0.16, 0.12, 2.5, SJ.navyBox, SJ.navyBox, false);
      }
      // Cantilevered 2nd-floor timber deck walkway & minimalist railing
      m.box(0, -1.2, 3.08, 13.8, 2.4, 0.22, SJ.warmWood, SJ.honeyWood, true);
      m.box(0, -2.35, 3.30, 13.8, 0.14, 0.92, SJ.navyBox, SJ.navyBox, false);
      // Rooftop slatted timber pergola over the white container lounge
      addPergola(m, 4.0, 1.5, 5.88, 5.8, 2.7, 1.25, SJ.warmWood, SJ.darkWood);
      addWoodTable(m, -2.8, -4.6, 0.28, 2.1, 0.95);
      addWoodTable(m, 2.8, -4.6, 0.28, 2.1, 0.95);
      addStringLightPost(m, -6.8, -4.8, 0.28, 3.3);
      addStringLightPost(m, 6.8, -4.8, 0.28, 3.3);
      addCoconutPalm(m, -7.6, 5.0, 0.92, -0.5, 0.5);
      addCoconutPalm(m, 7.6, -4.8, 0.88, 0.6, -0.5);
      return m;
    },
  );

  /* =========================================================================
   * 8. URBIZ GARDEN BED & BREAKFAST (placeId: 8)
   * ========================================================================= */
  register(
    {
      id: 'sj-urbiz-garden',
      placeId: 8,
      name: 'Urbiz Garden Bed & Breakfast',
      shortName: 'Urbiz Garden',
      category: 'Garden Boutique Stay',
      sundanCategory: 'stay',
      area: 'Urbiztondo North · San Juan',
      lng: 120.323613,
      lat: 16.661841,
      rotDeg: -35,
      excludeRadiusM: 15,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/sky.jpg',
      tagline: 'Quiet botanical courtyard stay right beside Clean Beach Coffee',
      zoom: 17.7,
      pitch: 58,
      bearing: 26,
      vibe: ['Lush Garden Courtyard', 'Barkada Rooms', 'Near Clean Beach'],
      bestTime: 'Peaceful early morning coffee on the veranda',
      hours: 'Check-in 2:00 PM · Check-out 12:00 NN',
      crowdLevel: 'Calm · Family & Barkada',
      walkFromSurf: '6 min walk north · 1 min to northern break',
      typicalSpend: '₱3,800–₱6,000 / shared room (2–4 pax)',
      highlights: [
        'Leafy whitewashed garden pergola & tranquil stepping-stone yard',
        'Spacious 4-person barkada suites with shaded timber verandas',
        '30-second walk to Clean Beach Coffee and Flotsam & Jetsam',
      ],
      insiderTip: 'Splitting a 4-pax garden room here keeps per-person stay costs super reasonable while staying right in the prime northern cluster.',
      nearbyIds: ['sj-clean-beach', 'sj-flotsam', 'sj-sebay-surf'],
      heightNote: '2-story garden lodge with pitched slate roofs & pergola (~7.4 m)',
      summary: 'A serene garden-courtyard bed & breakfast steps from the northern Urbiztondo surf break, designed with warm cream stucco wings, shaded timber verandas, lush bougainvillea beds, and a white pergola courtyard.',
      kind: 'sj_urbiz_garden',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 17.8, 15.6, 0.28, SJ.sage, SJ.sage, false);
      m.box(0, -1.6, 0.28, 10.2, 7.8, 0.14, SJ.sandDeck, SJ.alabaster, false);
      // L-shaped 2-story coastal garden lodge
      m.box(0, 3.8, 0.28, 15.2, 5.8, 5.1, SJ.stucco, SJ.alabaster, true);
      m.box(-5.0, -2.2, 0.28, 5.2, 6.8, 4.4, SJ.stucco, SJ.alabaster, true);
      m.box(0, 0.85, 0.7, 12.6, 0.24, 2.2, SJ.glass, SJ.glass, false);
      m.box(0, 0.85, 3.25, 12.6, 0.24, 1.8, SJ.glass, SJ.glass, false);
      m.box(0, 0.1, 2.95, 14.8, 1.9, 0.22, SJ.warmWood, SJ.honeyWood, true);
      m.rectFrustum(0, 3.8, 5.38, 16.4, 7.0, 7.4, 10.4, 1.4, SJ.slate, SJ.slate, true);
      m.rectFrustum(-5.0, -2.2, 4.68, 6.2, 7.8, 6.45, 1.2, 3.0, SJ.slate, SJ.slate, true);
      // White garden pergola
      addPergola(m, 3.2, -3.0, 0.42, 4.8, 4.2, 2.75, SJ.white, SJ.white);
      addScaleTree(m, 6.8, -5.2, 0.90, PAL.treeLeafA);
      addCoconutPalm(m, -7.8, -6.0, 0.92, -0.6, -0.5);
      addTropicalShrub(m, 6.2, 0.6, 0.28, 0.85, true);
      return m;
    },
  );

  /* =========================================================================
   * 9. EL UNION COFFEE (placeId: 3)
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
      featuredTour: true,
      photo: 'assets/images/amber.jpg',
      tagline: 'Home of the legendary Dirty Horchata & indoor s’mores inside The Great Northwest',
      zoom: 17.85,
      pitch: 58,
      bearing: 22,
      vibe: ['Dirty Horchata', 'Grilled Cheese', 'Specialty Espresso'],
      bestTime: '8:00–10:00 AM (shortest queue & fresh bakes)',
      hours: '8:00 AM – 8:00 PM daily',
      crowdLevel: 'Very Popular · Worth It',
      walkFromSurf: '2 min walk from Urbiztondo Beach',
      typicalSpend: '₱200–₱380 / person',
      highlights: [
        'Iced Dirty Horchata — San Juan’s most famous coffee drink',
        'Melty Grilled Cheese & hot Indoor S’mores skillet',
        'Shaded timber veranda inside The Great Northwest creative hub',
      ],
      insiderTip: 'Hit El Union right after your 7 AM surf session — weekend afternoon lines can wrap out onto the wooden deck.',
      nearbyIds: ['sj-makai-bowls', 'sj-beach-bum', 'sj-kabsat'],
      heightNote: 'Rustic espresso-timber coffee pavilion with standing-seam roof (~5.4 m)',
      summary: 'San Juan’s beloved specialty coffee landmark tucked inside The Great Northwest compound, crafted with dark espresso timber cladding, a standing-seam galvanized roof, wide wooden porch deck, and sunlit café tables.',
      kind: 'sj_el_union',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 12.6, 11.4, 0.28, SJ.warmWood, SJ.sandDeck, false);
      m.box(0, 1.4, 0.28, 9.6, 6.4, 3.4, SJ.darkWood, SJ.alabaster, true);
      // Warm sunlit glass espresso counter window & timber overhang
      m.box(0, -1.84, 0.9, 6.8, 0.24, 2.0, SJ.glass, SJ.glass, false);
      m.box(0, -1.96, 1.05, 5.8, 0.35, 0.16, SJ.honeyWood, SJ.bamboo, false);
      m.box(0, -2.55, 2.95, 7.8, 1.7, 0.18, SJ.warmWood, SJ.bamboo, true);
      m.gableX(0, 1.4, 3.68, 10.8, 7.8, 1.75, SJ.silver, SJ.darkWood);
      addWoodTable(m, -2.8, -3.8, 0.28, 2.2, 1.0);
      addWoodTable(m, 2.8, -3.8, 0.28, 2.2, 1.0);
      addStringLightPost(m, -5.2, -4.6, 0.28, 3.2);
      addStringLightPost(m, 5.2, -4.6, 0.28, 3.2);
      addScaleTree(m, -5.8, 4.4, 0.80, PAL.treeLeafB);
      addCoconutPalm(m, 5.8, 4.4, 0.84, 0.6, 0.3);
      return m;
    },
  );

  /* =========================================================================
   * 10. BEACH BUM FOOD PARK (placeId: 5)
   * ========================================================================= */
  register(
    {
      id: 'sj-beach-bum',
      placeId: 5,
      name: 'Beach Bum Food Park',
      shortName: 'Beach Bum Park',
      category: 'Open-Air Food Park',
      sundanCategory: 'food',
      area: 'Central Urbiztondo · Beach Lane',
      lng: 120.322182,
      lat: 16.65904,
      rotDeg: -19,
      excludeRadiusM: 17,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/dusk.jpg',
      tagline: 'Festive string-lit food courtyard with grilled seafood, rice bowls & local craft stalls',
      zoom: 17.65,
      pitch: 58,
      bearing: 24,
      vibe: ['Group Dinner Hub', 'Local Stalls', 'Lively Evenings'],
      bestTime: '6:00–9:30 PM for post-sunset barkada feasts',
      hours: '11:00 AM – 10:30 PM daily',
      crowdLevel: 'Festive · Barkada-Friendly',
      walkFromSurf: '1 min walk from Urbiztondo Beach',
      typicalSpend: '₱250–₱450 / person',
      highlights: [
        'U-shaped cluster of 6 colorful coastal food & drink stalls',
        'Communal long wooden tables under warm evening string lights',
        'Zero-compromise barkada spot — everyone picks their own craving',
      ],
      insiderTip: 'Send one person to grab a central table while everyone else orders from different stalls — fast and budget-friendly.',
      nearbyIds: ['sj-urbiztondo-beach', 'sj-el-union', 'sj-kahuna'],
      heightNote: 'Open-air coastal food park stalls & string-lit dining yard (~4.8 m)',
      summary: 'A vibrant open-air food park steps from Urbiztondo Beach, featuring colorful timber-and-metal food stalls arranged around a breezy communal dining yard illuminated by overhead string lights.',
      kind: 'sj_beach_bum',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 21.0, 16.4, 0.26, SJ.sandDeck, SJ.alabaster, false);
      const stalls = [
        [-7.2, 5.2, 5.4, 3.5, SJ.teal],
        [0.0, 5.2, 6.0, 3.5, SJ.coral],
        [7.2, 5.2, 5.4, 3.5, SJ.mustard],
        [-7.8, -1.6, 3.8, 6.6, SJ.terracotta],
        [7.8, -1.6, 3.8, 6.6, SJ.teal],
      ];
      for (const [sx, sy, sw, sd, col] of stalls) {
        m.box(sx, sy, 0.26, sw, sd, 3.05, SJ.stucco, SJ.alabaster, true);
        m.rectFrustum(sx, sy, 3.31, sw + 0.8, sd + 0.8, 4.5, sw * 0.45, sd * 0.45, col, col, true);
      }
      for (const tx of [-3.0, 3.0]) {
        for (const ty of [-3.6, -0.4, 1.8]) {
          addWoodTable(m, tx, ty, 0.26, 2.4, 1.1);
        }
      }
      for (const [lx, ly] of [[-4.8, -6.0], [4.8, -6.0], [-4.8, 2.4], [4.8, 2.4]]) {
        addStringLightPost(m, lx, ly, 0.26, 3.8);
      }
      addCoconutPalm(m, -9.8, -6.8, 0.90, -0.6, -0.5);
      addCoconutPalm(m, 9.8, -6.8, 0.92, 0.6, -0.5);
      return m;
    },
  );

  /* =========================================================================
   * 11. CLEAN BEACH COFFEE (placeId: 9)
   * ========================================================================= */
  register(
    {
      id: 'sj-clean-beach',
      placeId: 9,
      name: 'Clean Beach Coffee',
      shortName: 'Clean Beach',
      category: 'Beachfront Eco-Café',
      sundanCategory: 'food',
      area: 'Urbiztondo North · Direct Sandfront',
      lng: 120.323797,
      lat: 16.662071,
      rotDeg: -34,
      excludeRadiusM: 14,
      fullSculpted: true,
      featuredTour: true,
      photo: 'assets/images/tide.jpg',
      tagline: 'Sun-drenched minimalist eco-café directly on the sand with wide surf views',
      zoom: 17.75,
      pitch: 58,
      bearing: 28,
      vibe: ['Oceanfront Minimalism', 'Morning Brew', 'Eco-Conscious'],
      bestTime: '7:30–10:30 AM for tranquil sea breeze & sunlight',
      hours: '7:00 AM – 9:00 PM daily',
      crowdLevel: 'Aesthetic · Breezy',
      walkFromSurf: '6 min beach stroll north',
      typicalSpend: '₱220–₱450 / person',
      highlights: [
        'Whitewashed architectural deck shaded by crisp canvas sails',
        'Sea-salt lattes, sourdough toast & beach-friendly plant-based eats',
        'Zero single-use plastic ethos right on the northern surf line',
      ],
      insiderTip: 'Grab a beachfront wooden bench facing the water around 8 AM — bring a reusable tumbler for an eco-perk.',
      nearbyIds: ['sj-flotsam', 'sj-urbiz-garden', 'sj-sebay-surf'],
      heightNote: 'Minimalist whitewashed beachfront eco-café with shade sails (~5.6 m)',
      summary: 'A bright minimalist eco-café directly on the golden sand of Urbiztondo North, styled with crisp whitewashed walls, warm timber slat screens, panoramic glass sliders, and breezy canvas shade sails.',
      kind: 'sj_clean_beach',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 15.8, 13.0, 0.28, SJ.warmWood, SJ.sandDeck, false);
      m.box(0, 2.0, 0.28, 12.6, 6.4, 3.7, SJ.white, SJ.alabaster, true);
      m.box(0, -1.24, 0.65, 9.6, 0.22, 2.55, SJ.glass, SJ.glass, false);
      for (const tx of [-5.6, -5.0, 5.0, 5.6]) {
        m.box(tx, -1.3, 0.4, 0.20, 0.22, 3.1, SJ.warmWood, SJ.warmWood, false);
      }
      m.box(0, 1.9, 3.98, 13.8, 7.6, 0.44, SJ.white, SJ.alabaster, true);
      for (const px of [-5.2, 0, 5.2]) {
        m.prism(px, -5.2, 0.28, 0.08, 3.15, 0.06, 5, SJ.silver, null, 0, false);
      }
      m.box(0, -3.3, 3.05, 11.4, 4.4, 0.14, SJ.white, SJ.stucco, true);
      addWoodTable(m, -3.1, -3.8, 0.28, 2.0, 0.95);
      addWoodTable(m, 3.1, -3.8, 0.28, 2.0, 0.95);
      addSurfboardRack(m, -6.6, 1.0, 0.28, 4, false);
      addCoconutPalm(m, 7.2, -4.8, 0.96, 0.6, -0.6);
      addCoconutPalm(m, -7.2, -5.2, 0.90, -0.7, -0.5);
      return m;
    },
  );

  /* =========================================================================
   * 12. OLAS BANDITOS (placeId: 10)
   * ========================================================================= */
  register(
    {
      id: 'sj-olas-banditos',
      placeId: 10,
      name: 'Olas Banditos',
      shortName: 'Olas Banditos',
      category: 'Baja Surf-Shack Taqueria',
      sundanCategory: 'food',
      area: 'Urbiztondo · MacArthur Highway Strip',
      lng: 120.321519,
      lat: 16.656959,
      rotDeg: -28,
      excludeRadiusM: 12,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/amber.jpg',
      tagline: 'Crispy Baja fish tacos, loaded burritos & ice-cold margaritas right off the surf',
      zoom: 17.85,
      pitch: 58,
      bearing: 20,
      vibe: ['Fish Tacos & Burritos', 'Post-Surf Brunch', 'Lively Cantina'],
      bestTime: '11:30 AM post-surf lunch or 7:00 PM taco night',
      hours: '10:00 AM – 9:30 PM daily',
      crowdLevel: 'Energetic · Crowd Favorite',
      walkFromSurf: '2 min walk from Surf Point',
      typicalSpend: '₱260–₱480 / person',
      highlights: [
        'Signature crispy beer-battered Baja fish tacos',
        'Foil-wrapped surf burritos & fresh salsa bar',
        'Sun-baked terracotta & coral-striped open sidewalk patio',
      ],
      insiderTip: 'Order the fish taco duo + carne asada burrito to split — portions are generous after two hours of paddling.',
      nearbyIds: ['sj-vessel', 'sj-gateway-arch', 'sj-kahuna'],
      heightNote: 'Baja surf cantina with coral-striped awning & terracotta roof (~5.2 m)',
      summary: 'A sun-baked Baja-inspired taqueria along Urbiztondo’s main strip, marked by warm stucco walls, terracotta tile roof, coral-and-cream awning, and a lively open-air sidewalk taco deck.',
      kind: 'sj_olas_banditos',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 12.0, 11.2, 0.26, SJ.sandDeck, SJ.alabaster, false);
      m.box(0, 1.2, 0.26, 9.8, 6.8, 3.3, SJ.stucco, SJ.alabaster, true);
      m.box(0, -2.24, 0.85, 7.2, 0.24, 1.9, SJ.darkGlass, SJ.darkGlass, false);
      for (let i = 0; i < 5; i++) {
        m.box(-3.6 + i * 1.8, -3.1, 2.75, 1.75, 1.8, 0.22, i % 2 === 0 ? SJ.coral : SJ.white, i % 2 === 0 ? SJ.coral : SJ.white, true);
      }
      m.gableX(0, 1.2, 3.56, 10.8, 8.0, 1.75, SJ.terracotta, SJ.stucco);
      addWoodTable(m, -2.4, -4.2, 0.26, 2.0, 0.95);
      addWoodTable(m, 2.4, -4.2, 0.26, 2.0, 0.95);
      addStringLightPost(m, -4.8, -4.6, 0.26, 3.1);
      addStringLightPost(m, 4.8, -4.6, 0.26, 3.1);
      addTropicalShrub(m, -5.2, 4.0, 0.26, 0.75, true);
      return m;
    },
  );

  /* =========================================================================
   * 13. MAKAI BOWLS (placeId: 11)
   * ========================================================================= */
  register(
    {
      id: 'sj-makai-bowls',
      placeId: 11,
      name: 'Makai Bowls',
      shortName: 'Makai Bowls',
      category: 'Tropical Smoothie Bowl Shack',
      sundanCategory: 'food',
      area: 'Urbiztondo Beach Path · Next to El Union',
      lng: 120.321961,
      lat: 16.659585,
      rotDeg: -22,
      excludeRadiusM: 11,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/tide.jpg',
      tagline: 'Chilled tropical mango, dragonfruit & cacao smoothie bowls in a breezy nipa shack',
      zoom: 17.85,
      pitch: 58,
      bearing: 24,
      vibe: ['Smoothie Bowls', 'Healthy Post-Surf', 'Bamboo Beach Hut'],
      bestTime: '8:30–11:30 AM right after your morning surf',
      hours: '7:30 AM – 6:30 PM daily',
      crowdLevel: 'Refreshing · Quick Stop',
      walkFromSurf: '2 min walk from the beach',
      typicalSpend: '₱240–₱340 / person',
      highlights: [
        'Frozen dragonfruit & golden mango smoothie bowls topped with granola',
        'Iconic turquoise-trimmed bamboo & thatched beach hut',
        'Direct neighbor to El Union Coffee for an unbeatable morning combo',
      ],
      insiderTip: 'Pair a chilled smoothie bowl from Makai with a Dirty Horchata from El Union right across the wooden path.',
      nearbyIds: ['sj-el-union', 'sj-urbiztondo-beach', 'sj-kabsat'],
      heightNote: 'Bamboo-and-thatch tropical smoothie shack (~4.85 m ridge)',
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
      addCoconutPalm(m, 4.2, -3.2, 0.86, 0.6, -0.5);
      return m;
    },
  );

  /* =========================================================================
   * 14. SURF SHACK LA UNION (placeId: 13)
   * ========================================================================= */
  register(
    {
      id: 'sj-surf-shack',
      placeId: 13,
      name: 'Surf Shack La Union',
      shortName: 'Surf Shack',
      category: 'Wood-Fired Grill & Live Music',
      sundanCategory: 'food',
      area: 'Urbiztondo South · Highway Strip',
      lng: 120.320715,
      lat: 16.656141,
      rotDeg: -36,
      excludeRadiusM: 14,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/dusk.jpg',
      tagline: 'Brick-oven pizzas, ice-cold brews & weekend live acoustic sets',
      zoom: 17.7,
      pitch: 58,
      bearing: 20,
      vibe: ['Wood-Fired Pizza', 'Live Acoustic Bands', 'Classic Nightlife'],
      bestTime: '7:00–11:00 PM for live bands & brick-oven dinner',
      hours: '11:00 AM – 12:00 MN daily',
      crowdLevel: 'Lively · Evening Classic',
      walkFromSurf: '3 min walk south of Surf Resort',
      typicalSpend: '₱320–₱650 / person',
      highlights: [
        'Authentic brick wood-fired pizzas & grilled comfort plates',
        'Two-story rustic timber hangout with open balcony stage views',
        'Longtime Elyu staple for live weekend music sets',
      ],
      insiderTip: 'Arrive before 7:30 PM on Saturdays to snag an upper timber balcony table overlooking the acoustic stage.',
      nearbyIds: ['sj-surf-resort', 'sj-gateway-arch', 'sj-vessel'],
      heightNote: '2-story rustic timber beach house, pizza oven & balcony stage (~7.6 m)',
      summary: 'One of Urbiztondo’s longest-running coastal hangouts, styled as a two-story rustic timber beach house with a steep tropical gable roof, brick pizza oven nook, open acoustic stage veranda, and warm evening lights.',
      kind: 'sj_surf_shack',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 14.0, 12.0, 0.28, SJ.warmWood, SJ.sandDeck, false);
      m.box(0, 1.0, 0.28, 10.8, 7.6, 4.8, SJ.warmWood, SJ.bamboo, true);
      m.box(0, -2.84, 0.7, 8.2, 0.24, 2.2, SJ.darkGlass, SJ.darkGlass, false);
      m.box(0, -2.84, 3.25, 8.2, 0.24, 1.5, SJ.glass, SJ.glass, false);
      m.box(0, -3.75, 2.95, 10.6, 2.0, 0.22, SJ.darkWood, SJ.bamboo, true);
      m.box(0, -4.68, 3.17, 10.6, 0.16, 0.85, SJ.white, SJ.white, false);
      m.gableX(0, 1.0, 5.08, 12.2, 9.0, 2.55, SJ.terracotta, SJ.warmWood);
      m.prism(-5.4, -3.8, 0.28, 1.25, 2.4, 0.9, 8, SJ.terracotta, SJ.coral, 0, false);
      addStringLightPost(m, 5.4, -4.6, 0.28, 3.4);
      addCoconutPalm(m, -6.2, 4.4, 0.94, -0.6, 0.4);
      return m;
    },
  );

  /* =========================================================================
   * 15. KABSAT LA UNION — Iconic Beachfront Sunset Dining Deck (NEW!)
   * ========================================================================= */
  register(
    {
      id: 'sj-kabsat',
      placeId: null,
      name: 'Kabsat La Union',
      shortName: 'Kabsat Beachfront',
      category: 'Iconic Sunset Dining Deck',
      sundanCategory: 'food',
      area: 'Urbiztondo · Direct Beachfront',
      lng: 120.32188,
      lat: 16.66022,
      rotDeg: -14,
      excludeRadiusM: 15,
      fullSculpted: true,
      featuredTour: true,
      photo: 'assets/images/amber.jpg',
      tagline: 'Elevated beachfront arches, Ilocano fusion feasts & front-row Elyu sunsets',
      zoom: 17.75,
      pitch: 58,
      bearing: 24,
      vibe: ['Sunset Dining', 'Ilocano Fusion', 'Instagrammable Deck'],
      bestTime: '4:45–6:30 PM — reserve a beachfront rail table for sunset',
      hours: '7:00 AM – 10:00 PM daily',
      crowdLevel: 'Buzzing · Must-Reserve Dusk',
      walkFromSurf: '3 min walk north along the sand',
      typicalSpend: '₱380–₱750 / person',
      highlights: [
        'Two-level whitewashed coastal dining deck facing the waves',
        'Modern Ilocano dishes — bagnet kare-kare, pinakbet & craft shakes',
        'Glowing rattan lantern ceiling & golden-hour lounge steps',
      ],
      insiderTip: 'Put your name on the sunset terrace list by 4:30 PM — the elevated open deck frames the entire West Philippine Sea horizon.',
      nearbyIds: ['sj-el-union', 'sj-makai-bowls', 'sj-sebay-surf'],
      heightNote: '2-level whitewashed beachfront dining pavilion & sunset terrace (~7.2 m)',
      summary: 'One of San Juan’s most photographed oceanfront restaurants, combining sunlit whitewashed resort colonnades, a breezy second-story sunset balcony, rattan-shaded pergolas, and direct golden-sand access.',
      kind: 'sj_kabsat',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Wide raised beachfront limestone & timber dining terrace
      m.box(0, 0, 0, 18.5, 12.6, 0.42, SJ.limestone, SJ.sandDeck, false);
      // Ground-floor coastal colonnade & open dining hall
      m.box(0.8, 1.4, 0.42, 14.0, 7.6, 3.6, SJ.white, SJ.alabaster, true);
      m.box(0.8, -2.44, 0.85, 11.4, 0.24, 2.6, SJ.glass, SJ.glass, false);
      // Signature whitewashed colonnade piers facing the ocean (-y)
      for (const px of [-5.2, -2.2, 0.8, 3.8, 6.8]) {
        m.box(px, -3.5, 0.42, 0.48, 0.48, 3.6, SJ.white, SJ.alabaster, true);
      }
      // Cantilevered upper sunset deck with rattan pergola roof
      m.box(0.8, -0.4, 4.02, 15.2, 9.6, 0.30, SJ.warmWood, SJ.honeyWood, true);
      m.box(0.8, -5.1, 4.32, 15.2, 0.16, 0.96, SJ.white, SJ.white, false);
      // Second-level sheltered pavilion + slatted pergola
      m.box(0.8, 2.2, 4.32, 12.6, 4.8, 2.8, SJ.stucco, SJ.alabaster, true);
      m.rectFrustum(0.8, 2.2, 7.12, 14.2, 6.2, 8.65, 8.2, 1.2, SJ.thatch, SJ.bamboo, true);
      addPergola(m, 0.8, -2.4, 4.32, 13.4, 4.2, 2.65, SJ.bamboo, SJ.warmWood);
      // Front sand loungers & umbrellas
      addBeachUmbrella(m, -6.4, -5.2, 0.0, SJ.coral, true);
      addBeachUmbrella(m, 6.6, -5.2, 0.0, SJ.white, true);
      addStringLightPost(m, -8.4, -4.2, 0.42, 3.6);
      addStringLightPost(m, 8.8, -4.2, 0.42, 3.6);
      addCoconutPalm(m, -9.2, 3.4, 1.02, -0.7, -0.5);
      addCoconutPalm(m, 9.4, 2.8, 0.95, 0.7, -0.4);
      return m;
    },
  );

  /* =========================================================================
   * 16. MASA BAKEHOUSE & GARDEN COURTYARD — Inland Artisanal Gem (NEW!)
   * ========================================================================= */
  register(
    {
      id: 'sj-masa-bakehouse',
      placeId: null,
      name: 'Masa Bakehouse & Garden',
      shortName: 'Masa Bakehouse',
      category: 'Artisanal Sourdough Bakery & Café',
      sundanCategory: 'food',
      area: 'East Urbiztondo · Garden Side',
      lng: 120.32315,
      lat: 16.65855,
      rotDeg: -18,
      excludeRadiusM: 15,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/sky.jpg',
      tagline: 'Handcrafted sourdough loaves, flaky croissants & sunlit tropical courtyard brunch',
      zoom: 17.75,
      pitch: 58,
      bearing: 22,
      vibe: ['Artisanal Bakery', 'Sourdough & Pastries', 'Tropical Garden'],
      bestTime: '8:00–11:00 AM while croissants & kouign-amann are warm',
      hours: '7:30 AM – 6:00 PM daily',
      crowdLevel: 'Cozy · Inland Gem',
      walkFromSurf: '4 min walk across MacArthur Highway',
      typicalSpend: '₱260–₱520 / person',
      highlights: [
        'Small-batch sourdough, cardamom buns & buttery croissants',
        'Glass-and-timber tropical conservatory framed by lush palms',
        'Shaded garden courtyard away from the midday beach heat',
      ],
      insiderTip: 'Cross MacArthur Highway to the quieter inland side for a slow morning pastry feast before the bestseller trays sell out.',
      nearbyIds: ['sj-beach-bum', 'sj-el-union', 'sj-kahuna'],
      heightNote: 'Tropical glass-and-timber artisanal bakery pavilion & garden (~5.8 m)',
      summary: 'A lush inland sanctuary east of MacArthur Highway blending minimalist warm plaster walls, floor-to-ceiling bakery display glass, a pitched standing-seam veranda, and a shaded botanical courtyard.',
      kind: 'sj_masa_bakehouse',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      // Lush tropical garden courtyard & limestone patio
      m.box(0, 0, 0, 17.5, 14.2, 0.26, SJ.sage, SJ.sage, false);
      m.box(0, -1.2, 0.26, 13.8, 10.6, 0.14, SJ.limestone, SJ.sandDeck, false);
      // Artisanal bakery glass-and-stucco pavilion
      m.box(0, 1.8, 0.40, 11.4, 6.2, 3.6, SJ.stucco, SJ.alabaster, true);
      m.box(0, -1.34, 0.72, 8.8, 0.24, 2.7, SJ.glass, SJ.glass, false);
      m.box(0, 1.8, 4.0, 12.4, 7.2, 0.25, SJ.warmWood, SJ.honeyWood, true);
      m.gableX(0, 1.8, 4.25, 12.6, 7.6, 1.75, SJ.slate, SJ.stucco);
      // Brick bakery chimney & pergola seating terrace
      m.box(4.6, 3.4, 0.40, 1.4, 1.4, 6.4, SJ.terracotta, SJ.terracotta, true);
      addPergola(m, -1.6, -3.6, 0.40, 8.2, 3.6, 2.75, SJ.warmWood, SJ.darkWood);
      addWoodTable(m, -3.6, -3.6, 0.40, 2.2, 1.0);
      addWoodTable(m, 0.4, -3.6, 0.40, 2.2, 1.0);
      addScaleTree(m, 7.2, -4.6, 0.94, PAL.treeLeafA);
      addCoconutPalm(m, -7.8, 4.6, 0.96, -0.6, 0.5);
      addTropicalShrub(m, 6.4, 2.8, 0.26, 0.95, true);
      addTropicalShrub(m, -7.2, -4.8, 0.26, 0.85, true);
      return m;
    },
  );

  /* =========================================================================
   * 17. SEBAY SURF CENTRAL — Northern Urbiztondo Surf Resort Compound (NEW!)
   * ========================================================================= */
  register(
    {
      id: 'sj-sebay-surf',
      placeId: null,
      name: 'Sebay Surf Central',
      shortName: 'Sebay Surf Central',
      category: 'Beachfront Surf Camp & Resort',
      sundanCategory: 'stay',
      area: 'Urbiztondo North · Main Surf Bend',
      lng: 120.32255,
      lat: 16.66145,
      rotDeg: -32,
      excludeRadiusM: 17,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/surf.jpg',
      tagline: 'Classic beachfront surf camp at the wide northern bend of Urbiztondo',
      zoom: 17.65,
      pitch: 58,
      bearing: 26,
      vibe: ['Surf Camp', 'Beachfront Lawn', 'Wide Sandy Cove'],
      bestTime: 'Early morning surf check & wide uncrowded shoreline',
      hours: 'Open daily · Surf rentals 6 AM – 6 PM',
      crowdLevel: 'Laid-Back · Classic Surf Vibe',
      walkFromSurf: '4 min walk north along the beach',
      typicalSpend: '₱2,200–₱5,500 / room · ₱500 surf rentals',
      highlights: [
        'Spacious palm-shaded beachfront lawn overlooking the northern cove',
        'Twin surf resort wings & breezy open-air kubo lounge',
        'Famous local landmark & drop-off point for northern Urbiztondo',
      ],
      insiderTip: 'The beach curve right outside Sebay opens up wide at low tide — great for beginner longboard practice and sunset frisbee.',
      nearbyIds: ['sj-kabsat', 'sj-urbiz-garden', 'sj-clean-beach'],
      heightNote: 'Beachfront surf compound with 2-story coastal lodge & kubos (~7.8 m)',
      summary: 'A beloved Urbiztondo landmark anchoring the northern bend of the surf bay, styled with twin cream-and-teal resort wings, a breezy beachfront kubo lounge, surfboard quivers, and lush coconut palms.',
      kind: 'sj_sebay_surf',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 20.5, 16.5, 0.32, SJ.sage, SJ.sandDeck, false);
      // Main 2-story resort lodge
      m.box(2.2, 2.4, 0.32, 13.8, 7.2, 5.2, SJ.stucco, SJ.alabaster, true);
      m.box(2.2, -1.24, 0.8, 11.4, 0.24, 2.0, SJ.darkGlass, SJ.darkGlass, false);
      m.box(2.2, -1.24, 3.35, 11.4, 0.24, 1.8, SJ.glass, SJ.glass, false);
      m.box(2.2, -2.05, 3.05, 13.6, 1.9, 0.22, SJ.warmWood, SJ.honeyWood, true);
      m.rectFrustum(2.2, 2.4, 5.52, 15.2, 8.6, 7.8, 8.2, 1.8, SJ.teal, SJ.seaGlass, true);
      // Beachfront surf-school kubo & surfboard rack
      m.box(-5.6, -4.4, 0.32, 6.2, 4.8, 0.24, SJ.warmWood, SJ.bamboo, false);
      for (const px of [-8.2, -3.0]) for (const py of [-6.4, -2.4]) {
        m.box(px, py, 0.56, 0.24, 0.24, 2.6, SJ.darkWood, SJ.darkWood, false);
      }
      m.rectFrustum(-5.6, -4.4, 3.16, 7.2, 5.8, 5.05, 1.6, 0.8, SJ.thatch, SJ.bamboo, true);
      addSurfboardRack(m, 3.8, -5.0, 0.32, 6, true);
      addBeachUmbrella(m, 0.2, -6.2, 0.32, SJ.coral, true);
      addCoconutPalm(m, -9.2, 3.6, 1.02, -0.7, 0.4);
      addCoconutPalm(m, -9.4, -6.4, 0.96, -0.8, -0.5);
      addCoconutPalm(m, 9.2, -5.8, 0.92, 0.7, -0.5);
      return m;
    },
  );

  /* =========================================================================
   * 18. SAN JUAN HERITAGE PLAZA & PARISH — Poblacion Town Center
   * ========================================================================= */
  register(
    {
      id: 'sj-town-plaza',
      placeId: null,
      name: 'San Juan Heritage Plaza & Parish',
      shortName: 'San Juan Plaza',
      category: 'Heritage & Civic Landmark',
      sundanCategory: 'beach',
      area: 'Poblacion · San Juan Town Center',
      lng: 120.34085,
      lat: 16.67155,
      rotDeg: -14,
      excludeRadiusM: 28,
      fullSculpted: true,
      featuredTour: false,
      photo: 'assets/images/sky.jpg',
      tagline: 'Historic St. John the Baptist Parish, bell tower & lively Poblacion town square',
      zoom: 17.3,
      pitch: 58,
      bearing: 16,
      vibe: ['Town Center', 'Heritage Parish', 'Local Market'],
      bestTime: 'Morning market stroll or golden afternoon plaza breeze',
      hours: 'Open daily · Parish masses mornings & Sundays',
      crowdLevel: 'Authentic · Local Heartbeat',
      walkFromSurf: '5 min tricycle north of Urbiztondo',
      typicalSpend: '₱0 plaza · ₱50–₱80 trike ride · ₱100–₱200 local eats',
      highlights: [
        'Whitewashed colonial parish facade, rose window & terracotta bell tower',
        'Shaded civic town plaza & weekend local produce market',
        'Budget-friendly local carinderias and kakanin stalls nearby',
      ],
      insiderTip: 'Hop a quick ₱50 tricycle north from Urbiztondo to discover San Juan’s quiet heritage heart and authentic Ilocano empanada stalls.',
      nearbyIds: ['sj-flotsam', 'sj-clean-beach', 'sj-sebay-surf'],
      heightNote: 'Heritage parish facade, bell tower & civic plaza (~16.5 m spire)',
      summary: 'The historic heart of San Juan Poblacion north of Urbiztondo, pairing St. John the Baptist Parish’s white arched facade and bell tower with a shaded civic plaza lawn along MacArthur Highway.',
      kind: 'sj_town_plaza',
    },
    (lm) => {
      const m = new MeshBuilder(lm.rotDeg);
      m.box(0, 0, 0, 30.0, 22.0, 0.36, PAL.plinth, SJ.alabaster, false);
      m.box(0, 2.5, 0.36, 15.6, 22.0, 8.2, SJ.white, SJ.alabaster, true);
      m.gableY(0, 2.5, 8.56, 16.4, 22.4, 3.6, SJ.terracotta, SJ.white);
      m.box(0, -8.56, 0.36, 16.6, 1.4, 11.4, SJ.white, SJ.alabaster, true);
      m.box(0, -9.32, 0.8, 4.2, 0.24, 4.2, SJ.darkWood, SJ.darkWood, false);
      m.prism(0, -9.35, 6.2, 1.4, 6.5, 1.4, 12, SJ.glass, SJ.glass, 0, false);
      m.box(9.8, -6.8, 0.36, 4.6, 4.6, 12.8, SJ.white, SJ.alabaster, true);
      m.rectFrustum(9.8, -6.8, 13.16, 5.2, 5.2, 16.4, 0.4, 0.4, SJ.terracotta, SJ.terracotta, true);
      addScaleTree(m, -11.5, -7.2, 1.05, PAL.treeLeafA);
      addScaleTree(m, -11.5, 2.2, 0.96, PAL.treeLeafB);
      addCoconutPalm(m, 12.2, 4.2, 0.95, 0.6, 0.4);
      return m;
    },
  );

  // Enrich signature San Fernando La Union tourist highlights with matching editorial depth!
  const SF_TRAVELER_EXTRAS = {
    'ma-cho-temple': {
      area: 'San Fernando City · 12 min south of Urbiztondo',
      sundanCategory: 'beach',
      featuredTour: true,
      photo: 'assets/images/sky.jpg',
      tagline: 'Majestic hilltop Taoist sanctuary overlooking the West Philippine Sea',
      vibe: ['Hilltop Taoist Temple', 'Panoramic Sea View', 'Cultural Icon'],
      bestTime: '8:00–11:00 AM or late afternoon',
      hours: '7:00 AM – 5:00 PM daily',
      crowdLevel: 'Serene · Scenic Overlook',
      walkFromSurf: '12 min jeepney/trike south',
      typicalSpend: '₱0 admission (donations welcome)',
      highlights: [
        'Soaring crimson-and-jade pagoda roofs & ornate ceremonial archway',
        'Sweeping hilltop vista across San Fernando Bay',
        'Easy half-day cultural side trip from Urbiztondo',
      ],
      insiderTip: 'Combine Ma-Cho Temple with a sunset loop to Poro Point Lighthouse for the ultimate La Union sightseeing afternoon.',
      nearbyIds: ['sf-city-fountain', 'st-william-cathedral', 'thunderbird-poro'],
    },
    'sf-city-fountain': {
      area: 'Downtown San Fernando City',
      sundanCategory: 'beach',
      featuredTour: true,
      photo: 'assets/images/dusk.jpg',
      tagline: 'Choreographed musical dancing fountain in the civic heart of San Fernando',
      vibe: ['Dancing Fountain', 'Evening Light Show', 'Civic Promenade'],
      bestTime: '6:30–9:00 PM for the illuminated water show',
      hours: 'Open public plaza · Fountain shows evenings',
      crowdLevel: 'Festive · Evening Stroll',
      walkFromSurf: '15 min south along MacArthur Hwy',
      typicalSpend: '₱0 public plaza',
      highlights: [
        'Animated 3D dancing water jets & rainbow light show in Night mode',
        'Framed by City Hall, City Plaza & St. William Cathedral',
        'Bustling downtown promenade with local street snacks',
      ],
      insiderTip: 'Switch SUNDAN to Night mode right here to watch the live 3D choreographed dancing fountain light show!',
      nearbyIds: ['sf-city-hall', 'st-william-cathedral', 'ma-cho-temple'],
    },
    'thunderbird-poro': {
      area: 'Poro Point · San Fernando City',
      sundanCategory: 'stay',
      photo: 'assets/images/tide.jpg',
      tagline: 'Santorini-inspired white-and-cobalt cliffside sanctuary above Lingayen Gulf',
      vibe: ['Santorini Architecture', 'Cliffside Views', 'Resort & Sunset'],
      bestTime: '4:30–6:30 PM for dramatic cliffside golden hour',
      hours: 'Day-pass & dining 9:00 AM – 9:00 PM',
      crowdLevel: 'Refined · Scenic Destination',
      walkFromSurf: '22 min ride southwest to Poro Point',
      typicalSpend: '₱500–₱1,000 consumable day-pass · luxury stays',
      highlights: [
        'Whitewashed Mediterranean domes & coastal infinity deck',
        'Dramatic 100-foot cliff panorama over the bay',
        'Minutes from historic Poro Point Lighthouse',
      ],
      insiderTip: 'Visit late afternoon for Santorini blue-hour photos and sunset drinks overlooking the gulf.',
      nearbyIds: ['poro-point-lighthouse', 'sf-city-fountain', 'ma-cho-temple'],
    },
    'poro-point-lighthouse': {
      area: 'Poro Point Baywalk · San Fernando City',
      sundanCategory: 'beach',
      photo: 'assets/images/amber.jpg',
      tagline: 'Historic Spanish-era headland lighthouse & breezy coastal baywalk',
      vibe: ['Historic Lighthouse', 'Baywalk Sunset', 'Ocean Breeze'],
      bestTime: '5:00–6:30 PM',
      hours: 'Open coastal scenic point',
      crowdLevel: 'Breezy · Photographer Favorite',
      walkFromSurf: '22 min ride from San Juan',
      typicalSpend: '₱0 public scenic point',
      highlights: [
        '1885 cylindrical maritime beacon on Poro Point peninsula',
        '360° sea views over Lingayen Gulf & West Philippine Sea',
        'Cool coastal promenade & kite-flying headland',
      ],
      insiderTip: 'Pair with Thunderbird Resort on the same peninsula for a golden-hour photo sweep.',
      nearbyIds: ['thunderbird-poro', 'ma-cho-temple', 'sf-city-fountain'],
    },
    'st-william-cathedral': {
      area: 'Downtown San Fernando City',
      sundanCategory: 'beach',
      photo: 'assets/images/sky.jpg',
      tagline: 'Landmark diocesan cathedral anchoring San Fernando’s historic town square',
      vibe: ['Heritage Architecture', 'City Plaza', 'Historic Center'],
      bestTime: 'Morning or late afternoon',
      hours: '6:00 AM – 7:00 PM daily',
      crowdLevel: 'Classic · Walkable',
      walkFromSurf: '15 min south of Urbiztondo',
      typicalSpend: '₱0',
      highlights: [
        'Twin whitewashed bell towers & grand civic plaza steps',
        'Immediate neighbor to City Fountain and City Hall',
      ],
      insiderTip: 'Great starting point for a quick heritage walk around downtown San Fernando before heading back to the surf.',
      nearbyIds: ['sf-city-fountain', 'sf-city-hall', 'ma-cho-temple'],
    },
    'sf-city-hall': {
      area: 'Downtown San Fernando City',
      sundanCategory: 'beach',
      photo: 'assets/images/sky.jpg',
      tagline: 'Modern civic architectural landmark facing City Fountain & Lion’s Park',
      vibe: ['Modern Civic Landmark', 'Lion’s Park', 'Downtown Hub'],
      bestTime: 'Anytime',
      hours: 'Civic plaza open 24/7',
      crowdLevel: 'Lively · City Center',
      walkFromSurf: '15 min south of Urbiztondo',
      typicalSpend: '₱0',
      highlights: [
        'Sculpted modernist glass portico overlooking City Fountain',
        'Central hub along Francisco Ortega Highway',
      ],
      insiderTip: 'Directly across the dancing fountain square — easy landmark when navigating downtown.',
      nearbyIds: ['sf-city-fountain', 'st-william-cathedral', 'sm-city-la-union'],
    },
    'sm-city-la-union': {
      area: 'Brgy. Biday · San Fernando City',
      sundanCategory: 'food',
      photo: 'assets/images/sky.jpg',
      tagline: 'Modern coastal wave-inspired mall 10 minutes south of Urbiztondo',
      vibe: ['Coastal Wave Mall', 'Dining & Supplies', '10 min from Elyu'],
      bestTime: '10:00 AM – 9:00 PM',
      hours: '10:00 AM – 9:00 PM daily',
      crowdLevel: 'Convenient · Full Amenities',
      walkFromSurf: '10 min ride south via Diversion Rd',
      typicalSpend: '₱200–₱600 dining / essentials',
      highlights: [
        'ATMs, pharmacy, surf-trip essentials & groceries',
        'Air-conditioned dining & coffee break near San Juan',
      ],
      insiderTip: 'Handy stop along Diversion Rd if your group needs cash/ATMs, sunblock, or last-minute beach gear.',
      nearbyIds: ['sf-city-hall', 'ma-cho-temple', 'sj-gateway-arch'],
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
