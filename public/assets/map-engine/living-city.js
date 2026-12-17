/* LOCUS SF — High-Craft WebGL Living City Simulation
 *
 * Features:
 *  - C1-continuous Catmull-Rom spline roads & pedestrian plazas (exact OSM polylines, zero snapping)
 *  - Continuous dt-stepped micro-traffic physics with headway car-following & smooth braking
 *  - Synchronized 3D downtown & highway traffic signal intersections (Green / Amber / Red)
 *  - Full authentic Philippine vehicle fleet:
 *      • TODA Motor Tricycles (motorbike + rider + covered passenger sidecar cab)
 *      • Agile Motorcycles & Scooters (slender two-wheeler + fairing + helmeted rider)
 *      • Box Delivery Trucks (cab-over + roof deflector + striped ribbed cargo van)
 *      • Heavy Cargo / Container Haulers (6-wheel chassis + flatbed shipping container)
 *      • Ilocos Stainless Jeepneys, Provincial Highway Coaches, SUVs & Sedans
 *  - Animated 3D San Fernando Bay coastal vessels (Ferries, Port Cargo Ships, Yachts & Bangkas) with wakes
 *  - Static GPU-batched 3D botanical tree groves & coastal coconut palms (zero per-frame CPU overhead)
 *  - Articulated multi-limb walking humans & plaza clusters + Golden Hour & Night lighting
 */
(function (global) {
  function mulMat4f64(a, b) {
    const out = new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      const b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
      out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function makeOriginMatrix(lng, lat) {
    const mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    const s = mc.meterInMercatorCoordinateUnits();
    return new Float64Array([
      s, 0, 0, 0,
      0, -s, 0, 0,
      0, 0, s, 0,
      mc.x, mc.y, mc.z, 1
    ]);
  }

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }

  // Exact real OpenStreetMap paved road centerlines decoded from packaged map-data.js across San Fernando
  const ROAD_CORRIDORS = [
    // 0. MacArthur Highway / Quezon Avenue / Carlatan North
    {
      name: 'MacArthur Hwy / Quezon Ave',
      cars: 168, speed: 16.0, laneOffset: 1.85, twoWay: true,
      mix: { bus: 0.08, truck_cargo: 0.08, truck_box: 0.10, jeepney: 0.13, trike: 0.22, moto: 0.18, suv: 0.10, sedan: 0.11 },
      pts: [
        [120.321155, 16.578205], [120.321021, 16.579192], [120.320517, 16.582668], [120.320324, 16.583938],
        [120.320061, 16.585789], [120.319895, 16.587084], [120.319803, 16.587979], [120.319659, 16.589192],
        [120.319294, 16.592770], [120.319213, 16.593362], [120.319170, 16.593752], [120.319127, 16.594143],
        [120.319090, 16.594374], [120.318988, 16.595336], [120.318924, 16.595798], [120.318854, 16.596328],
        [120.318752, 16.597315], [120.318693, 16.597737], [120.318403, 16.600060], [120.318146, 16.601849],
        [120.318033, 16.602708], [120.317663, 16.605103], [120.317459, 16.606604], [120.317202, 16.608342],
        [120.317025, 16.609663], [120.316649, 16.611915], [120.316553, 16.612598], [120.316510, 16.613056],
        [120.316483, 16.613457], [120.316477, 16.614197], [120.316510, 16.614824], [120.316590, 16.615467],
        [120.316638, 16.615801], [120.316896, 16.616932], [120.317148, 16.617831], [120.317207, 16.618073],
        [120.317255, 16.618361], [120.317255, 16.618546], [120.317207, 16.618777], [120.316467, 16.621147],
        [120.316290, 16.621625], [120.315952, 16.622442], [120.315877, 16.622694], [120.315828, 16.623033],
        [120.315828, 16.623388], [120.315861, 16.623810], [120.315914, 16.624144], [120.315973, 16.624421],
        [120.316359, 16.625727], [120.316413, 16.625830], [120.316488, 16.625932], [120.316590, 16.626030],
        [120.316724, 16.626133], [120.316858, 16.626205], [120.317389, 16.626426], [120.317572, 16.626534],
        [120.317727, 16.626647], [120.317824, 16.626781], [120.317958, 16.627094], [120.317990, 16.628235],
        [120.317963, 16.628718], [120.317937, 16.628980], [120.317861, 16.629335], [120.317786, 16.629921],
        [120.317706, 16.630415], [120.317615, 16.630826], [120.317556, 16.631016], [120.317427, 16.631335],
        [120.317127, 16.631838], [120.316949, 16.632075], [120.316762, 16.632296], [120.316585, 16.632476],
        [120.316456, 16.632579], [120.316300, 16.632686], [120.316220, 16.632728], [120.316048, 16.632810],
        [120.315818, 16.632887], [120.315346, 16.632974], [120.314857, 16.633046], [120.314670, 16.633113],
        [120.314498, 16.633200], [120.314369, 16.633288], [120.314246, 16.633391], [120.314021, 16.633627],
        [120.313795, 16.633889], [120.313613, 16.634151], [120.312738, 16.635585], [120.312615, 16.635822],
        [120.312315, 16.636521], [120.311907, 16.637610], [120.311333, 16.639091], [120.311022, 16.639918],
        [120.310872, 16.640263], [120.310711, 16.640710], [120.310180, 16.642108], [120.310029, 16.642601],
        [120.309976, 16.642858], [120.309944, 16.643125], [120.309911, 16.643573], [120.309911, 16.644210],
        [120.309922, 16.644344], [120.309976, 16.644580], [120.310035, 16.644734], [120.310094, 16.644863],
        [120.310153, 16.644960], [120.310298, 16.645156], [120.310603, 16.645485], [120.311773, 16.646708],
        [120.312610, 16.647499], [120.313334, 16.648121], [120.313677, 16.648378], [120.314031, 16.648620],
        [120.315260, 16.649421], [120.315539, 16.649637], [120.316000, 16.650033], [120.316697, 16.650665],
        [120.316815, 16.650758], [120.317298, 16.651200], [120.317529, 16.651431], [120.317684, 16.651616],
        [120.317851, 16.651868], [120.318414, 16.652844], [120.318548, 16.653112], [120.318688, 16.653441],
        [120.318827, 16.653826], [120.319026, 16.654443], [120.319283, 16.655188], [120.319401, 16.655440],
        [120.319492, 16.655543], [120.319819, 16.655810], [120.319932, 16.655871], [120.320485, 16.656087],
        [120.320662, 16.656175], [120.320973, 16.656375], [120.321246, 16.656576], [120.321568, 16.656997],
        [120.321772, 16.657316], [120.321980, 16.657667], [120.322250, 16.658241], [120.322536, 16.659043],
        [120.322686, 16.659837], [120.322848, 16.660483], [120.323124, 16.660971], [120.323603, 16.661376],
        [120.324159, 16.661489], [120.324682, 16.661441], [120.325494, 16.661179], [120.326580, 16.660781],
        [120.327828, 16.660308], [120.329214, 16.659765], [120.330339, 16.659425]
      ]
    },
    // 1. San Fernando Diversion Road (logistics & bypass corridor: trucks, buses, motorcycles, tricycles, SUVs, sedans)
    {
      name: 'San Fernando Diversion Rd',
      cars: 120, speed: 18.2, laneOffset: 1.95, twoWay: true,
      mix: { bus: 0.08, truck_cargo: 0.17, truck_box: 0.17, jeepney: 0.07, trike: 0.14, moto: 0.19, suv: 0.09, sedan: 0.09 },
      pts: [
        [120.318945, 16.595639], [120.319294, 16.595701], [120.319680, 16.595727], [120.320656, 16.595757],
        [120.320758, 16.595793], [120.320823, 16.595881], [120.320833, 16.595937], [120.320833, 16.596009],
        [120.320570, 16.597850], [120.319916, 16.602240], [120.319760, 16.603458], [120.319626, 16.604399],
        [120.319278, 16.606990], [120.319058, 16.608522], [120.319036, 16.608938], [120.319042, 16.609139],
        [120.319085, 16.609519], [120.319117, 16.609930], [120.319160, 16.610275], [120.319299, 16.610794],
        [120.319642, 16.611745], [120.320860, 16.615467], [120.321193, 16.616485], [120.321515, 16.617415],
        [120.321885, 16.618530], [120.322255, 16.619738], [120.322448, 16.620309], [120.322684, 16.621142],
        [120.323360, 16.623198], [120.323719, 16.624416], [120.324293, 16.626087], [120.324476, 16.626513],
        [120.324605, 16.626739], [120.324653, 16.626842], [120.324792, 16.627295], [120.324926, 16.627773],
        [120.325168, 16.628461], [120.325248, 16.628739], [120.325543, 16.629536], [120.325629, 16.629736],
        [120.325769, 16.629983], [120.326546, 16.630970], [120.327367, 16.631910], [120.328091, 16.632722],
        [120.328483, 16.633134], [120.329298, 16.634090], [120.330822, 16.635827], [120.331401, 16.636521]
      ]
    },
    // 2. Ortega Highway East / Naguilian Primary
    {
      name: 'Ortega Hwy East / Naguilian Rd',
      cars: 36, speed: 15.0, laneOffset: 1.75, twoWay: true,
      mix: { bus: 0.05, truck_cargo: 0.12, truck_box: 0.12, jeepney: 0.15, trike: 0.22, moto: 0.18, suv: 0.08, sedan: 0.08 },
      pts: [
        [120.321010, 16.615919], [120.322314, 16.616001], [120.323280, 16.616032], [120.324411, 16.616001],
        [120.324567, 16.616001], [120.326788, 16.615924], [120.327984, 16.615909], [120.328703, 16.615919],
        [120.330527, 16.616058], [120.331133, 16.616017], [120.331530, 16.615965], [120.332018, 16.615883],
        [120.333375, 16.615631], [120.334078, 16.615513], [120.335001, 16.615400], [120.335580, 16.615343],
        [120.336299, 16.615246], [120.338337, 16.614809]
      ]
    },
    // 3. Pagdaraoan-Biday Rd (CSI Mall & Commercial North connector)
    {
      name: 'Pagdaraoan–Biday Rd (CSI Corridor)',
      cars: 40, speed: 12.6, laneOffset: 1.45, twoWay: true,
      mix: { bus: 0.0, truck_cargo: 0.08, truck_box: 0.16, jeepney: 0.12, trike: 0.30, moto: 0.22, suv: 0.06, sedan: 0.06 },
      pts: [
        [120.322952, 16.628199], [120.322137, 16.627968], [120.320849, 16.627588], [120.320420, 16.627469],
        [120.319911, 16.627351], [120.319728, 16.627295], [120.318698, 16.627022], [120.318248, 16.626924],
        [120.318049, 16.626873], [120.317824, 16.626781]
      ]
    },
    // 4. Governor Ortega Street (Downtown Market & Commercial Spine)
    {
      name: 'Governor Ortega St',
      cars: 24, speed: 11.4, laneOffset: 1.40, twoWay: true,
      mix: { bus: 0.0, truck_cargo: 0.0, truck_box: 0.10, jeepney: 0.16, trike: 0.36, moto: 0.22, suv: 0.08, sedan: 0.08 },
      pts: [
        [120.316467, 16.621147], [120.316257, 16.620242], [120.316123, 16.619595], [120.316038, 16.619317],
        [120.315802, 16.618299], [120.315405, 16.616788], [120.315008, 16.615004]
      ]
    },
    // 5. Mabini Street (Catbangen to Poro Point Port Freight & Commuter Link)
    {
      name: 'Mabini St (Port Corridor)',
      cars: 34, speed: 13.8, laneOffset: 1.55, twoWay: true,
      mix: { bus: 0.0, truck_cargo: 0.16, truck_box: 0.16, jeepney: 0.12, trike: 0.24, moto: 0.18, suv: 0.07, sedan: 0.07 },
      pts: [
        [120.308715, 16.603278], [120.308801, 16.603546], [120.308881, 16.603849], [120.309032, 16.604265],
        [120.309128, 16.604440], [120.309461, 16.604903], [120.309616, 16.605150], [120.309885, 16.605684],
        [120.310019, 16.606003], [120.310003, 16.606311], [120.309874, 16.606969], [120.309885, 16.607257],
        [120.309970, 16.607936], [120.310078, 16.608568], [120.310110, 16.608841], [120.310190, 16.609329],
        [120.310239, 16.609519], [120.310292, 16.609668], [120.310378, 16.609869], [120.310727, 16.610450],
        [120.310866, 16.610660], [120.311295, 16.611396], [120.311843, 16.612264], [120.312610, 16.613621],
        [120.313532, 16.615189]
      ]
    },
    // 6. Aguila Road (Provincial Capitol & Pagoda Hill Civic Loop)
    {
      name: 'Aguila Rd (Capitol Loop)',
      cars: 20, speed: 11.2, laneOffset: 1.35, twoWay: true,
      mix: { bus: 0.0, truck_cargo: 0.0, truck_box: 0.08, jeepney: 0.08, trike: 0.34, moto: 0.26, suv: 0.12, sedan: 0.12 },
      pts: [
        [120.318167, 16.615009], [120.318135, 16.614778], [120.318151, 16.614233], [120.318215, 16.614089],
        [120.318312, 16.613945], [120.318414, 16.613853], [120.318602, 16.613776], [120.318768, 16.613791],
        [120.318881, 16.614084], [120.318977, 16.614305], [120.319176, 16.614356], [120.319294, 16.614213],
        [120.319224, 16.613806], [120.319138, 16.613570], [120.318881, 16.613236], [120.318967, 16.612722],
        [120.318977, 16.611375], [120.318586, 16.610943], [120.318462, 16.610722], [120.318344, 16.609632],
        [120.318215, 16.608769], [120.318055, 16.608471], [120.317840, 16.608352], [120.317202, 16.608342]
      ]
    },
    // 7. Governor Joaquin L. Ortega Ave (Poro Point Coastal Spine)
    {
      name: 'Poro Point Scenic Ave',
      cars: 18, speed: 13.5, laneOffset: 1.40, twoWay: true,
      mix: { bus: 0.0, truck_cargo: 0.08, truck_box: 0.10, jeepney: 0.06, trike: 0.24, moto: 0.24, suv: 0.14, sedan: 0.14 },
      pts: [
        [120.289607, 16.612269], [120.290052, 16.611308], [120.290310, 16.610799], [120.290696, 16.610131],
        [120.291136, 16.609447], [120.291844, 16.608445], [120.292107, 16.608152], [120.292354, 16.608034],
        [120.292842, 16.607920], [120.293920, 16.607648], [120.295444, 16.607293], [120.296838, 16.606949],
        [120.297718, 16.606718], [120.300341, 16.606085], [120.300980, 16.605921]
      ]
    },
    // 8. Urbiztondo Surf Town Strip (MacArthur Hwy local surf-town cruisers: scooters, tricycles, jeepneys, vans)
    {
      name: 'Urbiztondo Surf Town Strip',
      cars: 28, speed: 10.6, laneOffset: 1.55, twoWay: true,
      mix: { bus: 0.06, truck_cargo: 0.02, truck_box: 0.06, jeepney: 0.16, trike: 0.26, moto: 0.24, suv: 0.12, sedan: 0.08 },
      pts: [
        [120.319027, 16.654444], [120.319544, 16.655585], [120.320307, 16.656019], [120.321091, 16.656455],
        [120.321571, 16.657000], [120.322107, 16.657911], [120.322536, 16.659043], [120.322717, 16.659978],
        [120.323015, 16.660830], [120.323603, 16.661376], [120.324522, 16.661470], [120.325758, 16.661081],
        [120.327459, 16.660448], [120.329685, 16.659576]
      ]
    }
  ];

  // Real Signalized Highway Intersections (Green / Amber / Red 3D signal masts + vehicle stop lines)
  const TRAFFIC_INTERSECTIONS = [
    {
      id: 'jct-cityhall',
      lng: 120.316810, lat: 16.616557,
      cycleSec: 11.0, offsetSec: 0,
      corridors: [{ corIdx: 0, group: 0 }]
    },
    {
      id: 'jct-ortega-diversion',
      lng: 120.321010, lat: 16.615919,
      cycleSec: 12.0, offsetSec: 3.5,
      corridors: [{ corIdx: 1, group: 0 }, { corIdx: 2, group: 1 }]
    },
    {
      id: 'jct-sevilla',
      lng: 120.318935, lat: 16.595720,
      cycleSec: 12.0, offsetSec: 2.0,
      corridors: [{ corIdx: 0, group: 0 }, { corIdx: 1, group: 1 }]
    },
    {
      id: 'jct-biday-diversion',
      lng: 120.324760, lat: 16.627180,
      cycleSec: 11.5, offsetSec: 5.0,
      corridors: [{ corIdx: 1, group: 0 }]
    },
    {
      id: 'jct-urbiztondo-surf',
      lng: 120.321290, lat: 16.656640,
      cycleSec: 12.0, offsetSec: 1.5,
      corridors: [{ corIdx: 0, group: 0 }, { corIdx: 8, group: 0 }]
    }
  ];

  // Open-Water Coastal Vessel Loops (San Fernando Bay & Lingayen Gulf — strictly verified sea coordinates!)
  const BOAT_ROUTES = [
    {
      type: 'ferry', speed: 6.2, phase: 0.12, hullCol: [0.95, 0.96, 0.98], stripeCol: [0.16, 0.45, 0.62],
      pts: [[120.2955, 16.6250], [120.3025, 16.6240], [120.3048, 16.6295], [120.2995, 16.6350], [120.2925, 16.6315]]
    },
    {
      type: 'cargo_ship', speed: 4.5, phase: 0.48, hullCol: [0.22, 0.34, 0.40], stripeCol: [0.76, 0.28, 0.22],
      pts: [[120.2835, 16.6310], [120.2925, 16.6375], [120.2865, 16.6440], [120.2775, 16.6375]]
    },
    {
      type: 'yacht', speed: 7.4, phase: 0.72, hullCol: [0.97, 0.97, 0.95], stripeCol: [0.78, 0.85, 0.26],
      pts: [[120.3030, 16.6195], [120.3072, 16.6228], [120.3050, 16.6272], [120.2998, 16.6242]]
    },
    {
      type: 'bangka', speed: 5.0, phase: 0.25, hullCol: [0.88, 0.72, 0.24], stripeCol: [0.16, 0.56, 0.44],
      pts: [[120.3065, 16.6268], [120.3082, 16.6315], [120.3052, 16.6345], [120.3035, 16.6300]]
    },
    {
      type: 'ferry', speed: 5.8, phase: 0.60, hullCol: [0.96, 0.96, 0.98], stripeCol: [0.18, 0.52, 0.50],
      pts: [[120.2855, 16.5975], [120.2940, 16.5945], [120.2955, 16.5875], [120.2860, 16.5880], [120.2815, 16.5935]]
    },
    {
      type: 'bangka', speed: 5.2, phase: 0.88, hullCol: [0.20, 0.52, 0.76], stripeCol: [0.94, 0.94, 0.92],
      pts: [[120.2948, 16.5990], [120.2985, 16.5952], [120.2970, 16.5905], [120.2925, 16.5940]]
    },
    // Inner-bay inter-island cargo & leisure yacht (route samples validated against the rendered sea layer)
    {
      type: 'cargo_ship', speed: 3.9, phase: 0.33, hullCol: [0.16, 0.30, 0.44], stripeCol: [0.92, 0.62, 0.18],
      pts: [[120.2935, 16.6192], [120.2992, 16.6178], [120.3008, 16.6212], [120.2948, 16.6228]]
    },
    {
      type: 'yacht', speed: 6.6, phase: 0.15, hullCol: [0.98, 0.98, 0.97], stripeCol: [0.18, 0.46, 0.72],
      pts: [[120.3050, 16.6152], [120.3088, 16.6162], [120.3085, 16.6205], [120.3045, 16.6195]]
    },
    // San Juan / Urbiztondo Surf Point coastal bangkas & sunset cruise yacht (verified offshore West Philippine Sea)
    {
      type: 'bangka', speed: 4.6, phase: 0.18, hullCol: [0.98, 0.56, 0.28], stripeCol: [0.04, 0.54, 0.52],
      pts: [[120.3172, 16.6568], [120.3189, 16.6596], [120.3204, 16.6632], [120.3182, 16.6638], [120.3162, 16.6600]]
    },
    {
      type: 'yacht', speed: 6.1, phase: 0.64, hullCol: [0.98, 0.97, 0.94], stripeCol: [0.96, 0.48, 0.26],
      pts: [[120.3145, 16.6552], [120.3168, 16.6585], [120.3176, 16.6636], [120.3142, 16.6644], [120.3125, 16.6592]]
    },
    {
      type: 'bangka', speed: 4.2, phase: 0.42, hullCol: [0.16, 0.58, 0.56], stripeCol: [0.96, 0.86, 0.34],
      pts: [[120.3202, 16.6626], [120.3224, 16.6656], [120.3206, 16.6672], [120.3184, 16.6642]]
    }
  ];

  // Curated Botanical Grove Clusters (strictly inside verified parks, hills, coastal edges & green verges!)
  const BOTANICAL_GROVES = [
    // Downtown City Plaza south park & City Hall perimeter botanical shade groves (clear of City Fountain deck)
    { lng: 120.31695, lat: 16.61546, radiusM: 28, count: 8, palms: 0.30 },
    { lng: 120.31748, lat: 16.61654, radiusM: 18, count: 5, palms: 0.42 },
    // Poro Point Lighthouse & Baywalk coastal palms + Airport greenway
    { lng: 120.28420, lat: 16.61810, radiusM: 64, count: 16, palms: 0.72 },
    { lng: 120.30360, lat: 16.59680, radiusM: 60, count: 12, palms: 0.55 },
    // Pagoda Hill & Capitol Hill lush tropical woodland
    { lng: 120.31935, lat: 16.61455, radiusM: 55, count: 16, palms: 0.22 },
    { lng: 120.31885, lat: 16.61225, radiusM: 48, count: 14, palms: 0.28 },
    // Ma-Cho Temple hillside coastal garden
    { lng: 120.31795, lat: 16.62145, radiusM: 52, count: 14, palms: 0.35 },
    // CSI Mall / Biday green verges & open lots (north, east & south of CSI)
    { lng: 120.32120, lat: 16.62950, radiusM: 72, count: 20, palms: 0.25 },
    { lng: 120.32640, lat: 16.62630, radiusM: 82, count: 22, palms: 0.22 },
    { lng: 120.32570, lat: 16.62910, radiusM: 56, count: 14, palms: 0.26 },
    { lng: 120.32280, lat: 16.62210, radiusM: 58, count: 14, palms: 0.24 },
    // SM City La Union landscaped perimeter & creekside green
    { lng: 120.32490, lat: 16.62480, radiusM: 65, count: 15, palms: 0.35 },
    // Robinsons Sevilla / Diversion green belt
    { lng: 120.32165, lat: 16.60120, radiusM: 75, count: 16, palms: 0.28 },
    { lng: 120.31680, lat: 16.60080, radiusM: 60, count: 12, palms: 0.30 },
    // Poro Point headland park, golf bluff & coastal palms
    { lng: 120.29320, lat: 16.61080, radiusM: 95, count: 22, palms: 0.58 },
    { lng: 120.29750, lat: 16.60860, radiusM: 85, count: 18, palms: 0.55 },
    // Carlatan & Lingsat beach palm groves
    { lng: 120.31140, lat: 16.63480, radiusM: 55, count: 14, palms: 0.65 },
    { lng: 120.30880, lat: 16.64300, radiusM: 65, count: 14, palms: 0.65 },
    // Canaoay / San Vicente South coastal palms
    { lng: 120.30350, lat: 16.59350, radiusM: 65, count: 14, palms: 0.62 },
    // Reservoir Hill & East Tanqui open green fields
    { lng: 120.31980, lat: 16.61890, radiusM: 60, count: 16, palms: 0.18 },
    { lng: 120.32420, lat: 16.61810, radiusM: 70, count: 18, palms: 0.20 },
    { lng: 120.32380, lat: 16.61420, radiusM: 64, count: 16, palms: 0.22 },
    // Poro Point western headland coconut grove
    { lng: 120.28950, lat: 16.61520, radiusM: 80, count: 18, palms: 0.62 },
    // San Juan · Urbiztondo beachfront coconut palm belts, coastal gardens & lush eastern foothills
    { lng: 120.32045, lat: 16.65655, radiusM: 34, count: 11, palms: 0.86 },
    { lng: 120.32120, lat: 16.65795, radiusM: 38, count: 13, palms: 0.86 },
    { lng: 120.32200, lat: 16.65965, radiusM: 42, count: 14, palms: 0.84 },
    { lng: 120.32325, lat: 16.66155, radiusM: 46, count: 16, palms: 0.84 },
    { lng: 120.32475, lat: 16.66235, radiusM: 48, count: 16, palms: 0.82 },
    { lng: 120.32645, lat: 16.66310, radiusM: 58, count: 16, palms: 0.76 },
    // East Urbiztondo lush tropical foothills & palm-lined garden hillsides (east of MacArthur Hwy)
    { lng: 120.32310, lat: 16.65620, radiusM: 64, count: 22, palms: 0.56 },
    { lng: 120.32445, lat: 16.65755, radiusM: 76, count: 28, palms: 0.50 },
    { lng: 120.32565, lat: 16.65910, radiusM: 86, count: 30, palms: 0.44 },
    { lng: 120.32495, lat: 16.66065, radiusM: 70, count: 24, palms: 0.52 },
    { lng: 120.32740, lat: 16.65790, radiusM: 92, count: 28, palms: 0.40 },
    { lng: 120.32820, lat: 16.66080, radiusM: 88, count: 26, palms: 0.42 },
    { lng: 120.32230, lat: 16.65445, radiusM: 68, count: 22, palms: 0.55 },
    { lng: 120.32680, lat: 16.66480, radiusM: 72, count: 20, palms: 0.62 },
    // San Juan Poblacion / Town Plaza tropical trees
    { lng: 120.34060, lat: 16.67140, radiusM: 64, count: 16, palms: 0.42 }
  ];

  // Pedestrian walkways, promenades & plazas
  const PEDESTRIAN_PATHS = [
    { count: 16, z: 0.16, closed: true, speed: 2.05, spread: 2.2, pts: [[120.31682, 16.61598], [120.31712, 16.61592], [120.31734, 16.61578], [120.31718, 16.61550], [120.31688, 16.61560]] },
    { count: 12, z: 0.16, closed: false, speed: 1.95, spread: 1.8, pts: [[120.31702, 16.61666], [120.31732, 16.61657], [120.31760, 16.61649]] },
    { count: 14, z: 0.24, closed: false, speed: 1.90, spread: 2.4, pts: [[120.31796, 16.61292], [120.31814, 16.61302], [120.31820, 16.61326]] },
    { count: 7, z: 5.56, closed: false, speed: 1.95, spread: 0.55, pts: [[120.31649, 16.61543], [120.31669, 16.615405]] },
    { count: 18, z: 0.12, closed: false, speed: 2.15, spread: 1.4, pts: [[120.31636, 16.61515], [120.31645, 16.61580], [120.31658, 16.61642], [120.31602, 16.61664], [120.31542, 16.61682]] },
    { count: 12, z: 0.12, closed: false, speed: 2.05, spread: 1.2, pts: [[120.31666, 16.61522], [120.31676, 16.61585], [120.31688, 16.61635], [120.31730, 16.61626]] },
    { count: 24, z: 0.28, closed: false, speed: 2.00, spread: 2.6, pts: [[120.32148, 16.62486], [120.32198, 16.62483], [120.32252, 16.62481], [120.32296, 16.62489], [120.32346, 16.62516]] },
    { count: 14, z: 0.24, closed: false, speed: 1.95, spread: 2.2, pts: [[120.31845, 16.60032], [120.31868, 16.59995], [120.31896, 16.59970], [120.31932, 16.59966]] },
    { count: 14, z: 0.12, closed: true, speed: 2.00, spread: 1.6, pts: [[120.31555, 16.61742], [120.31625, 16.61722], [120.31658, 16.61768], [120.31588, 16.61802]] },
    { count: 10, z: 0.12, closed: false, speed: 1.95, spread: 1.4, pts: [[120.31410, 16.61712], [120.31470, 16.61702], [120.31510, 16.61735]] },
    { count: 10, z: 0.12, closed: true, speed: 1.90, spread: 1.6, pts: [[120.31292, 16.63675], [120.31338, 16.63668], [120.31328, 16.63642], [120.31295, 16.63650]] },
    { count: 10, z: 0.12, closed: true, speed: 1.90, spread: 1.4, pts: [[120.31468, 16.61385], [120.31438, 16.61388], [120.31445, 16.61405]] },
    { count: 8, z: 0.12, closed: false, speed: 1.85, spread: 1.4, pts: [[120.31715, 16.61482], [120.31742, 16.61472], [120.31750, 16.61435]] },
    // San Juan · Urbiztondo beachfront sunset stroll (golden sand shoreline!)
    { count: 18, z: 0.14, closed: false, speed: 1.55, spread: 3.4, pts: [[120.31995, 16.65695], [120.32045, 16.65770], [120.32105, 16.65855], [120.32162, 16.65945], [120.32235, 16.66060], [120.32345, 16.66198], [120.32425, 16.66235]] },
    // Urbiztondo Surf Town café & food park alley (El Union -> Beach Bum -> Makai Bowls)
    { count: 14, z: 0.14, closed: false, speed: 1.70, spread: 1.6, pts: [[120.32158, 16.65702], [120.32208, 16.65810], [120.32232, 16.65912], [120.32245, 16.65978], [120.32210, 16.65962]] },
    // Flotsam & Jetsam / Clean Beach coastal hangout promenade
    { count: 12, z: 0.14, closed: false, speed: 1.50, spread: 2.0, pts: [[120.32345, 16.66180], [120.32385, 16.66208], [120.32445, 16.66212], [120.32475, 16.66185]] }
  ];

  // Authentic Philippine vehicle, logistics, maritime & botanical palettes
  const CAR_COLORS = [
    [0.95, 0.96, 0.98], [0.78, 0.81, 0.85], [0.30, 0.34, 0.40], [0.74, 0.19, 0.22],
    [0.16, 0.31, 0.52], [0.88, 0.82, 0.70], [0.16, 0.48, 0.49], [0.90, 0.70, 0.18]
  ];
  const JEEP_COLORS = [
    [0.82, 0.18, 0.21], [0.15, 0.44, 0.78], [0.14, 0.58, 0.39], [0.92, 0.70, 0.18]
  ];
  const TRIKE_COLORS = [
    [0.12, 0.58, 0.42], [0.16, 0.46, 0.82], [0.95, 0.74, 0.16], [0.82, 0.20, 0.22], [0.14, 0.62, 0.68]
  ];
  const MOTO_COLORS = [
    [0.84, 0.18, 0.20], [0.15, 0.42, 0.78], [0.22, 0.25, 0.30], [0.95, 0.76, 0.18], [0.94, 0.95, 0.97], [0.14, 0.56, 0.44]
  ];
  const HELMET_COLORS = [
    [0.95, 0.95, 0.97], [0.16, 0.18, 0.22], [0.86, 0.20, 0.22], [0.18, 0.48, 0.82], [0.94, 0.74, 0.18]
  ];
  const TRUCK_CAB_COLORS = [
    [0.95, 0.96, 0.98], [0.18, 0.40, 0.72], [0.80, 0.22, 0.22], [0.88, 0.62, 0.18], [0.20, 0.50, 0.46]
  ];
  const CONTAINER_COLORS = [
    [0.18, 0.50, 0.56], [0.76, 0.28, 0.22], [0.22, 0.38, 0.66], [0.82, 0.58, 0.20], [0.26, 0.54, 0.36]
  ];
  const BUS_COLORS = [
    [0.95, 0.96, 0.98], [0.94, 0.90, 0.80]
  ];
  const BUS_STRIPES = [
    [0.80, 0.16, 0.20], [0.14, 0.36, 0.74], [0.15, 0.55, 0.38]
  ];
  const SHIRT_COLORS = [
    [0.93, 0.94, 0.96], [0.22, 0.40, 0.64], [0.80, 0.30, 0.28], [0.18, 0.56, 0.44],
    [0.90, 0.70, 0.24], [0.42, 0.44, 0.52], [0.68, 0.34, 0.56], [0.28, 0.56, 0.76]
  ];
  const PANTS_COLORS = [
    [0.18, 0.22, 0.29], [0.24, 0.29, 0.38], [0.32, 0.28, 0.24], [0.20, 0.20, 0.23]
  ];
  const SKIN_COLORS = [
    [0.92, 0.78, 0.66], [0.85, 0.68, 0.54], [0.94, 0.82, 0.71]
  ];
  const HAIR_COLORS = [
    [0.12, 0.11, 0.12], [0.22, 0.16, 0.12], [0.16, 0.14, 0.14]
  ];
  const FOLIAGE_PAL = [
    [0.50, 0.70, 0.34], // Refined sunlit botanical olive-sage crown
    [0.37, 0.58, 0.27], // Rich architectural tropical canopy green
    [0.26, 0.45, 0.21]  // Deep grove shaded botanical green
  ];
  const TRUNK_COL = [0.45, 0.34, 0.24];

  function createLivingCityLayer(options = {}) {
    const originLng = 120.3170;
    const originLat = 16.6165;
    const originMc = maplibregl.MercatorCoordinate.fromLngLat([originLng, originLat], 0);
    const originScale = originMc.meterInMercatorCoordinateUnits();
    const mPerDegLng = 111319.49 * Math.cos(originLat * Math.PI / 180);
    const mPerDegLat = 111319.49;
    const toENU = (lng, lat) => {
      const mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
      return [(mc.x - originMc.x) / originScale, (originMc.y - mc.y) / originScale];
    };

    const originModel = makeOriginMatrix(originLng, originLat);
    let solidProg = null;
    let glowProg = null;
    let solidLoc = null;
    let glowLoc = null;
    let solidBuf = null;
    let glowBuf = null;
    let shadowBuf = null;
    let lampBuf = null;
    let lampVertCount = 0;
    let foliageBuf = null;
    let foliageVertCount = 0;
    let foliageShBuf = null;
    let foliageShVertCount = 0;
    let foliageObstacleTest = null;
    let foliageDirty = false;
    let mapRef = null;
    let lightingWarmth = 0.0;
    let nightFactor = 0.0;
    let visible = true;
    let paused = Boolean(options.paused);
    let interacting = false;
    let repaintTimer = null;
    const lowGpu = Boolean(options.lowGpu);
    const isAndroid = Boolean(options.isAndroid);
    const frameIntervalMs = isAndroid ? 56 : (lowGpu ? 42 : 0);
    const densityScale = Math.max(0.30, Math.min(1.0, Number(options.densityScale) || 1.0));
    const walkerScale = Math.max(isAndroid ? 0.35 : 0.55, densityScale);
    const foliageScale = Math.max(isAndroid ? 0.45 : 0.65, densityScale);
    let lastUploadMs = 0;
    let uploadedSolidVerts = 0;
    let uploadedGlowVerts = 0;
    let uploadedShadowVerts = 0;

    // Smooth Catmull-Rom C1 spline builder with true arc-length table
    function buildSplinePath(llPts, closed = false) {
      const raw = llPts.map(([lng, lat]) => toENU(lng, lat));
      const pts = [];
      for (const p of raw) {
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.6) pts.push(p);
      }
      if (pts.length < 2) return null;

      const n = pts.length;
      const dense = [];
      const getPt = idx => closed
        ? pts[((idx % n) + n) % n]
        : pts[Math.max(0, Math.min(n - 1, idx))];

      const segCount = closed ? n : (n - 1);
      for (let i = 0; i < segCount; i++) {
        const p0 = getPt(i - 1);
        const p1 = getPt(i);
        const p2 = getPt(i + 1);
        const p3 = getPt(i + 2);
        const chord = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
        const steps = Math.max(4, Math.min(28, Math.ceil(chord / 2.6)));
        for (let k = 0; k < steps; k++) {
          const t = k / steps;
          const t2 = t * t, t3 = t2 * t;
          const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
          const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
          dense.push([x, y]);
        }
      }
      if (!closed) dense.push(pts[n - 1]);

      const m = dense.length;
      const samples = new Array(m);
      let acc = 0;
      for (let i = 0; i < m; i++) {
        const cur = dense[i];
        const prev = dense[closed ? (i - 1 + m) % m : Math.max(0, i - 1)];
        const next = dense[closed ? (i + 1) % m : Math.min(m - 1, i + 1)];
        if (i > 0) acc += Math.hypot(cur[0] - dense[i - 1][0], cur[1] - dense[i - 1][1]);
        const tx = next[0] - prev[0], ty = next[1] - prev[1];
        const tl = Math.hypot(tx, ty) || 1;
        samples[i] = { x: cur[0], y: cur[1], ux: tx / tl, uy: ty / tl, s: acc };
      }
      const total = closed
        ? acc + Math.hypot(dense[0][0] - dense[m - 1][0], dense[0][1] - dense[m - 1][1])
        : acc;

      return { samples, total, closed };
    }

    function sampleSpline(path, dist, reverse, laneOffset) {
      const tot = path.total;
      let d = dist;
      if (path.closed) {
        d = ((d % tot) + tot) % tot;
      } else {
        d = Math.max(0, Math.min(tot, d));
      }
      if (reverse) d = tot - d;

      const arr = path.samples;
      let lo = 0, hi = arr.length - 1;
      while (lo < hi - 1) {
        const mid = (lo + hi) >> 1;
        if (arr[mid].s <= d) lo = mid;
        else hi = mid;
      }
      const a = arr[lo];
      const b = (path.closed && d > arr[arr.length - 1].s) ? arr[0] : arr[Math.min(arr.length - 1, lo + 1)];
      const segLen = (b === arr[0] && path.closed)
        ? Math.max(0.01, tot - a.s)
        : Math.max(0.01, b.s - a.s);
      const t = Math.max(0, Math.min(1, (d - a.s) / segLen));

      let ux = a.ux + (b.ux - a.ux) * t;
      let uy = a.uy + (b.uy - a.uy) * t;
      const ul = Math.hypot(ux, uy) || 1;
      ux /= ul; uy /= ul;
      if (reverse) { ux = -ux; uy = -uy; }

      const rx = uy, ry = -ux;
      return {
        x: a.x + (b.x - a.x) * t + rx * laneOffset,
        y: a.y + (b.y - a.y) * t + ry * laneOffset,
        ux, uy
      };
    }

    function sampleVehiclePose(path, dist, reverse, laneOffset, halfWB) {
      const f = sampleSpline(path, dist + halfWB, reverse, laneOffset);
      const r = sampleSpline(path, dist - halfWB, reverse, laneOffset);
      const dx = f.x - r.x;
      const dy = f.y - r.y;
      const dl = Math.hypot(dx, dy);
      if (dl < 0.25) return sampleSpline(path, dist, reverse, laneOffset);
      return {
        x: (f.x + r.x) * 0.5,
        y: (f.y + r.y) * 0.5,
        ux: dx / dl,
        uy: dy / dl
      };
    }

    function closestArcDist(path, tx, ty) {
      let bestIdx = 0, bestD2 = Infinity;
      for (let i = 0; i < path.samples.length; i++) {
        const p = path.samples[i];
        const dx = p.x - tx, dy = p.y - ty;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
      }
      return bestD2 < 400 ? path.samples[bestIdx].s : null;
    }

    let seed = 2026;
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

    function pickVehicleType(mix) {
      const roll = rand();
      let acc = 0;
      for (const [k, w] of Object.entries(mix)) {
        acc += w;
        if (roll <= acc) return k;
      }
      return 'sedan';
    }

    // Build Road Splines, Traffic Intersections & Diverse Philippine Fleet
    const roadPaths = ROAD_CORRIDORS.map(cor => buildSplinePath(cor.pts, Boolean(cor.closed)));
    const stopLinesByLane = new Map();
    const signalMasts = [];

    for (const inter of TRAFFIC_INTERSECTIONS) {
      const [ix, iy] = toENU(inter.lng, inter.lat);
      const dirs = [null, null];
      for (const link of inter.corridors) {
        const path = roadPaths[link.corIdx];
        if (!path) continue;
        const rawS = closestArcDist(path, ix, iy);
        if (rawS === null) continue;
        const pt = sampleSpline(path, rawS, false, 0);
        if (link.group === 0 || link.group === 1) dirs[link.group] = { ux: pt.ux, uy: pt.uy };
        const cor = ROAD_CORRIDORS[link.corIdx];
        const dirList = cor.twoWay ? [0, 1] : [0];
        for (const dir of dirList) {
          const forwardS = dir === 1 ? (path.total - rawS) : rawS;
          const stopS = path.closed
            ? ((forwardS - 7.5 + path.total) % path.total)
            : Math.max(8, forwardS - 7.5);
          const key = `${link.corIdx}_${dir}`;
          if (!stopLinesByLane.has(key)) stopLinesByLane.set(key, []);
          stopLinesByLane.get(key).push({ inter, group: link.group, stopS });
        }
      }
      if (!dirs[0] && dirs[1]) dirs[0] = { ux: -dirs[1].uy, uy: dirs[1].ux };
      if (!dirs[1] && dirs[0]) dirs[1] = { ux: dirs[0].uy, uy: -dirs[0].ux };
      signalMasts.push({
        inter, x: ix, y: iy,
        u0: dirs[0] || { ux: 0.16, uy: 0.99 },
        u1: dirs[1] || { ux: 0.99, uy: -0.16 }
      });
    }

    function getSignalPhase(inter, simTime) {
      const mod = ((simTime + inter.offsetSec) % inter.cycleSec + inter.cycleSec) % inter.cycleSec;
      const half = inter.cycleSec * 0.5;
      const amber = 1.4;
      const activeGroup = mod < half ? 0 : 1;
      const inHalf = mod < half ? mod : (mod - half);
      const isAmber = inHalf >= (half - amber);
      return { activeGroup, isAmber };
    }

    const lanes = [];
    const vehicles = [];
    const lampSpots = [];
    const fleetCounts = { trike: 0, moto: 0, truck_box: 0, truck_cargo: 0, jeepney: 0, bus: 0, suv: 0, sedan: 0 };

    ROAD_CORRIDORS.forEach((cor, corIdx) => {
      const path = roadPaths[corIdx];
      if (!path || path.total < 14) return;
      if (corIdx < 3 || corIdx === 8) {
        for (let d = 14; d < path.total; d += 48) {
          const s = sampleSpline(path, d, false, 0);
          lampSpots.push([s.x, s.y]);
        }
      }
      const dirs = cor.twoWay ? [0, 1] : [0];
      const carsPerDir = Math.max(2, Math.round((cor.cars / dirs.length) * densityScale));
      for (const dir of dirs) {
        const laneKey = `${corIdx}_${dir}`;
        const laneIdx = lanes.length;
        const stops = stopLinesByLane.get(laneKey) || [];
        lanes.push({ corIdx, path, reverse: dir === 1, laneOffset: cor.laneOffset, stops, members: [] });
        for (let i = 0; i < carsPerDir; i++) {
          const vType = pickVehicleType(cor.mix);
          fleetCounts[vType] = (fleetCounts[vType] || 0) + 1;

          let bodyCol = CAR_COLORS[Math.floor(rand() * CAR_COLORS.length)];
          let accentCol = bodyCol;
          let riderCol = SHIRT_COLORS[Math.floor(rand() * SHIRT_COLORS.length)];
          let helmetCol = HELMET_COLORS[Math.floor(rand() * HELMET_COLORS.length)];
          let len = 4.4, wid = 1.95, h = 1.55;
          let topSpeed = cor.speed * (0.90 + rand() * 0.22);
          let latBias = 0;

          if (vType === 'suv') {
            len = 4.9; wid = 2.10; h = 1.92; topSpeed *= 0.98;
          } else if (vType === 'jeepney') {
            len = 5.85; wid = 2.08; h = 2.24; topSpeed *= 0.88;
            bodyCol = JEEP_COLORS[Math.floor(rand() * JEEP_COLORS.length)];
            accentCol = [0.92, 0.94, 0.96];
          } else if (vType === 'trike') {
            len = 3.45; wid = 2.06; h = 1.92; topSpeed *= 0.78;
            latBias = 0.26;
            bodyCol = TRIKE_COLORS[Math.floor(rand() * TRIKE_COLORS.length)];
            accentCol = [0.96, 0.97, 0.98];
          } else if (vType === 'moto') {
            len = 2.65; wid = 1.02; h = 1.66; topSpeed *= 1.14;
            latBias = (rand() - 0.5) * 0.72;
            bodyCol = MOTO_COLORS[Math.floor(rand() * MOTO_COLORS.length)];
          } else if (vType === 'truck_box') {
            len = 6.9; wid = 2.34; h = 2.95; topSpeed *= 0.84;
            bodyCol = TRUCK_CAB_COLORS[Math.floor(rand() * TRUCK_CAB_COLORS.length)];
            accentCol = BUS_STRIPES[Math.floor(rand() * BUS_STRIPES.length)];
          } else if (vType === 'truck_cargo') {
            len = 8.4; wid = 2.42; h = 3.15; topSpeed *= 0.80;
            bodyCol = TRUCK_CAB_COLORS[Math.floor(rand() * TRUCK_CAB_COLORS.length)];
            accentCol = CONTAINER_COLORS[Math.floor(rand() * CONTAINER_COLORS.length)];
          } else if (vType === 'bus') {
            len = 9.5; wid = 2.42; h = 3.12; topSpeed *= 0.85;
            bodyCol = BUS_COLORS[Math.floor(rand() * BUS_COLORS.length)];
            accentCol = BUS_STRIPES[Math.floor(rand() * BUS_STRIPES.length)];
          }

          const sPos = ((i + 0.14 + rand() * 0.68) / carsPerDir) * path.total;
          const v = {
            laneIdx, s: sPos, v: topSpeed * 0.72, topSpeed,
            len, wid, h, type: vType, latBias,
            color: bodyCol, accentCol, riderCol, helmetCol,
            brake: 0.0
          };
          vehicles.push(v);
          lanes[laneIdx].members.push(v);
        }
      }
    });

    // Build Coastal Vessels in San Fernando Bay
    const boats = BOAT_ROUTES.map((br) => {
      const path = buildSplinePath(br.pts, true);
      if (!path) return null;
      return {
        path, type: br.type, speed: br.speed,
        s: br.phase * path.total,
        hullCol: br.hullCol, stripeCol: br.stripeCol,
        bobPhase: rand() * Math.PI * 2
      };
    }).filter(Boolean);

    // Walking People + Idle Plaza Clusters
    const walkers = [];
    for (const pp of PEDESTRIAN_PATHS) {
      const path = buildSplinePath(pp.pts, Boolean(pp.closed));
      if (!path || path.total < 4) continue;
      const wCount = Math.max(2, Math.round(pp.count * walkerScale));
      for (let i = 0; i < wCount; i++) {
        walkers.push({
          path, z: pp.z, closed: Boolean(pp.closed),
          dir: (i % 2 === 0) ? 1 : -1,
          offset: (rand() - 0.5) * (pp.spread || 1.8),
          s: (0.06 + rand() * 0.88) * path.total,
          speed: (pp.speed || 1.18) * (0.86 + rand() * 0.28),
          stridePhase: rand() * Math.PI * 2,
          shirt: SHIRT_COLORS[Math.floor(rand() * SHIRT_COLORS.length)],
          pants: PANTS_COLORS[Math.floor(rand() * PANTS_COLORS.length)],
          skin: SKIN_COLORS[Math.floor(rand() * SKIN_COLORS.length)],
          hair: HAIR_COLORS[Math.floor(rand() * HAIR_COLORS.length)],
          hasHat: rand() > 0.84,
          hasBag: rand() > 0.62,
          isCompanion: (i % 4 === 1)
        });
      }
    }

    const idleSpots = [
      [120.32205, 16.62482, 0.28], [120.32232, 16.62480, 0.28], [120.32264, 16.62482, 0.28],
      [120.31702, 16.61578, 0.16], [120.31718, 16.61588, 0.16], [120.31695, 16.61564, 0.16],
      [120.31732, 16.61658, 0.15], [120.31814, 16.61302, 0.24], [120.31896, 16.59972, 0.24]
    ];
    const idlePeople = [];
    for (const [lng, lat, z] of idleSpots) {
      const [bx, by] = toENU(lng, lat);
      for (let k = 0; k < 2; k++) {
        const ang = rand() * Math.PI * 2;
        idlePeople.push({
          x: bx + (k - 0.5) * 0.9, y: by + (k % 2 ? 0.35 : -0.35), z,
          ux: Math.cos(ang + k * Math.PI), uy: Math.sin(ang + k * Math.PI),
          phase: rand() * Math.PI * 2,
          shirt: SHIRT_COLORS[Math.floor(rand() * SHIRT_COLORS.length)],
          pants: PANTS_COLORS[Math.floor(rand() * PANTS_COLORS.length)],
          skin: SKIN_COLORS[Math.floor(rand() * SKIN_COLORS.length)],
          hair: HAIR_COLORS[Math.floor(rand() * HAIR_COLORS.length)]
        });
      }
    }

    // Dynamic physics stepper (vehicles, coastal vessels, pedestrians)
    function stepSimulation(dt, simTime) {
      for (let lIdx = 0; lIdx < lanes.length; lIdx++) {
        const lane = lanes[lIdx];
        const list = lane.members;
        const tot = lane.path.total;
        if (list.length > 1) list.sort((a, b) => a.s - b.s);

        for (let i = 0; i < list.length; i++) {
          const cur = list[i];
          const next = list[(i + 1) % list.length];
          let gap = (i + 1 < list.length)
            ? (next.s - cur.s)
            : (lane.path.closed ? (next.s + tot - cur.s) : 999);
          gap -= (cur.len * 0.5 + next.len * 0.5);

          let wantV = cur.topSpeed;
          const safeDist = 3.4 + cur.v * 0.72;
          if (gap < safeDist * 1.45) {
            const factor = Math.max(0, (gap - 1.8) / (safeDist * 1.25));
            wantV = Math.min(wantV, cur.topSpeed * factor * factor);
            if (gap < 2.2) wantV = 0;
          }

          for (let stIdx = 0; stIdx < lane.stops.length; stIdx++) {
            const st = lane.stops[stIdx];
            const ph = getSignalPhase(st.inter, simTime);
            const isRedOrAmber = (ph.activeGroup !== st.group) || ph.isAmber;
            if (!isRedOrAmber) continue;
            let dToStop = st.stopS - cur.s;
            if (lane.path.closed && dToStop < 0) dToStop += tot;
            if (dToStop > 0.2 && dToStop < 26.0) {
              const stopCap = Math.max(0, (dToStop - 1.4) * 0.52);
              wantV = Math.min(wantV, stopCap);
            }
          }

          const dv = wantV - cur.v;
          const maxAcc = dv >= 0 ? 4.0 : 6.4;
          const stepV = Math.sign(dv) * Math.min(Math.abs(dv), maxAcc * dt);
          cur.v = Math.max(0, cur.v + stepV);
          const brakingNow = (dv < -0.4 || cur.v < 0.35) ? 1.0 : 0.0;
          cur.brake += (brakingNow - cur.brake) * Math.min(1, dt * 8.0);

          cur.s += cur.v * dt;
          if (lane.path.closed) {
            if (cur.s >= tot) cur.s -= tot;
          } else if (cur.s > tot) {
            const first = list[0];
            if (!first || first === cur || first.s > 11.0) {
              cur.s = 0.0;
              cur.v = cur.topSpeed * 0.65;
            } else {
              cur.s = tot;
              cur.v = 0;
            }
          }
        }
      }

      for (let i = 0; i < boats.length; i++) {
        const b = boats[i];
        b.s = (b.s + b.speed * dt) % b.path.total;
      }

      for (let i = 0; i < walkers.length; i++) {
        const w = walkers[i];
        const tot = w.path.total;
        let turnSlow = 1.0;
        if (!w.closed) {
          const margin = 1.6;
          if ((w.dir > 0 && w.s > tot - margin) || (w.dir < 0 && w.s < margin)) {
            const rem = w.dir > 0 ? Math.max(0, tot - w.s) : Math.max(0, w.s);
            turnSlow = Math.max(0.28, rem / margin);
          }
        }
        w.s += w.dir * w.speed * turnSlow * dt;
        if (w.closed) {
          if (w.s >= tot) w.s -= tot;
          else if (w.s < 0) w.s += tot;
        } else {
          if (w.s >= tot) { w.s = tot; w.dir = -1; }
          else if (w.s <= 0) { w.s = 0; w.dir = 1; }
        }
        w.stridePhase += (w.speed * turnSlow) * 3.8 * dt;
      }
    }

    let simTime = 0;
    for (let k = 0; k < 80; k++) { simTime += 0.05; stepSimulation(0.05, simTime); }

    // Pre-allocated dynamic GPU VBOs sized tightly for mobile GPUs (zero allocations during render loop)
    const solidArr = new Float32Array((lowGpu ? 52000 : 220000) * 9);
    const glowArr = new Float32Array((lowGpu ? 10000 : 32000) * 7);
    const shadowArr = new Float32Array((lowGpu ? 12000 : 36000) * 7);

    let sPtr = 0;
    let gPtr = 0;
    let shPtr = 0;

    function pushTriTo(arr, ptrObj, ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz, r, g, b) {
      if (ptrObj.p + 27 > arr.length) return;
      let p = ptrObj.p;
      arr[p++] = ax; arr[p++] = ay; arr[p++] = az; arr[p++] = nx; arr[p++] = ny; arr[p++] = nz; arr[p++] = r; arr[p++] = g; arr[p++] = b;
      arr[p++] = bx; arr[p++] = by; arr[p++] = bz; arr[p++] = nx; arr[p++] = ny; arr[p++] = nz; arr[p++] = r; arr[p++] = g; arr[p++] = b;
      arr[p++] = cx; arr[p++] = cy; arr[p++] = cz; arr[p++] = nx; arr[p++] = ny; arr[p++] = nz; arr[p++] = r; arr[p++] = g; arr[p++] = b;
      ptrObj.p = p;
    }

    function pushTri(ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz, r, g, b) {
      if (sPtr + 27 > solidArr.length) return;
      solidArr[sPtr++] = ax; solidArr[sPtr++] = ay; solidArr[sPtr++] = az;
      solidArr[sPtr++] = nx; solidArr[sPtr++] = ny; solidArr[sPtr++] = nz;
      solidArr[sPtr++] = r; solidArr[sPtr++] = g; solidArr[sPtr++] = b;
      solidArr[sPtr++] = bx; solidArr[sPtr++] = by; solidArr[sPtr++] = bz;
      solidArr[sPtr++] = nx; solidArr[sPtr++] = ny; solidArr[sPtr++] = nz;
      solidArr[sPtr++] = r; solidArr[sPtr++] = g; solidArr[sPtr++] = b;
      solidArr[sPtr++] = cx; solidArr[sPtr++] = cy; solidArr[sPtr++] = cz;
      solidArr[sPtr++] = nx; solidArr[sPtr++] = ny; solidArr[sPtr++] = nz;
      solidArr[sPtr++] = r; solidArr[sPtr++] = g; solidArr[sPtr++] = b;
    }

    function pushOrientedFrustum(cx, cy, z0, z1, hl0, hw0, hl1, hw1, ux, uy, col, topCol, frontShift = 0) {
      const rx = uy, ry = -ux;
      const b0x = cx - ux * hl0 - rx * hw0, b0y = cy - uy * hl0 - ry * hw0;
      const b1x = cx + ux * hl0 - rx * hw0, b1y = cy + uy * hl0 - ry * hw0;
      const b2x = cx + ux * hl0 + rx * hw0, b2y = cy + uy * hl0 + ry * hw0;
      const b3x = cx - ux * hl0 + rx * hw0, b3y = cy - uy * hl0 + ry * hw0;

      const tcx = cx + ux * frontShift, tcy = cy + uy * frontShift;
      const t0x = tcx - ux * hl1 - rx * hw1, t0y = tcy - uy * hl1 - ry * hw1;
      const t1x = tcx + ux * hl1 - rx * hw1, t1y = tcy + uy * hl1 - ry * hw1;
      const t2x = tcx + ux * hl1 + rx * hw1, t2y = tcy + uy * hl1 + ry * hw1;
      const t3x = tcx - ux * hl1 + rx * hw1, t3y = tcy - uy * hl1 + ry * hw1;

      const tc = topCol || col;
      pushTri(t0x, t0y, z1, t1x, t1y, z1, t2x, t2y, z1, 0, 0, 1, tc[0], tc[1], tc[2]);
      pushTri(t0x, t0y, z1, t2x, t2y, z1, t3x, t3y, z1, 0, 0, 1, tc[0], tc[1], tc[2]);
      pushTri(b0x, b0y, z0, b1x, b1y, z0, t1x, t1y, z1, -rx, -ry, 0.25, col[0], col[1], col[2]);
      pushTri(b0x, b0y, z0, t1x, t1y, z1, t0x, t0y, z1, -rx, -ry, 0.25, col[0], col[1], col[2]);
      pushTri(b1x, b1y, z0, b2x, b2y, z0, t2x, t2y, z1, ux * 0.85, uy * 0.85, 0.52, col[0], col[1], col[2]);
      pushTri(b1x, b1y, z0, t2x, t2y, z1, t1x, t1y, z1, ux * 0.85, uy * 0.85, 0.52, col[0], col[1], col[2]);
      pushTri(b2x, b2y, z0, b3x, b3y, z0, t3x, t3y, z1, rx, ry, 0.25, col[0], col[1], col[2]);
      pushTri(b2x, b2y, z0, t3x, t3y, z1, t2x, t2y, z1, rx, ry, 0.25, col[0], col[1], col[2]);
      pushTri(b3x, b3y, z0, b0x, b0y, z0, t0x, t0y, z1, -ux * 0.85, -uy * 0.85, 0.45, col[0], col[1], col[2]);
      pushTri(b3x, b3y, z0, t0x, t0y, z1, t3x, t3y, z1, -ux * 0.85, -uy * 0.85, 0.45, col[0], col[1], col[2]);
    }

    function pushOrientedBox(cx, cy, z0, z1, hl, hw, ux, uy, col, topCol) {
      pushOrientedFrustum(cx, cy, z0, z1, hl, hw, hl, hw, ux, uy, col, topCol, 0);
    }

    function pushShadowQuad(cx, cy, z, hl, hw, ux, uy, alpha) {
      if (shPtr + 42 > shadowArr.length) return;
      const rx = uy, ry = -ux;
      const scx = cx - 0.42, scy = cy - 0.26;
      const p0x = scx - ux * hl - rx * hw, p0y = scy - uy * hl - ry * hw;
      const p1x = scx + ux * hl - rx * hw, p1y = scy + uy * hl - ry * hw;
      const p2x = scx + ux * hl + rx * hw, p2y = scy + uy * hl + ry * hw;
      const p3x = scx - ux * hl + rx * hw, p3y = scy - uy * hl + ry * hw;
      const r = 0.08, g = 0.14, b = 0.13;
      shadowArr[shPtr++] = p0x; shadowArr[shPtr++] = p0y; shadowArr[shPtr++] = z; shadowArr[shPtr++] = r; shadowArr[shPtr++] = g; shadowArr[shPtr++] = b; shadowArr[shPtr++] = alpha;
      shadowArr[shPtr++] = p1x; shadowArr[shPtr++] = p1y; shadowArr[shPtr++] = z; shadowArr[shPtr++] = r; shadowArr[shPtr++] = g; shadowArr[shPtr++] = b; shadowArr[shPtr++] = alpha;
      shadowArr[shPtr++] = p2x; shadowArr[shPtr++] = p2y; shadowArr[shPtr++] = z; shadowArr[shPtr++] = r; shadowArr[shPtr++] = g; shadowArr[shPtr++] = b; shadowArr[shPtr++] = alpha;
      shadowArr[shPtr++] = p0x; shadowArr[shPtr++] = p0y; shadowArr[shPtr++] = z; shadowArr[shPtr++] = r; shadowArr[shPtr++] = g; shadowArr[shPtr++] = b; shadowArr[shPtr++] = alpha;
      shadowArr[shPtr++] = p2x; shadowArr[shPtr++] = p2y; shadowArr[shPtr++] = z; shadowArr[shPtr++] = r; shadowArr[shPtr++] = g; shadowArr[shPtr++] = b; shadowArr[shPtr++] = alpha;
      shadowArr[shPtr++] = p3x; shadowArr[shPtr++] = p3y; shadowArr[shPtr++] = z; shadowArr[shPtr++] = r; shadowArr[shPtr++] = g; shadowArr[shPtr++] = b; shadowArr[shPtr++] = alpha;
    }

    function pushGlowTri(ax, ay, az, bx, by, bz, cx, cy, cz, r, g, b, a0, a1, a2) {
      if (gPtr + 21 > glowArr.length) return;
      glowArr[gPtr++] = ax; glowArr[gPtr++] = ay; glowArr[gPtr++] = az; glowArr[gPtr++] = r; glowArr[gPtr++] = g; glowArr[gPtr++] = b; glowArr[gPtr++] = a0;
      glowArr[gPtr++] = bx; glowArr[gPtr++] = by; glowArr[gPtr++] = bz; glowArr[gPtr++] = r; glowArr[gPtr++] = g; glowArr[gPtr++] = b; glowArr[gPtr++] = a1;
      glowArr[gPtr++] = cx; glowArr[gPtr++] = cy; glowArr[gPtr++] = cz; glowArr[gPtr++] = r; glowArr[gPtr++] = g; glowArr[gPtr++] = b; glowArr[gPtr++] = a2;
    }

    function pushGlowDisc(cx, cy, z, rad, r, g, b, alpha) {
      const segs = 8;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        pushGlowTri(
          cx, cy, z,
          cx + Math.cos(a0) * rad, cy + Math.sin(a0) * rad, z,
          cx + Math.cos(a1) * rad, cy + Math.sin(a1) * rad, z,
          r, g, b, alpha, 0.0, 0.0
        );
      }
    }

    // Build static GPU-batched 3D botanical groves & tropical coconut palms (zero per-frame CPU overhead!)
    function buildFoliageBuffers(gl) {
      if (foliageBuf) { gl.deleteBuffer(foliageBuf); foliageBuf = null; }
      if (foliageShBuf) { gl.deleteBuffer(foliageShBuf); foliageShBuf = null; }
      foliageVertCount = 0;
      foliageShVertCount = 0;
      const verts = [];
      const shVerts = [];
      const pushS = (ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz, col) => {
        verts.push(
          ax, ay, az, nx, ny, nz, col[0], col[1], col[2],
          bx, by, bz, nx, ny, nz, col[0], col[1], col[2],
          cx, cy, cz, nx, ny, nz, col[0], col[1], col[2]
        );
      };
      const addPrism = (cx, cy, z0, z1, r0, r1, sides, col, topCol, rot = 0) => {
        const tc = topCol || col;
        for (let i = 0; i < sides; i++) {
          const a0 = rot + (i / sides) * Math.PI * 2;
          const a1 = rot + ((i + 1) / sides) * Math.PI * 2;
          const c0 = Math.cos(a0), s0 = Math.sin(a0);
          const c1 = Math.cos(a1), s1 = Math.sin(a1);
          const nx = Math.cos((a0 + a1) * 0.5), ny = Math.sin((a0 + a1) * 0.5);
          const b0x = cx + c0 * r0, b0y = cy + s0 * r0;
          const b1x = cx + c1 * r0, b1y = cy + s1 * r0;
          const t0x = cx + c0 * r1, t0y = cy + s0 * r1;
          const t1x = cx + c1 * r1, t1y = cy + s1 * r1;
          pushS(b0x, b0y, z0, b1x, b1y, z0, t1x, t1y, z1, nx * 0.9, ny * 0.9, 0.35, col);
          pushS(b0x, b0y, z0, t1x, t1y, z1, t0x, t0y, z1, nx * 0.9, ny * 0.9, 0.35, col);
          if (r1 > 0.05) {
            pushS(cx, cy, z1, t0x, t0y, z1, t1x, t1y, z1, 0, 0, 1, tc);
          }
        }
      };
      const addShadowDisc = (cx, cy, rad) => {
        const segs = 8;
        const scx = cx - rad * 0.42, scy = cy - rad * 0.28;
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2;
          shVerts.push(
            scx, scy, 0.08, 0.08, 0.17, 0.12, 0.28,
            scx + Math.cos(a0) * rad, scy + Math.sin(a0) * rad, 0.08, 0.08, 0.17, 0.12, 0.0,
            scx + Math.cos(a1) * rad, scy + Math.sin(a1) * rad, 0.08, 0.08, 0.17, 0.12, 0.0
          );
        }
      };

      // Check distance from all active road centerlines so zero trees ever clip onto roads!
      const isNearRoad = (tx, ty, minClearM) => {
        const c2 = minClearM * minClearM;
        for (let r = 0; r < roadPaths.length; r++) {
          const p = roadPaths[r];
          if (!p) continue;
          const arr = p.samples;
          for (let i = 0; i < arr.length; i += 3) {
            const dx = arr[i].x - tx, dy = arr[i].y - ty;
            if (dx * dx + dy * dy < c2) return true;
          }
        }
        return false;
      };

      // Keep modernized City Fountain promenade, City Plaza & sculpted San Juan landmarks clear of random trees
      const plazaClearZones = [
        [...toENU(120.317092, 16.616290), 25.0], // San Fernando City Fountain & curved amphitheater
        [...toENU(120.317080, 16.615800), 22.0]  // City Plaza Civic Auditorium Court
      ];
      if (Array.isArray(global.VERIFIED_LANDMARKS)) {
        for (const lm of global.VERIFIED_LANDMARKS) {
          if (lm && typeof lm.id === 'string' && lm.id.startsWith('sj-')) {
            plazaClearZones.push([...toENU(lm.lng, lm.lat), Math.max(12, (lm.excludeRadiusM || 14) * 0.92)]);
          }
        }
      }
      // Exact Urbiztondo coastline guard so coastal palms never spawn out in the sea
      const SJ_COAST_GUARD = [
        [16.6540, 120.31790], [16.6552, 120.31840], [16.6562, 120.31875], [16.6572, 120.31950],
        [16.6576, 120.32048], [16.6581, 120.32096], [16.6588, 120.32146], [16.6596, 120.32176],
        [16.6606, 120.32176], [16.6615, 120.32208], [16.6621, 120.32270], [16.6626, 120.32395],
        [16.6634, 120.32505], [16.6648, 120.32680]
      ];
      const isInSanJuanSea = (lng, lat) => {
        if (lat < 16.6540 || lat > 16.6648 || lng > 120.3275) return false;
        for (let k = 0; k < SJ_COAST_GUARD.length - 1; k++) {
          const [y0, x0] = SJ_COAST_GUARD[k];
          const [y1, x1] = SJ_COAST_GUARD[k + 1];
          if (lat >= y0 && lat <= y1) {
            const t = (lat - y0) / (y1 - y0 || 1e-9);
            return lng < (x0 + (x1 - x0) * t);
          }
        }
        return false;
      };
      const isInClearZone = (tx, ty) => {
        for (let z = 0; z < plazaClearZones.length; z++) {
          const [zx, zy, zr] = plazaClearZones[z];
          const dx = tx - zx, dy = ty - zy;
          if (dx * dx + dy * dy < zr * zr) return true;
        }
        return false;
      };

      let fSeed = 918273;
      const fRand = () => { fSeed = (Math.imul(fSeed, 1664525) + 1013904223) >>> 0; return fSeed / 4294967296; };

      for (const g of BOTANICAL_GROVES) {
        const [gx, gy] = toENU(g.lng, g.lat);
        const gCount = Math.max(4, Math.round(g.count * foliageScale));
        for (let i = 0; i < gCount; i++) {
          const ang = fRand() * Math.PI * 2;
          const dist = Math.sqrt(fRand()) * g.radiusM;
          const tx = gx + Math.cos(ang) * dist;
          const ty = gy + Math.sin(ang) * dist;
          const tLng = originLng + tx / mPerDegLng;
          const tLat = originLat + ty / mPerDegLat;
          if (isInSanJuanSea(tLng, tLat)) continue;
          if (isNearRoad(tx, ty, 13.5)) continue;
          if (isInClearZone(tx, ty)) continue;
          // Never plant a tree inside (or brushing) a mapped OSM building footprint
          if (foliageObstacleTest) {
            let blocked = false;
            try { blocked = Boolean(foliageObstacleTest(tLng, tLat)); } catch (_) { blocked = false; }
            if (blocked) { lastStats.foliageBuildingSkips = (lastStats.foliageBuildingSkips || 0) + 1; continue; }
          }

          const scale = 0.96 + fRand() * 0.72;
          const isPalm = fRand() < g.palms;
          const baseLeaf = FOLIAGE_PAL[Math.floor(fRand() * FOLIAGE_PAL.length)];
          const hiLeaf = FOLIAGE_PAL[0];
          const loLeaf = FOLIAGE_PAL[2];

          if (isPalm) {
            // Coastal La Union coconut palm: leaning slender trunk + radiating star fronds
            const leanAng = fRand() * Math.PI * 2;
            const leanX = Math.cos(leanAng) * 0.9 * scale;
            const leanY = Math.sin(leanAng) * 0.9 * scale;
            const h1 = 4.2 * scale, h2 = 8.4 * scale;
            addShadowDisc(tx + leanX * 0.6, ty + leanY * 0.6, 3.8 * scale);
            addPrism(tx, ty, 0, h1, 0.34 * scale, 0.25 * scale, 5, TRUNK_COL, TRUNK_COL);
            addPrism(tx + leanX * 0.5, ty + leanY * 0.5, h1 * 0.94, h2, 0.24 * scale, 0.16 * scale, 5, TRUNK_COL, TRUNK_COL);
            const cx = tx + leanX, cy = ty + leanY;
            const fronds = 6;
            for (let f = 0; f < fronds; f++) {
              const fa = leanAng + (f / fronds) * Math.PI * 2;
              const fx = Math.cos(fa), fy = Math.sin(fa);
              const px = -fy, py = fx;
              const tipX = cx + fx * 3.8 * scale, tipY = cy + fy * 3.8 * scale;
              const midX = cx + fx * 2.0 * scale, midY = cy + fy * 2.0 * scale;
              const fCol = (f % 2 === 0) ? hiLeaf : baseLeaf;
              pushS(cx, cy, h2 + 0.15, midX + px * 0.68 * scale, midY + py * 0.68 * scale, h2 + 0.55 * scale, tipX, tipY, h2 - 0.85 * scale, fx * 0.3, fy * 0.3, 0.92, fCol);
              pushS(cx, cy, h2 + 0.15, tipX, tipY, h2 - 0.85 * scale, midX - px * 0.68 * scale, midY - py * 0.68 * scale, h2 + 0.55 * scale, fx * 0.3, fy * 0.3, 0.92, baseLeaf);
            }
          } else {
            // Sculptural multi-tiered lush tropical canopy tree (matches Image 1's rich botanical greens!)
            const rad = 2.95 * scale;
            const trunkH = 2.6 * scale;
            addShadowDisc(tx, ty, rad * 1.32);
            addPrism(tx, ty, 0, trunkH, 0.42 * scale, 0.28 * scale, 5, TRUNK_COL, TRUNK_COL);
            addPrism(tx, ty, trunkH * 0.85, trunkH + 2.4 * scale, rad * 0.72, rad, 6, loLeaf, baseLeaf, fRand());
            addPrism(tx, ty, trunkH + 2.3 * scale, trunkH + 4.4 * scale, rad, rad * 0.54, 6, baseLeaf, hiLeaf, fRand());
            addPrism(tx, ty, trunkH + 4.3 * scale, trunkH + 5.6 * scale, rad * 0.56, 0.15, 6, hiLeaf, hiLeaf, fRand());
          }
        }
      }

      foliageBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, foliageBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      foliageVertCount = verts.length / 9;

      foliageShBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, foliageShBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shVerts), gl.STATIC_DRAW);
      foliageShVertCount = shVerts.length / 7;
    }

    function buildLampBuffer(gl) {
      const verts = [];
      const rad = 14.5;
      const segs = 10;
      for (const [lx, ly] of lampSpots) {
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2;
          verts.push(
            lx, ly, 0.22, 1.0, 0.82, 0.46, 0.34,
            lx + Math.cos(a0) * rad, ly + Math.sin(a0) * rad, 0.22, 1.0, 0.78, 0.40, 0.0,
            lx + Math.cos(a1) * rad, ly + Math.sin(a1) * rad, 0.22, 1.0, 0.78, 0.40, 0.0
          );
        }
      }
      lampBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, lampBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      lampVertCount = verts.length / 7;
    }

    const SOLID_VS = `
      attribute vec3 a_pos;
      attribute vec3 a_normal;
      attribute vec3 a_color;
      uniform mat4 u_mvp;
      varying vec3 v_normal;
      varying vec3 v_color;
      void main() {
        gl_Position = u_mvp * vec4(a_pos, 1.0);
        v_normal = a_normal;
        v_color = a_color;
      }
    `;
    const SOLID_FS = `
      precision mediump float;
      varying vec3 v_normal;
      varying vec3 v_color;
      uniform float u_warmth;
      uniform float u_night;
      void main() {
        vec3 n = normalize(v_normal);
        vec3 daySun = normalize(vec3(0.80, 0.42, 0.52));
        vec3 goldSun = normalize(vec3(-0.84, 0.29, 0.45));
        vec3 sun = normalize(mix(daySun, goldSun, u_warmth));
        float ndl = max(dot(n, sun), 0.0);
        float fill = max(dot(n, vec3(-0.6, -0.3, 0.5)), 0.0);
        vec3 sunTint = mix(vec3(1.03, 1.02, 0.98), vec3(1.16, 0.94, 0.74), u_warmth);
        vec3 dayCol = v_color * (0.56 + 0.48 * ndl * sunTint + 0.11 * fill + 0.06 * max(n.z, 0.0));
        vec3 nightCol = v_color * (0.28 + 0.26 * ndl + 0.08 * max(n.z, 0.0)) * vec3(0.76, 0.86, 1.10);
        vec3 col = mix(dayCol, nightCol, u_night);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `;
    const GLOW_VS = `
      attribute vec3 a_pos;
      attribute vec4 a_color;
      uniform mat4 u_mvp;
      varying vec4 v_color;
      void main() {
        gl_Position = u_mvp * vec4(a_pos, 1.0);
        v_color = a_color;
      }
    `;
    const GLOW_FS = `
      precision mediump float;
      varying vec4 v_color;
      uniform float u_alpha;
      void main() {
        gl_FragColor = vec4(v_color.rgb, v_color.a * u_alpha);
      }
    `;

    const tireCol = [0.13, 0.15, 0.18];
    const glassCol = [0.16, 0.25, 0.35];
    const chromeCol = [0.89, 0.91, 0.94];
    const whiteBoxCol = [0.95, 0.96, 0.97];
    const woodDeckCol = [0.56, 0.44, 0.30];
    const mastCol = [0.22, 0.25, 0.30];
    const visorCol = [0.12, 0.14, 0.17];
    const headLensCol = [0.99, 0.96, 0.82];
    const tailLensCol = [0.92, 0.16, 0.16];
    const amberLensCol = [0.98, 0.72, 0.16];
    const bagCol = [0.24, 0.26, 0.32];
    const wheelOff = [0.60, -0.60];

    // =========================================================================
    // 8 SCULPTED 3D PHILIPPINE VEHICLE ARCHETYPES
    // =========================================================================
    function emitVehicle(c, pos, nightOn, scale) {
      const hl = c.len * 0.5 * scale, hw = c.wid * 0.5 * scale;
      const ux = pos.ux, uy = pos.uy;
      const rx = uy, ry = -ux;

      // Grounded contact shadow + subtle braking nose dip
      pushShadowQuad(pos.x, pos.y, 0.09, hl * 1.10, hw * 1.18, ux, uy, 0.44);
      const brakeDip = c.brake * 0.05 * scale;

      if (c.type === 'trike') {
        // FILIPINO MOTOR TRICYCLE (TODA): motorbike + rider on left + covered passenger sidecar cab on right
        const bikeX = pos.x - rx * (hw * 0.54), bikeY = pos.y - ry * (hw * 0.54);
        const cabX = pos.x + rx * (hw * 0.36), cabY = pos.y + ry * (hw * 0.36);

        // 3 distinct rubber tires (front bike, rear bike, outer sidecar)
        pushOrientedBox(bikeX + ux * (hl * 0.58), bikeY + uy * (hl * 0.58), 0.08, 0.62 * scale, 0.34 * scale, 0.13 * scale, ux, uy, tireCol, tireCol);
        pushOrientedBox(bikeX - ux * (hl * 0.56), bikeY - uy * (hl * 0.56), 0.08, 0.62 * scale, 0.34 * scale, 0.13 * scale, ux, uy, tireCol, tireCol);
        pushOrientedBox(cabX + rx * (hw * 0.46) - ux * (hl * 0.18), cabY + ry * (hw * 0.46) - uy * (hl * 0.18), 0.08, 0.58 * scale, 0.32 * scale, 0.14 * scale, ux, uy, tireCol, tireCol);

        // Motorbike frame, fuel tank, chrome handlebars & headlight
        pushOrientedBox(bikeX, bikeY, 0.36 * scale, 0.88 * scale, hl * 0.72, hw * 0.22, ux, uy, c.color, chromeCol);
        pushOrientedBox(bikeX + ux * (hl * 0.42), bikeY + uy * (hl * 0.42), 0.88 * scale, 1.06 * scale, 0.09 * scale, hw * 0.34, ux, uy, chromeCol, chromeCol);
        pushOrientedBox(bikeX + ux * (hl * 0.76), bikeY + uy * (hl * 0.76), 0.66 * scale, 0.90 * scale, 0.14 * scale, 0.14 * scale, ux, uy, headLensCol, headLensCol);

        // Seated tricycle driver (torso + helmeted head)
        pushOrientedBox(bikeX - ux * (hl * 0.12), bikeY - uy * (hl * 0.12), 0.88 * scale, 1.44 * scale, 0.24 * scale, 0.22 * scale, ux, uy, c.riderCol, c.riderCol);
        pushOrientedBox(bikeX - ux * (hl * 0.10), bikeY - uy * (hl * 0.10), 1.44 * scale, 1.74 * scale, 0.18 * scale, 0.18 * scale, ux, uy, c.helmetCol, c.helmetCol);

        // Sidecar steel coupling bar + painted lower passenger tub
        pushOrientedBox(pos.x, pos.y, 0.30 * scale, 0.44 * scale, 0.16 * scale, hw * 0.58, ux, uy, chromeCol, chromeCol);
        pushOrientedBox(cabX, cabY, 0.24 * scale, 0.96 * scale, hl * 0.84, hw * 0.56, ux, uy, c.color, c.color);
        // Sidecar angled windshield & overhanging painted canopy roof
        pushOrientedFrustum(cabX, cabY, 0.96 * scale, (c.h - 0.12) * scale, hl * 0.78, hw * 0.54, hl * 0.64, hw * 0.50, ux, uy, glassCol, c.accentCol, -hl * 0.04);
        pushOrientedBox(cabX - rx * (hw * 0.12), cabY - ry * (hw * 0.12), (c.h - 0.14) * scale, (c.h + 0.04) * scale, hl * 0.74, hw * 0.68, ux, uy, c.accentCol, c.color);
        // Rear sidecar taillight
        pushOrientedBox(cabX - ux * (hl * 0.84), cabY - uy * (hl * 0.84), 0.46 * scale, 0.66 * scale, 0.09 * scale, 0.18 * scale, ux, uy, tailLensCol, tailLensCol);

      } else if (c.type === 'moto') {
        // AGILE MOTORCYCLE / SCOOTER: twin rubber wheels + sculpted fairing + handlebars + helmeted rider
        pushOrientedBox(pos.x + ux * (hl * 0.64), pos.y + uy * (hl * 0.64), 0.08, 0.64 * scale, 0.34 * scale, 0.14 * scale, ux, uy, tireCol, tireCol);
        pushOrientedBox(pos.x - ux * (hl * 0.64), pos.y - uy * (hl * 0.64), 0.08, 0.64 * scale, 0.34 * scale, 0.14 * scale, ux, uy, tireCol, tireCol);
        // Sculpted bike chassis + front sport fairing + chrome exhaust
        pushOrientedFrustum(pos.x + ux * (hl * 0.06), pos.y + uy * (hl * 0.06), 0.34 * scale, 0.94 * scale, hl * 0.74, hw * 0.56, hl * 0.58, hw * 0.46, ux, uy, c.color, c.color, hl * 0.06);
        pushOrientedBox(pos.x + ux * (hl * 0.44), pos.y + uy * (hl * 0.44), 0.92 * scale, 1.08 * scale, 0.10 * scale, hw * 0.96, ux, uy, chromeCol, chromeCol);
        // Leaning rider torso + arms + glossy crash helmet with dark visor
        pushOrientedFrustum(pos.x - ux * (hl * 0.12), pos.y - uy * (hl * 0.12), 0.86 * scale, 1.42 * scale, 0.28 * scale, 0.28 * scale, 0.24 * scale, 0.26 * scale, ux, uy, c.riderCol, c.riderCol, hl * 0.12);
        pushOrientedBox(pos.x + ux * (hl * 0.02), pos.y + uy * (hl * 0.02), 1.40 * scale, 1.72 * scale, 0.21 * scale, 0.21 * scale, ux, uy, c.helmetCol, c.helmetCol);
        pushOrientedBox(pos.x + ux * (hl * 0.16), pos.y + uy * (hl * 0.16), 1.48 * scale, 1.62 * scale, 0.09 * scale, 0.19 * scale, ux, uy, visorCol, visorCol);
        // Bright front headlamp & rear ruby taillight
        pushOrientedBox(pos.x + ux * (hl * 0.82), pos.y + uy * (hl * 0.82), 0.68 * scale, 0.92 * scale, 0.14 * scale, 0.16 * scale, ux, uy, headLensCol, headLensCol);
        pushOrientedBox(pos.x - ux * (hl * 0.84), pos.y - uy * (hl * 0.84), 0.62 * scale, 0.80 * scale, 0.10 * scale, 0.14 * scale, ux, uy, tailLensCol, tailLensCol);

      } else if (c.type === 'truck_box') {
        // BOX DELIVERY TRUCK (Closed Logistics Van): cab-over cabin + roof fairing + tall striped cargo box
        for (const ws of [-0.62, 0.66]) {
          pushOrientedBox(pos.x + ux * (hl * ws) - rx * (hw * 0.90), pos.y + uy * (hl * ws) - ry * (hw * 0.90), 0.08, 0.78 * scale, 0.50 * scale, 0.22 * scale, ux, uy, tireCol, tireCol);
          pushOrientedBox(pos.x + ux * (hl * ws) + rx * (hw * 0.90), pos.y + uy * (hl * ws) + ry * (hw * 0.90), 0.08, 0.78 * scale, 0.50 * scale, 0.22 * scale, ux, uy, tireCol, tireCol);
        }
        // Steel chassis frame
        pushOrientedBox(pos.x, pos.y, 0.34 * scale, 0.72 * scale, hl * 0.96, hw * 0.92, ux, uy, tireCol, tireCol);
        // Forward cab-over cabin + sloped panoramic windshield + aerodynamic roof deflector
        const cabX = pos.x + ux * (hl * 0.68), cabY = pos.y + uy * (hl * 0.68);
        pushOrientedBox(cabX, cabY, 0.42 * scale, 1.48 * scale, hl * 0.30, hw * 0.94, ux, uy, c.color, c.color);
        pushOrientedFrustum(cabX - ux * (hl * 0.02), cabY - uy * (hl * 0.02), 1.48 * scale, 2.34 * scale, hl * 0.29, hw * 0.92, hl * 0.23, hw * 0.86, ux, uy, glassCol, c.color, -hl * 0.03);
        pushOrientedFrustum(cabX - ux * (hl * 0.05), cabY - uy * (hl * 0.05), 2.34 * scale, 2.80 * scale, hl * 0.22, hw * 0.82, hl * 0.08, hw * 0.74, ux, uy, c.color, c.color, -hl * 0.08);
        // Tall crisp white/silver corrugated cargo box + bold logistics livery stripe
        const boxX = pos.x - ux * (hl * 0.28), boxY = pos.y - uy * (hl * 0.28);
        pushOrientedBox(boxX, boxY, 0.74 * scale, c.h * scale, hl * 0.70, hw * 1.00, ux, uy, whiteBoxCol, chromeCol);
        pushOrientedBox(boxX, boxY, 1.42 * scale, 1.88 * scale, hl * 0.69, hw * 1.02, ux, uy, c.accentCol, c.accentCol);
        // Front chrome bumper, twin headlamps & rear taillights
        pushOrientedBox(pos.x + ux * (hl * 0.98), pos.y + uy * (hl * 0.98), 0.44 * scale, 0.78 * scale, 0.10 * scale, hw * 0.96, ux, uy, chromeCol, headLensCol);
        pushOrientedBox(pos.x - ux * (hl * 0.98), pos.y - uy * (hl * 0.98), 0.50 * scale, 0.76 * scale, 0.09 * scale, hw * 0.86, ux, uy, tailLensCol, tailLensCol);

      } else if (c.type === 'truck_cargo') {
        // HEAVY CARGO / CONTAINER HAULER TRUCK: 6-wheel 3-axle chassis + tractor cab + shipping container
        for (const ws of [-0.72, -0.36, 0.68]) {
          pushOrientedBox(pos.x + ux * (hl * ws) - rx * (hw * 0.92), pos.y + uy * (hl * ws) - ry * (hw * 0.92), 0.08, 0.82 * scale, 0.52 * scale, 0.24 * scale, ux, uy, tireCol, tireCol);
          pushOrientedBox(pos.x + ux * (hl * ws) + rx * (hw * 0.92), pos.y + uy * (hl * ws) + ry * (hw * 0.92), 0.08, 0.82 * scale, 0.52 * scale, 0.24 * scale, ux, uy, tireCol, tireCol);
        }
        // Long steel flatbed deck
        pushOrientedBox(pos.x - ux * (hl * 0.10), pos.y - uy * (hl * 0.10), 0.40 * scale, 0.84 * scale, hl * 0.92, hw * 0.96, ux, uy, tireCol, woodDeckCol);
        // Heavy forward tractor cab + amber roof clearance lights
        const cabX = pos.x + ux * (hl * 0.72), cabY = pos.y + uy * (hl * 0.72);
        pushOrientedBox(cabX, cabY, 0.46 * scale, 1.62 * scale, hl * 0.27, hw * 0.94, ux, uy, c.color, c.color);
        pushOrientedFrustum(cabX - ux * (hl * 0.02), cabY - uy * (hl * 0.02), 1.62 * scale, 2.66 * scale, hl * 0.26, hw * 0.92, hl * 0.20, hw * 0.85, ux, uy, glassCol, c.color, -hl * 0.03);
        pushOrientedBox(cabX + ux * (hl * 0.12), cabY + uy * (hl * 0.12), 2.66 * scale, 2.82 * scale, 0.12 * scale, hw * 0.65, ux, uy, amberLensCol, amberLensCol);
        // Colorful ribbed cargo container with white top ribs
        const contX = pos.x - ux * (hl * 0.26), contY = pos.y - uy * (hl * 0.26);
        pushOrientedBox(contX, contY, 0.84 * scale, c.h * scale, hl * 0.71, hw * 0.98, ux, uy, c.accentCol, c.accentCol);
        pushOrientedBox(contX, contY, (c.h - 0.14) * scale, (c.h + 0.04) * scale, hl * 0.68, hw * 0.92, ux, uy, chromeCol, chromeCol);
        // Front chrome bumper & twin headlights
        pushOrientedBox(pos.x + ux * (hl * 0.99), pos.y + uy * (hl * 0.99), 0.46 * scale, 0.84 * scale, 0.11 * scale, hw * 0.96, ux, uy, chromeCol, headLensCol);

      } else if (c.type === 'jeepney') {
        // ILOCOS STAINLESS JEEPNEY: protruding stainless hood + bullbar + painted body + long roof canopy
        for (const ws of wheelOff) {
          pushOrientedBox(pos.x + ux * (hl * ws) - rx * (hw * 0.88), pos.y + uy * (hl * ws) - ry * (hw * 0.88), 0.08, 0.64 * scale, 0.44 * scale, 0.20 * scale, ux, uy, tireCol, tireCol);
          pushOrientedBox(pos.x + ux * (hl * ws) + rx * (hw * 0.88), pos.y + uy * (hl * ws) + ry * (hw * 0.88), 0.08, 0.64 * scale, 0.44 * scale, 0.20 * scale, ux, uy, tireCol, tireCol);
        }
        pushOrientedBox(pos.x - ux * (hl * 0.16), pos.y - uy * (hl * 0.16), 0.24 * scale, 1.12 * scale, hl * 0.84, hw, ux, uy, c.color, c.color);
        pushOrientedBox(pos.x + ux * (hl * 0.72), pos.y + uy * (hl * 0.72), 0.26 * scale, 1.18 * scale, hl * 0.28, hw * 0.88, ux, uy, chromeCol, chromeCol);
        pushOrientedBox(pos.x + ux * (hl * 1.00), pos.y + uy * (hl * 1.00), 0.28 * scale, 0.62 * scale, 0.10 * scale, hw * 0.82, ux, uy, chromeCol, chromeCol);
        pushOrientedFrustum(pos.x + ux * (hl * 0.36), pos.y + uy * (hl * 0.36), 1.12 * scale, 1.98 * scale, hl * 0.22, hw * 0.90, hl * 0.18, hw * 0.82, ux, uy, glassCol, c.accentCol, -hl * 0.04);
        pushOrientedBox(pos.x - ux * (hl * 0.20), pos.y - uy * (hl * 0.20), 1.95 * scale, c.h * scale, hl * 0.76, hw * 0.94, ux, uy, c.accentCol, chromeCol);
        pushOrientedBox(pos.x + ux * (hl * 0.42), pos.y + uy * (hl * 0.42), (c.h - 0.04) * scale, (c.h + 0.14) * scale, hl * 0.12, hw * 0.72, ux, uy, c.color, headLensCol);

      } else if (c.type === 'bus') {
        // HIGHWAY PROVINCIAL COACH (Partas/Viron style): 6 wheels + livery stripe + panoramic glass + rooftop AC
        for (const ws of [-0.66, 0.0, 0.64]) {
          pushOrientedBox(pos.x + ux * (hl * ws) - rx * (hw * 0.90), pos.y + uy * (hl * ws) - ry * (hw * 0.90), 0.08, 0.78 * scale, 0.56 * scale, 0.22 * scale, ux, uy, tireCol, tireCol);
          pushOrientedBox(pos.x + ux * (hl * ws) + rx * (hw * 0.90), pos.y + uy * (hl * ws) + ry * (hw * 0.90), 0.08, 0.78 * scale, 0.56 * scale, 0.22 * scale, ux, uy, tireCol, tireCol);
        }
        pushOrientedBox(pos.x, pos.y, 0.30 * scale, 1.25 * scale, hl, hw, ux, uy, c.color, c.color);
        pushOrientedBox(pos.x, pos.y, 1.10 * scale, 1.48 * scale, hl * 0.98, hw * 1.02, ux, uy, c.accentCol, c.accentCol);
        pushOrientedFrustum(pos.x, pos.y, 1.48 * scale, (c.h - 0.22) * scale, hl * 0.97, hw * 0.98, hl * 0.92, hw * 0.92, ux, uy, glassCol, c.color, -hl * 0.02);
        pushOrientedBox(pos.x - ux * (hl * 0.10), pos.y - uy * (hl * 0.10), (c.h - 0.22) * scale, c.h * scale, hl * 0.36, hw * 0.60, ux, uy, chromeCol, chromeCol);
        pushOrientedBox(pos.x + ux * (hl * 0.98), pos.y + uy * (hl * 0.98), 0.36 * scale, 0.72 * scale, 0.10 * scale, hw * 0.96, ux, uy, chromeCol, headLensCol);

      } else {
        // SEDAN / SUV
        for (const ws of wheelOff) {
          pushOrientedBox(pos.x + ux * (hl * ws) - rx * (hw * 0.88), pos.y + uy * (hl * ws) - ry * (hw * 0.88), 0.08, 0.58 * scale, 0.42 * scale, 0.18 * scale, ux, uy, tireCol, tireCol);
          pushOrientedBox(pos.x + ux * (hl * ws) + rx * (hw * 0.88), pos.y + uy * (hl * ws) + ry * (hw * 0.88), 0.08, 0.58 * scale, 0.42 * scale, 0.18 * scale, ux, uy, tireCol, tireCol);
        }
        const beltZ = Math.max(0.45 * scale, c.h * 0.54 * scale - brakeDip);
        pushOrientedBox(pos.x, pos.y, 0.22 * scale, beltZ, hl, hw, ux, uy, c.color, c.color);
        const isSuv = (c.type === 'suv');
        const cabBaseL = isSuv ? hl * 0.68 : hl * 0.54;
        const cabTopL = isSuv ? hl * 0.54 : hl * 0.38;
        const cabShift = isSuv ? -hl * 0.14 : -hl * 0.10;
        pushOrientedFrustum(pos.x + ux * cabShift, pos.y + uy * cabShift, beltZ, (c.h * scale) - brakeDip * 0.6, cabBaseL, hw * 0.90, cabTopL, hw * 0.78, ux, uy, glassCol, c.color, -hl * 0.03);
        if (isSuv && scale > 0.7) {
          pushOrientedBox(pos.x + ux * cabShift - rx * (hw * 0.66), pos.y + uy * cabShift - ry * (hw * 0.66), (c.h * scale) - brakeDip * 0.6, ((c.h + 0.08) * scale) - brakeDip * 0.6, cabTopL * 0.92, 0.07 * scale, ux, uy, chromeCol, chromeCol);
          pushOrientedBox(pos.x + ux * cabShift + rx * (hw * 0.66), pos.y + uy * cabShift + ry * (hw * 0.66), (c.h * scale) - brakeDip * 0.6, ((c.h + 0.08) * scale) - brakeDip * 0.6, cabTopL * 0.92, 0.07 * scale, ux, uy, chromeCol, chromeCol);
        }
        if (scale > 0.55) {
          const noseX = pos.x + ux * (hl * 0.99), noseY = pos.y + uy * (hl * 0.99);
          const rearX = pos.x - ux * (hl * 0.99), rearY = pos.y - uy * (hl * 0.99);
          pushOrientedBox(noseX - rx * (hw * 0.68), noseY - ry * (hw * 0.68), 0.38 * scale, 0.58 * scale, 0.09 * scale, 0.18 * scale, ux, uy, headLensCol, headLensCol);
          pushOrientedBox(noseX + rx * (hw * 0.68), noseY + ry * (hw * 0.68), 0.38 * scale, 0.58 * scale, 0.09 * scale, 0.18 * scale, ux, uy, headLensCol, headLensCol);
          pushOrientedBox(rearX - rx * (hw * 0.68), rearY - ry * (hw * 0.68), 0.42 * scale, 0.62 * scale, 0.09 * scale, 0.18 * scale, ux, uy, tailLensCol, tailLensCol);
          pushOrientedBox(rearX + rx * (hw * 0.68), rearY + ry * (hw * 0.68), 0.42 * scale, 0.62 * scale, 0.09 * scale, 0.18 * scale, ux, uy, tailLensCol, tailLensCol);
        }
      }

      // Dynamic Ruby Brake Taillights
      const tailAlpha = nightOn ? (0.72 + c.brake * 0.28) : (c.brake * 0.65);
      if (tailAlpha > 0.06) {
        const bx = pos.x - ux * (hl + 0.14);
        const by = pos.y - uy * (hl + 0.14);
        const tLen = (nightOn ? 3.2 : 1.6) * (0.7 + c.brake * 0.6);
        const tFarX = bx - ux * tLen, tFarY = by - uy * tLen;
        pushGlowTri(
          bx - rx * (hw * 0.78), by - ry * (hw * 0.78), 0.58 * scale,
          bx + rx * (hw * 0.78), by + ry * (hw * 0.78), 0.58 * scale,
          tFarX, tFarY, 0.20,
          1.0, 0.14, 0.12, tailAlpha, tailAlpha, 0.0
        );
      }

      // Warm Night Headlight Cones
      if (nightOn) {
        const fx = pos.x + ux * (hl + 0.16);
        const fy = pos.y + uy * (hl + 0.16);
        const beamLen = (c.type === 'bus' || c.type === 'truck_cargo' ? 15.0 : (c.type === 'moto' ? 8.5 : 11.5)) * scale;
        const spread = (c.type === 'moto' ? 1.3 : 2.3) * scale;
        const farX = fx + ux * beamLen, farY = fy + uy * beamLen;
        pushGlowTri(
          fx - rx * (hw * 0.72), fy - ry * (hw * 0.72), 0.42 * scale,
          farX - rx * spread, farY - ry * spread, 0.18,
          farX + rx * spread, farY + ry * spread, 0.18,
          1.0, 0.95, 0.78, 0.72 * nightFactor, 0.0, 0.0
        );
        pushGlowTri(
          fx - rx * (hw * 0.72), fy - ry * (hw * 0.72), 0.42 * scale,
          farX + rx * spread, farY + ry * spread, 0.18,
          fx + rx * (hw * 0.72), fy + ry * (hw * 0.72), 0.42 * scale,
          1.0, 0.95, 0.78, 0.72 * nightFactor, 0.0, 0.72 * nightFactor
        );
      }
    }

    // =========================================================================
    // ANIMATED 3D SAN FERNANDO BAY COASTAL VESSELS (ECHOING IMAGE 1)
    // =========================================================================
    function emitBoat(b, pos, simT, nightOn, sc = 1.0) {
      const ux = pos.ux, uy = pos.uy;
      const rx = uy, ry = -ux;
      const heave = Math.sin(simT * 1.6 + b.bobPhase) * 0.22 * sc;

      if (b.type === 'ferry') {
        const hl = 17.5 * sc, hw = 4.6 * sc;
        pushShadowQuad(pos.x, pos.y, 0.10, hl * 1.06, hw * 1.16, ux, uy, 0.28);
        // Sculpted flared hull + waterline stripe
        pushOrientedFrustum(pos.x, pos.y, 0.2 + heave, 2.8 * sc + heave, hl * 0.86, hw * 0.80, hl, hw, ux, uy, b.hullCol, b.hullCol, hl * 0.08);
        pushOrientedBox(pos.x, pos.y, 1.3 * sc + heave, 2.0 * sc + heave, hl * 0.92, hw * 0.94, ux, uy, b.stripeCol, b.stripeCol);
        // Tiered white passenger decks & panoramic bridge glass
        pushOrientedFrustum(pos.x - ux * (1.4 * sc), pos.y - uy * (1.4 * sc), 2.8 * sc + heave, 5.6 * sc + heave, hl * 0.68, hw * 0.82, hl * 0.60, hw * 0.74, ux, uy, glassCol, whiteBoxCol, -0.6 * sc);
        pushOrientedBox(pos.x + ux * (2.2 * sc), pos.y + uy * (2.2 * sc), 5.6 * sc + heave, 7.6 * sc + heave, hl * 0.28, hw * 0.64, ux, uy, whiteBoxCol, whiteBoxCol);
        // Twin sculptural funnels
        pushOrientedBox(pos.x - ux * (3.8 * sc), pos.y - uy * (3.8 * sc), 5.6 * sc + heave, 8.8 * sc + heave, 1.8 * sc, 1.4 * sc, ux, uy, b.stripeCol, chromeCol);
        pushOrientedBox(pos.x - ux * (7.8 * sc), pos.y - uy * (7.8 * sc), 5.6 * sc + heave, 8.2 * sc + heave, 1.5 * sc, 1.2 * sc, ux, uy, b.stripeCol, chromeCol);
        // Crisp white V-wake foam trail
        const sternX = pos.x - ux * hl, sternY = pos.y - uy * hl;
        const wakeLen = 40 * sc;
        const wAlpha = nightOn ? 0.24 : 0.58;
        pushGlowTri(
          sternX - rx * (hw * 0.75), sternY - ry * (hw * 0.75), 0.16,
          sternX + rx * (hw * 0.75), sternY + ry * (hw * 0.75), 0.16,
          sternX - ux * wakeLen - rx * (hw * 2.5), sternY - uy * wakeLen - ry * (hw * 2.5), 0.14,
          0.94, 0.99, 1.0, wAlpha, wAlpha, 0.0
        );
        pushGlowTri(
          sternX - rx * (hw * 0.75), sternY - ry * (hw * 0.75), 0.16,
          sternX + rx * (hw * 0.75), sternY + ry * (hw * 0.75), 0.16,
          sternX - ux * wakeLen + rx * (hw * 2.5), sternY - uy * wakeLen + ry * (hw * 2.5), 0.14,
          0.94, 0.99, 1.0, wAlpha, wAlpha, 0.0
        );
      } else if (b.type === 'cargo_ship') {
        const hl = 24.0 * sc, hw = 5.4 * sc;
        pushShadowQuad(pos.x, pos.y, 0.10, hl * 1.05, hw * 1.14, ux, uy, 0.30);
        pushOrientedFrustum(pos.x, pos.y, 0.2 + heave, 3.6 * sc + heave, hl * 0.88, hw * 0.84, hl, hw, ux, uy, b.hullCol, b.stripeCol, hl * 0.06);
        // Aft white superstructure bridge tower
        pushOrientedBox(pos.x - ux * (14.0 * sc), pos.y - uy * (14.0 * sc), 3.6 * sc + heave, 10.6 * sc + heave, 4.4 * sc, hw * 0.86, ux, uy, whiteBoxCol, whiteBoxCol);
        pushOrientedBox(pos.x - ux * (12.2 * sc), pos.y - uy * (12.2 * sc), 8.2 * sc + heave, 9.6 * sc + heave, 1.4 * sc, hw * 0.94, ux, uy, glassCol, whiteBoxCol);
        // Colorful stacked deck containers
        pushOrientedBox(pos.x + ux * (6.0 * sc), pos.y + uy * (6.0 * sc), 3.6 * sc + heave, 6.8 * sc + heave, 5.2 * sc, hw * 0.74, ux, uy, CONTAINER_COLORS[0], CONTAINER_COLORS[0]);
        pushOrientedBox(pos.x - ux * (3.8 * sc), pos.y - uy * (3.8 * sc), 3.6 * sc + heave, 7.6 * sc + heave, 4.6 * sc, hw * 0.74, ux, uy, CONTAINER_COLORS[1], CONTAINER_COLORS[3]);
        const sternX = pos.x - ux * hl, sternY = pos.y - uy * hl;
        const wAlpha = nightOn ? 0.20 : 0.54;
        pushGlowTri(
          sternX - rx * (hw * 0.8), sternY - ry * (hw * 0.8), 0.16,
          sternX + rx * (hw * 0.8), sternY + ry * (hw * 0.8), 0.16,
          sternX - ux * (46 * sc), sternY - uy * (46 * sc), 0.14,
          0.92, 0.98, 1.0, wAlpha, wAlpha, 0.0
        );
      } else if (b.type === 'yacht') {
        const hl = 11.2 * sc, hw = 3.0 * sc;
        pushShadowQuad(pos.x, pos.y, 0.10, hl * 1.06, hw * 1.18, ux, uy, 0.26);
        pushOrientedFrustum(pos.x, pos.y, 0.18 + heave, 2.0 * sc + heave, hl * 0.82, hw * 0.75, hl, hw, ux, uy, b.hullCol, b.stripeCol, hl * 0.12);
        pushOrientedFrustum(pos.x - ux * (1.0 * sc), pos.y - uy * (1.0 * sc), 2.0 * sc + heave, 4.3 * sc + heave, hl * 0.46, hw * 0.72, hl * 0.34, hw * 0.58, ux, uy, glassCol, whiteBoxCol, -0.5 * sc);
        const sternX = pos.x - ux * hl, sternY = pos.y - uy * hl;
        const wAlpha = nightOn ? 0.22 : 0.60;
        pushGlowTri(
          sternX - rx * hw, sternY - ry * hw, 0.16,
          sternX + rx * hw, sternY + ry * hw, 0.16,
          sternX - ux * (28 * sc), sternY - uy * (28 * sc), 0.14,
          0.95, 0.99, 1.0, wAlpha, wAlpha, 0.0
        );
      } else {
        // FILIPINO OUTRIGGER BANGKA (twin bamboo katig outriggers + colored hull + sun shade canopy)
        const hl = 7.8 * sc, hw = 1.55 * sc;
        pushOrientedFrustum(pos.x, pos.y, 0.15 + heave, 1.3 * sc + heave, hl * 0.78, hw * 0.65, hl, hw, ux, uy, b.hullCol, b.stripeCol, hl * 0.06);
        // Twin bamboo outrigger floats & crossbars
        pushOrientedBox(pos.x, pos.y, 0.72 * sc + heave, 0.90 * sc + heave, 0.34 * sc, hw * 3.4, ux, uy, woodDeckCol, woodDeckCol);
        pushOrientedBox(pos.x - rx * (hw * 3.3), pos.y - ry * (hw * 3.3), 0.15 + heave, 0.54 * sc + heave, hl * 0.82, 0.28 * sc, ux, uy, woodDeckCol, woodDeckCol);
        pushOrientedBox(pos.x + rx * (hw * 3.3), pos.y + ry * (hw * 3.3), 0.15 + heave, 0.54 * sc + heave, hl * 0.82, 0.28 * sc, ux, uy, woodDeckCol, woodDeckCol);
        // Shaded passenger awning roof
        pushOrientedBox(pos.x - ux * (0.6 * sc), pos.y - uy * (0.6 * sc), 2.2 * sc + heave, 2.55 * sc + heave, hl * 0.44, hw * 1.15, ux, uy, b.stripeCol, whiteBoxCol);
        const sternX = pos.x - ux * hl, sternY = pos.y - uy * hl;
        const wAlpha = nightOn ? 0.20 : 0.52;
        pushGlowTri(
          sternX - rx * (hw * 0.95), sternY - ry * (hw * 0.95), 0.15,
          sternX + rx * (hw * 0.95), sternY + ry * (hw * 0.95), 0.15,
          sternX - ux * (20 * sc), sternY - uy * (20 * sc), 0.14,
          0.94, 0.99, 1.0, wAlpha, wAlpha, 0.0
        );
      }
    }

    function emitHuman(x, y, z, ux, uy, stridePhase, amp, shirt, pants, skin, hair, hasHat, hasBag, highDetail) {
      const rx = uy, ry = -ux;
      const swing = Math.sin(stridePhase) * amp;
      const legL = 0.34 * swing;
      const legR = -0.34 * swing;
      const liftL = Math.max(0, Math.sin(stridePhase)) * 0.16 * amp;
      const liftR = Math.max(0, -Math.sin(stridePhase)) * 0.16 * amp;
      const bob = Math.abs(Math.sin(stridePhase)) * 0.09 * amp;

      pushShadowQuad(x, y, z + 0.04, 0.42, 0.36, ux, uy, 0.36);
      pushOrientedBox(x + ux * legL - rx * 0.11, y + uy * legL - ry * 0.11, z + liftL, z + 0.72 + bob, 0.13, 0.10, ux, uy, pants, pants);
      pushOrientedBox(x + ux * legR + rx * 0.11, y + uy * legR + ry * 0.11, z + liftR, z + 0.72 + bob, 0.13, 0.10, ux, uy, pants, pants);
      pushOrientedBox(x, y, z + 0.72 + bob, z + 1.38 + bob, 0.17, 0.22, ux, uy, shirt, shirt);

      if (highDetail) {
        const armL = -0.22 * swing;
        const armR = 0.22 * swing;
        pushOrientedBox(x + ux * armL - rx * 0.28, y + uy * armL - ry * 0.28, z + 0.78 + bob, z + 1.32 + bob, 0.09, 0.07, ux, uy, shirt, skin);
        pushOrientedBox(x + ux * armR + rx * 0.28, y + uy * armR + ry * 0.28, z + 0.78 + bob, z + 1.32 + bob, 0.09, 0.07, ux, uy, shirt, skin);
        if (hasBag) pushOrientedBox(x - ux * 0.21, y - uy * 0.21, z + 0.80 + bob, z + 1.30 + bob, 0.10, 0.16, ux, uy, bagCol, bagCol);
      }

      pushOrientedBox(x, y, z + 1.40 + bob, z + 1.72 + bob, 0.15, 0.15, ux, uy, skin, skin);
      if (hasHat) pushOrientedBox(x, y, z + 1.70 + bob, z + 1.80 + bob, 0.24, 0.24, ux, uy, chromeCol, chromeCol);
      else pushOrientedBox(x, y, z + 1.66 + bob, z + 1.78 + bob, 0.16, 0.16, ux, uy, hair, hair);
    }

    let prevFrameTs = performance.now();
    let lastStats = {
      simTime: 0,
      paused,
      vehicles: vehicles.length,
      fleet: fleetCounts,
      boats: boats.length,
      walkers: walkers.length,
      idlePeople: idlePeople.length,
      foliageVerts: 0,
      solidVerts: 0,
      glowVerts: 0,
      shadowVerts: 0,
      maxSolidCap: Math.floor(solidArr.length / 9),
      maxGlowCap: Math.floor(glowArr.length / 7),
      maxShadowCap: Math.floor(shadowArr.length / 7)
    };

    return {
      id: options.id || 'locus-3d-living-city',
      type: 'custom',
      renderingMode: '3d',

      getStats() {
        return { ...lastStats, paused };
      },

      setPaused(p) {
        const next = Boolean(p);
        if (paused === next) return;
        paused = next;
        if (paused && repaintTimer) {
          clearTimeout(repaintTimer);
          repaintTimer = null;
        }
        if (!paused && mapRef) {
          prevFrameTs = performance.now();
          lastUploadMs = 0;
          mapRef.triggerRepaint();
        }
      },

      setInteracting(active) {
        const next = Boolean(active);
        if (interacting === next) return;
        interacting = next;
        if (interacting && repaintTimer) {
          clearTimeout(repaintTimer);
          repaintTimer = null;
        }
        if (!interacting && !paused && mapRef) {
          prevFrameTs = performance.now();
          lastUploadMs = 0;
          mapRef.triggerRepaint();
        }
      },

      setLightingWarmth(w) {
        lightingWarmth = Math.max(0, Math.min(1, Number(w) || 0));
        lastUploadMs = 0;
        if (mapRef) mapRef.triggerRepaint();
      },

      // Supply (lng, lat) => boolean to keep trees out of building footprints; foliage rebuilds on the next frame
      setFoliageObstacleTest(fn) {
        foliageObstacleTest = typeof fn === 'function' ? fn : null;
        foliageDirty = true;
        if (mapRef) mapRef.triggerRepaint();
      },

      setNightFactor(n) {
        nightFactor = Math.max(0, Math.min(1, Number(n) || 0));
        lastUploadMs = 0;
        if (mapRef) mapRef.triggerRepaint();
      },

      setVisible(v) {
        visible = Boolean(v);
        if (mapRef) mapRef.triggerRepaint();
      },

      onAdd(map, gl) {
        mapRef = map;
        solidProg = createProgram(gl, SOLID_VS, SOLID_FS);
        glowProg = createProgram(gl, GLOW_VS, GLOW_FS);
        if (solidProg) {
          solidLoc = {
            pos: gl.getAttribLocation(solidProg, 'a_pos'),
            norm: gl.getAttribLocation(solidProg, 'a_normal'),
            col: gl.getAttribLocation(solidProg, 'a_color'),
            mvp: gl.getUniformLocation(solidProg, 'u_mvp'),
            warmth: gl.getUniformLocation(solidProg, 'u_warmth'),
            night: gl.getUniformLocation(solidProg, 'u_night')
          };
        }
        if (glowProg) {
          glowLoc = {
            pos: gl.getAttribLocation(glowProg, 'a_pos'),
            col: gl.getAttribLocation(glowProg, 'a_color'),
            mvp: gl.getUniformLocation(glowProg, 'u_mvp'),
            alpha: gl.getUniformLocation(glowProg, 'u_alpha')
          };
        }
        solidBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, solidBuf);
        gl.bufferData(gl.ARRAY_BUFFER, solidArr.byteLength, gl.DYNAMIC_DRAW);

        glowBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, glowBuf);
        gl.bufferData(gl.ARRAY_BUFFER, glowArr.byteLength, gl.DYNAMIC_DRAW);

        shadowBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, shadowBuf);
        gl.bufferData(gl.ARRAY_BUFFER, shadowArr.byteLength, gl.DYNAMIC_DRAW);

        buildLampBuffer(gl);
        buildFoliageBuffers(gl);
        lastStats.foliageVerts = foliageVertCount;
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
      },

      render(gl, rawMatrix) {
        if (!visible || !solidProg || !glowProg || !solidLoc || !glowLoc || !mapRef) return;
        const zoom = mapRef.getZoom();
        if (zoom < 11.4) return;
        const matrix = (rawMatrix && rawMatrix.defaultProjectionData)
          ? rawMatrix.defaultProjectionData.mainMatrix
          : rawMatrix;
        if (!matrix) return;

        const nowMs = performance.now();
        // On Android/mobile: pace dynamic simulation & VBO uploads (~18–24 FPS) and freeze during touch pan/pinch so camera stays 60 FPS
        const needsDynamicRebuild = !lowGpu
          || uploadedSolidVerts === 0
          || (!interacting && !paused && (nowMs - lastUploadMs >= frameIntervalMs));

        if (needsDynamicRebuild) {
          let elapsed = paused ? 0 : Math.min(0.15, (nowMs - prevFrameTs) * 0.001);
          prevFrameTs = nowMs;
          while (elapsed > 0) {
            const dt = Math.min(0.05, elapsed);
            simTime += dt;
            stepSimulation(dt, simTime);
            elapsed -= dt;
          }
          lastStats.simTime = +simTime.toFixed(3);
          lastUploadMs = nowMs;
        }

        const mvp = mulMat4f64(matrix, originModel);
        const nightOn = nightFactor > 0.04;

        if (needsDynamicRebuild) {
          const b = mapRef.getBounds();
          const padM = lowGpu ? 90 : 180;
          const minEx = (b.getWest() - originLng) * mPerDegLng - padM;
          const maxEx = (b.getEast() - originLng) * mPerDegLng + padM;
          const minEy = (b.getSouth() - originLat) * mPerDegLat - padM;
          const maxEy = (b.getNorth() - originLat) * mPerDegLat + padM;

          sPtr = 0;
          gPtr = 0;
          shPtr = 0;
          const highDetailHuman = !isAndroid && zoom >= 16.0;

          // 0. Coastal Vessels on San Fernando Bay & Lingayen Gulf (zoom-adaptive diorama scale at overview z11.4–15.6!)
          const boatScale = zoom < 15.6 ? Math.min(4.2, 1.0 + (15.6 - zoom) * 1.22) : 1.0;
          for (let i = 0; i < boats.length; i++) {
            const bt = boats[i];
            const pos = sampleVehiclePose(bt.path, bt.s, false, 0, 4.0);
            if (pos.x < minEx - 160 || pos.x > maxEx + 160 || pos.y < minEy - 160 || pos.y > maxEy + 160) continue;
            emitBoat(bt, pos, simTime, nightOn, boatScale);
          }

          // 1. Traffic Signal Masts & Multi-Archetype Philippine Vehicles (z >= 13.6)
          if (zoom >= 13.6) {
            for (let i = 0; i < signalMasts.length; i++) {
              const m = signalMasts[i];
              if (m.x < minEx || m.x > maxEx || m.y < minEy || m.y > maxEy) continue;
              const ph = getSignalPhase(m.inter, simTime);
              const nsGreen = ph.activeGroup === 0;
              const nsCol = nsGreen
                ? (ph.isAmber ? [0.98, 0.72, 0.16] : [0.16, 0.88, 0.46])
                : [0.92, 0.22, 0.20];
              const ewCol = !nsGreen
                ? (ph.isAmber ? [0.98, 0.72, 0.16] : [0.16, 0.88, 0.46])
                : [0.92, 0.22, 0.20];

              const u0 = m.u0, r0x = u0.uy, r0y = -u0.ux;
              const pAx = m.x + r0x * 5.0 - u0.ux * 4.4, pAy = m.y + r0y * 5.0 - u0.uy * 4.4;
              pushOrientedBox(pAx, pAy, 0.0, 5.4, 0.20, 0.20, u0.ux, u0.uy, mastCol, chromeCol);
              pushOrientedBox(pAx - r0x * 2.4, pAy - r0y * 2.4, 5.12, 5.44, 0.13, 2.6, u0.ux, u0.uy, mastCol, chromeCol);
              pushOrientedBox(pAx - r0x * 2.9, pAy - r0y * 2.9, 4.92, 5.66, 0.26, 0.62, u0.ux, u0.uy, visorCol, visorCol);
              pushOrientedBox(pAx - r0x * 2.9, pAy - r0y * 2.9, 5.00, 5.58, 0.30, 0.44, u0.ux, u0.uy, nsCol, nsCol);
              pushGlowDisc(pAx - r0x * 2.9, pAy - r0y * 2.9, 5.30, 2.5, nsCol[0], nsCol[1], nsCol[2], nightOn ? 0.86 : 0.46);

              const u1 = m.u1, r1x = u1.uy, r1y = -u1.ux;
              const pBx = m.x - r1x * 5.0 + u1.ux * 4.4, pBy = m.y - r1y * 5.0 + u1.uy * 4.4;
              pushOrientedBox(pBx, pBy, 0.0, 5.4, 0.20, 0.20, u1.ux, u1.uy, mastCol, chromeCol);
              pushOrientedBox(pBx + r1x * 2.4, pBy + r1y * 2.4, 5.12, 5.44, 0.13, 2.6, u1.ux, u1.uy, mastCol, chromeCol);
              pushOrientedBox(pBx + r1x * 2.9, pBy + r1y * 2.9, 4.92, 5.66, 0.26, 0.62, u1.ux, u1.uy, visorCol, visorCol);
              pushOrientedBox(pBx + r1x * 2.9, pBy + r1y * 2.9, 5.00, 5.58, 0.30, 0.44, u1.ux, u1.uy, ewCol, ewCol);
              pushGlowDisc(pBx + r1x * 2.9, pBy + r1y * 2.9, 5.30, 2.5, ewCol[0], ewCol[1], ewCol[2], nightOn ? 0.86 : 0.46);
            }

            // Subtle zoom-adaptive silhouette readability boost so tricycles, motorcycles & trucks read crisply at z15–17
            const zoomReadability = zoom < 15.6 ? 1.32 : (zoom < 17.2 ? 1.24 : 1.14);
            for (let i = 0; i < vehicles.length; i++) {
              const c = vehicles[i];
              const lane = lanes[c.laneIdx];
              let edgeScale = 1.0;
              if (!lane.path.closed) {
                if (c.s < 14) edgeScale = Math.max(0.08, c.s / 14);
                else if (c.s > lane.path.total - 14) edgeScale = Math.max(0.08, (lane.path.total - c.s) / 14);
              }
              if (edgeScale < 0.15) continue;
              const halfWB = Math.min(2.6, c.len * 0.34);
              const pos = sampleVehiclePose(lane.path, c.s, lane.reverse, lane.laneOffset + (c.latBias || 0), halfWB);
              if (pos.x < minEx || pos.x > maxEx || pos.y < minEy || pos.y > maxEy) continue;
              emitVehicle(c, pos, nightOn, edgeScale * zoomReadability);
            }
          }

          // 2. Articulated Walking Humans & Plaza Clusters (z >= 15.0; deferred to close zoom on Android)
          if (zoom >= (isAndroid ? 16.8 : 15.0)) {
            for (let i = 0; i < walkers.length; i++) {
              const w = walkers[i];
              const pos = sampleSpline(w.path, w.s, w.dir < 0, w.offset);
              if (pos.x < minEx || pos.x > maxEx || pos.y < minEy || pos.y > maxEy) continue;
              emitHuman(pos.x, pos.y, w.z, pos.ux, pos.uy, w.stridePhase, 1.0, w.shirt, w.pants, w.skin, w.hair, w.hasHat, w.hasBag, highDetailHuman);
              if (w.isCompanion && !isAndroid) {
                const rx = pos.uy, ry = -pos.ux;
                emitHuman(pos.x + rx * 0.84, pos.y + ry * 0.84, w.z, pos.ux, pos.uy, w.stridePhase + 0.9, 1.0, w.pants, w.shirt, w.skin, w.hair, false, false, highDetailHuman);
              }
            }
            if (!isAndroid && zoom >= 15.6) {
              for (let i = 0; i < idlePeople.length; i++) {
                const p = idlePeople[i];
                if (p.x < minEx || p.x > maxEx || p.y < minEy || p.y > maxEy) continue;
                const sway = Math.sin(simTime * 1.6 + p.phase) * 0.25;
                emitHuman(p.x, p.y, p.z, p.ux, p.uy, simTime * 1.4 + p.phase, 0.15 + Math.abs(sway) * 0.2, p.shirt, p.pants, p.skin, p.hair, false, false, highDetailHuman);
              }
            }
          }

          // 2B. Animated 3D San Fernando City Fountain Dancing Water Jets & Night Light Show (z >= 15.0)
          if (zoom >= 15.0) {
            const [fx, fy] = toENU(120.317092, 16.616290);
            if (fx >= minEx && fx <= maxEx && fy >= minEy && fy <= maxEy) {
              const litShow = Math.max(nightFactor, lightingWarmth * 0.55);
              const showPalette = [
                [0.22, 0.78, 0.98], // Coastal Cyan-Sapphire
                [0.98, 0.76, 0.24], // Warm Civic Gold
                [0.96, 0.34, 0.52], // Coral Rose
                [0.20, 0.88, 0.68]  // Luminous Turquoise
              ];
              const phaseColor = (offset) => {
                const p = ((simTime * 0.34 + offset) % showPalette.length + showPalette.length) % showPalette.length;
                const idx0 = Math.floor(p);
                const idx1 = (idx0 + 1) % showPalette.length;
                const frac = p - idx0;
                const c0 = showPalette[idx0], c1 = showPalette[idx1];
                return [
                  c0[0] + (c1[0] - c0[0]) * frac,
                  c0[1] + (c1[1] - c0[1]) * frac,
                  c0[2] + (c1[2] - c0[2]) * frac
                ];
              };
              const mainHue = phaseColor(0.0);
              const accentHue = phaseColor(1.5);
              const waterCol = litShow > 0.15
                ? [0.68 + mainHue[0] * 0.32, 0.84 + mainHue[1] * 0.16, 0.94 + mainHue[2] * 0.06]
                : [0.74, 0.92, 0.98];
              const foamCol = litShow > 0.15
                ? [0.85 + accentHue[0] * 0.15, 0.90 + accentHue[1] * 0.10, 0.95 + accentHue[2] * 0.05]
                : [0.95, 0.99, 1.00];

              // Central soaring vertical dancing column (1.5 m -> ~5.6 m)
              const centerTop = 4.2 + 1.45 * Math.sin(simTime * 2.15);
              pushOrientedFrustum(fx, fy, 1.48, centerTop, 0.22, 0.22, 0.44, 0.44, 1, 0, waterCol, foamCol, 0);
              pushOrientedFrustum(fx, fy, centerTop - 0.35, centerTop + 0.52, 0.46, 0.46, 0.18, 0.18, 1, 0, foamCol, foamCol, 0);

              // Inner ring of 8 choreographed arcing dancing water jets (r = 2.15 m)
              for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                const ux = Math.cos(a), uy = Math.sin(a);
                const jx = fx + ux * 2.15, jy = fy + uy * 2.15;
                const jH = 2.15 + 1.15 * Math.sin(simTime * 2.85 - i * 0.785);
                pushOrientedFrustum(jx, jy, 0.88, 0.88 + jH, 0.12, 0.12, 0.26, 0.26, ux, uy, waterCol, foamCol, -0.35);
                if (litShow > 0.12) {
                  const ic = phaseColor(i * 0.35);
                  pushGlowDisc(jx, jy, 0.74, 1.35, ic[0], ic[1], ic[2], 0.52 * litShow);
                }
              }

              // Outer ring of 12 rhythmic mist jets (r = 4.05 m)
              for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                const ux = Math.cos(a), uy = Math.sin(a);
                const jx = fx + ux * 4.05, jy = fy + uy * 4.05;
                const jH = 1.28 + 0.78 * Math.sin(simTime * 2.35 + i * 0.523);
                pushOrientedFrustum(jx, jy, 0.82, 0.82 + jH, 0.10, 0.10, 0.21, 0.21, ux, uy, waterCol, foamCol, -0.45);
              }

              // Dynamic sunlit ripple shimmer (Day) + luminous colorful dancing fountain glow (Golden/Night)
              const shimmerR = 5.1 + 0.35 * Math.sin(simTime * 3.1);
              pushGlowDisc(fx, fy, 0.72, shimmerR, mainHue[0], mainHue[1], mainHue[2], litShow > 0.12 ? (0.78 * litShow) : 0.22);
              pushGlowDisc(fx, fy, centerTop * 0.65, 2.7, accentHue[0], accentHue[1], accentHue[2], litShow > 0.12 ? (0.64 * litShow) : 0.16);

              // 4 illuminated corner plaza light columns (warm golden pools at Golden Hour / Night)
              if (litShow > 0.12) {
                const rotRad = -11.5 * Math.PI / 180;
                const cr = Math.cos(rotRad), sr = Math.sin(rotRad);
                for (const lx of [-10.2, 10.2]) {
                  for (const ly of [-6.4, 6.4]) {
                    const wx = fx + lx * cr - ly * sr;
                    const wy = fy + lx * sr + ly * cr;
                    pushGlowDisc(wx, wy, 4.15, 3.2, 1.0, 0.84, 0.44, 0.72 * litShow);
                  }
                }
              }
            }
          }

          // 2C. Animated Urbiztondo Multi-Row Surf Swells, 3D Surfers & Warm Surf-Town String-Light Glow (z >= 14.4)
          if (zoom >= 14.4) {
            // Verified offshore surf-break lines hugging the exact Urbiztondo coastline (ux, uy along shore; nx, ny shoreward)
            const surfLines = [
              [120.31935, 16.65780, 26, 0.00, 0.56, 0.83],
              [120.31990, 16.65845, 30, 0.24, 0.52, 0.85],
              [120.32045, 16.65915, 28, 0.48, 0.42, 0.91],
              [120.32095, 16.65995, 28, 0.72, 0.20, 0.98],
              [120.32125, 16.66095, 26, 0.16, 0.28, 0.96],
              [120.32205, 16.66205, 28, 0.58, 0.62, 0.78],
              [120.32315, 16.66275, 26, 0.84, 0.78, 0.63]
            ];
            const swellCol = nightOn ? [0.16, 0.34, 0.50] : [0.34, 0.76, 0.86];
            const crestCol = nightOn ? [0.42, 0.62, 0.78] : [0.94, 0.99, 1.00];
            for (const [wlng, wlat, span, phase, ux, uy] of surfLines) {
              const [wx0, wy0] = toENU(wlng, wlat);
              if (wx0 < minEx - 60 || wx0 > maxEx + 60 || wy0 < minEy - 60 || wy0 > maxEy + 60) continue;
              const nx = uy, ny = -ux; // shoreward vector (+east / +southeast)
              // Two staggered wave sets rolling gently shoreward
              for (let row = 0; row < 2; row++) {
                const cycle = ((simTime * 0.28 + phase + row * 0.5) % 1 + 1) % 1;
                const slide = (cycle - 0.5) * 28.0;
                const wx = wx0 + nx * slide;
                const wy = wy0 + ny * slide;
                const fade = Math.sin(cycle * Math.PI);
                if (fade < 0.08) continue;
                const swellH = 0.26 + fade * 0.32;
                // Curved turquoise swell lip + crisp whitewater curling foam crest
                pushOrientedBox(wx - nx * 1.1, wy - ny * 1.1, 0.04, swellH * 0.78, span * 0.46, 1.45, ux, uy, swellCol, crestCol);
                pushOrientedBox(wx, wy, 0.08, swellH, span * 0.42, 0.72 + fade * 0.55, ux, uy, crestCol, [0.98, 1.0, 1.0]);
                pushGlowDisc(wx + nx * 0.6, wy + ny * 0.6, 0.14, span * 0.38, 0.70, 0.95, 0.99, fade * (nightOn ? 0.18 : 0.44));
              }
            }

            // Miniature 3D Surfers riding colorful longboards on the Urbiztondo point break!
            if (zoom >= 15.6) {
              const surfers = [
                [120.31985, 16.65795, 0.00, [0.98, 0.46, 0.26], [0.12, 0.20, 0.30]],
                [120.32028, 16.65848, 0.35, [0.95, 0.78, 0.24], [0.06, 0.48, 0.46]],
                [120.32075, 16.65912, 0.68, [0.96, 0.97, 0.98], [0.84, 0.26, 0.24]],
                [120.32108, 16.66010, 0.18, [0.46, 0.86, 0.82], [0.18, 0.24, 0.36]],
                [120.32195, 16.66175, 0.52, [0.96, 0.54, 0.32], [0.14, 0.44, 0.64]]
              ];
              for (const [slng, slat, ph, boardCol, rashCol] of surfers) {
                const [sx0, sy0] = toENU(slng, slat);
                if (sx0 < minEx - 30 || sx0 > maxEx + 30 || sy0 < minEy - 30 || sy0 > maxEy + 30) continue;
                const cyc = ((simTime * 0.28 + ph) % 1 + 1) % 1;
                const riding = cyc < 0.65;
                const rideP = riding ? (cyc / 0.65) : ((cyc - 0.65) / 0.35);
                // Glide shoreward with gentle carving weave while riding, then paddle smoothly back out
                const adv = riding ? (-10.0 + rideP * 22.0) : (12.0 - rideP * 22.0);
                const carve = riding ? Math.sin(rideP * Math.PI * 2.5) * 3.8 : 0.0;
                const sx = sx0 + adv * 0.82 + carve * 0.48;
                const sy = sy0 - adv * 0.54 + carve * 0.84;
                const dirX = riding ? (0.82 + Math.cos(rideP * Math.PI * 2.5) * 0.34) : -0.82;
                const dirY = riding ? (-0.54 + Math.cos(rideP * Math.PI * 2.5) * 0.42) : 0.54;
                const dl = Math.hypot(dirX, dirY) || 1;
                const ux = dirX / dl, uy = dirY / dl;
                // Sleek colorful longboard (2.8 m)
                pushOrientedBox(sx, sy, 0.14, 0.34, 1.45, 0.38, ux, uy, boardCol, boardCol);
                if (riding) {
                  // Articulated crouching surfer silhouette carving the swell
                  pushOrientedBox(sx, sy, 0.34, 1.05, 0.22, 0.24, ux, uy, [0.16, 0.20, 0.26], [0.16, 0.20, 0.26]);
                  pushOrientedBox(sx, sy, 1.05, 1.58, 0.24, 0.28, ux, uy, rashCol, rashCol);
                  pushOrientedBox(sx, sy, 1.58, 1.92, 0.18, 0.18, ux, uy, [0.88, 0.72, 0.58], [0.16, 0.14, 0.14]);
                  // Sparkling tail foam spray behind the carving longboard
                  pushGlowDisc(sx - ux * 1.8, sy - uy * 1.8, 0.18, 1.85, 0.94, 0.99, 1.0, nightOn ? 0.24 : 0.62);
                } else {
                  // Paddling back out lying on the board
                  pushOrientedBox(sx, sy, 0.34, 0.62, 0.62, 0.24, ux, uy, rashCol, [0.88, 0.72, 0.58]);
                }
              }
            }

            // Warm bohemian string-light, arch uplight & café patio glow across all Urbiztondo hangouts at Golden Hour & Night
            const hangGlow = Math.max(nightFactor, lightingWarmth * 0.58);
            if (hangGlow > 0.12) {
              const glowSpots = [
                [120.324555, 16.661986, 14.5, 1.00, 0.66, 0.28], // Flotsam & Jetsam sunset courtyard
                [120.322182, 16.659040, 13.0, 1.00, 0.72, 0.34], // Beach Bum Food Park string lights
                [120.322399, 16.659647, 10.0, 1.00, 0.76, 0.38], // El Union Coffee warm porch
                [120.321544, 16.657902, 14.0, 0.24, 0.88, 0.94], // Kahuna Resort illuminated turquoise pool
                [120.320715, 16.656141, 11.0, 1.00, 0.56, 0.26], // Surf Shack wood-fired pizza & live stage
                [120.323797, 16.662071, 10.0, 1.00, 0.80, 0.46], // Clean Beach Coffee deck glow
                [120.321519, 16.656959, 9.0,  1.00, 0.64, 0.30], // Olas Banditos cantina
                [120.320233, 16.657014, 11.5, 1.00, 0.74, 0.40], // San Juan Surf Resort deck
                [120.321880, 16.660220, 13.0, 1.00, 0.70, 0.32], // Kabsat beachfront rattan deck
                [120.323150, 16.658550, 10.5, 1.00, 0.78, 0.44], // Masa Bakehouse garden lights
                [120.322550, 16.661450, 11.5, 1.00, 0.72, 0.38], // Sebay Surf Central lawn lights
                [120.321613, 16.656572, 10.0, 0.98, 0.64, 0.32], // Vessel Hostel rooftop pergola
                [120.321280, 16.656640, 11.0, 0.30, 0.90, 0.84], // Urbiztondo Gateway Arch coastal uplights
                [120.321680, 16.658960, 11.5, 1.00, 0.74, 0.36]  // Urbiztondo Beach sunset cabanas
              ];
              for (const [glng, glat, rad, r, g, b] of glowSpots) {
                const [gx, gy] = toENU(glng, glat);
                if (gx < minEx || gx > maxEx || gy < minEy || gy > maxEy) continue;
                const twinkle = 0.88 + 0.12 * Math.sin(simTime * 2.4 + gx * 0.13);
                pushGlowDisc(gx, gy, 1.2, rad, r, g, b, 0.60 * hangGlow * twinkle);
              }
            }
          }

          uploadedSolidVerts = sPtr / 9;
          uploadedGlowVerts = gPtr / 7;
          uploadedShadowVerts = isAndroid ? 0 : (shPtr / 7);
          lastStats.solidVerts = uploadedSolidVerts;
          lastStats.glowVerts = uploadedGlowVerts;
          lastStats.shadowVerts = uploadedShadowVerts;
        }

        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.disable(gl.CULL_FACE);

        if (foliageDirty) {
          foliageDirty = false;
          buildFoliageBuffers(gl);
          lastStats.foliageVerts = foliageVertCount;
        }
        const showFoliage = zoom >= 13.8 && foliageBuf && foliageVertCount > 0;
        const shadowAlpha = Math.max(0.05, 1.0 - nightFactor * 0.85);

        // Pass 1: Ground Contact Shadows (Foliage Groves + Vehicles + Vessels + Pedestrians)
        if (shadowAlpha > 0.06 && (uploadedShadowVerts > 0 || (showFoliage && foliageShBuf && foliageShVertCount))) {
          gl.useProgram(glowProg);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          gl.uniformMatrix4fv(glowLoc.mvp, false, mvp);
          gl.uniform1f(glowLoc.alpha, shadowAlpha);
          gl.enableVertexAttribArray(glowLoc.pos);
          gl.enableVertexAttribArray(glowLoc.col);

          if (showFoliage && foliageShBuf && foliageShVertCount) {
            gl.bindBuffer(gl.ARRAY_BUFFER, foliageShBuf);
            gl.vertexAttribPointer(glowLoc.pos, 3, gl.FLOAT, false, 28, 0);
            gl.vertexAttribPointer(glowLoc.col, 4, gl.FLOAT, false, 28, 12);
            gl.drawArrays(gl.TRIANGLES, 0, foliageShVertCount);
          }
          if (uploadedShadowVerts > 0) {
            gl.bindBuffer(gl.ARRAY_BUFFER, shadowBuf);
            if (needsDynamicRebuild && shPtr > 0) {
              if (lowGpu) gl.bufferData(gl.ARRAY_BUFFER, shadowArr.subarray(0, shPtr), gl.STREAM_DRAW);
              else gl.bufferSubData(gl.ARRAY_BUFFER, 0, shadowArr.subarray(0, shPtr));
            }
            gl.vertexAttribPointer(glowLoc.pos, 3, gl.FLOAT, false, 28, 0);
            gl.vertexAttribPointer(glowLoc.col, 4, gl.FLOAT, false, 28, 12);
            gl.drawArrays(gl.TRIANGLES, 0, uploadedShadowVerts);
          }
          gl.disableVertexAttribArray(glowLoc.pos);
          gl.disableVertexAttribArray(glowLoc.col);
        }

        // Pass 2: Boat Water Wakes + Night Streetlamp Pools + Headlights / Brake Taillights / Signals / Fountain Glow
        if (nightOn || uploadedGlowVerts > 0) {
          gl.useProgram(glowProg);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.depthMask(false);
          gl.uniformMatrix4fv(glowLoc.mvp, false, mvp);
          gl.enableVertexAttribArray(glowLoc.pos);
          gl.enableVertexAttribArray(glowLoc.col);

          if (nightOn && zoom >= 13.8 && lampBuf && lampVertCount) {
            gl.uniform1f(glowLoc.alpha, nightFactor * 0.72);
            gl.bindBuffer(gl.ARRAY_BUFFER, lampBuf);
            gl.vertexAttribPointer(glowLoc.pos, 3, gl.FLOAT, false, 28, 0);
            gl.vertexAttribPointer(glowLoc.col, 4, gl.FLOAT, false, 28, 12);
            gl.drawArrays(gl.TRIANGLES, 0, lampVertCount);
          }
          if (uploadedGlowVerts > 0) {
            gl.uniform1f(glowLoc.alpha, 1.0);
            gl.bindBuffer(gl.ARRAY_BUFFER, glowBuf);
            if (needsDynamicRebuild && gPtr > 0) {
              if (lowGpu) gl.bufferData(gl.ARRAY_BUFFER, glowArr.subarray(0, gPtr), gl.STREAM_DRAW);
              else gl.bufferSubData(gl.ARRAY_BUFFER, 0, glowArr.subarray(0, gPtr));
            }
            gl.vertexAttribPointer(glowLoc.pos, 3, gl.FLOAT, false, 28, 0);
            gl.vertexAttribPointer(glowLoc.col, 4, gl.FLOAT, false, 28, 12);
            gl.drawArrays(gl.TRIANGLES, 0, uploadedGlowVerts);
          }
          gl.disableVertexAttribArray(glowLoc.pos);
          gl.disableVertexAttribArray(glowLoc.col);
          gl.depthMask(true);
        }

        // Pass 3: Solid 3D Botanical Groves + Full Vehicle Fleet + Coastal Ships + Walking Humans + Fountain Jets
        if (showFoliage || uploadedSolidVerts > 0) {
          gl.useProgram(solidProg);
          gl.disable(gl.BLEND);
          gl.depthMask(true);
          gl.uniformMatrix4fv(solidLoc.mvp, false, mvp);
          gl.uniform1f(solidLoc.warmth, lightingWarmth);
          gl.uniform1f(solidLoc.night, nightFactor);
          gl.enableVertexAttribArray(solidLoc.pos);
          gl.enableVertexAttribArray(solidLoc.norm);
          gl.enableVertexAttribArray(solidLoc.col);

          if (showFoliage) {
            gl.bindBuffer(gl.ARRAY_BUFFER, foliageBuf);
            gl.vertexAttribPointer(solidLoc.pos, 3, gl.FLOAT, false, 36, 0);
            gl.vertexAttribPointer(solidLoc.norm, 3, gl.FLOAT, false, 36, 12);
            gl.vertexAttribPointer(solidLoc.col, 3, gl.FLOAT, false, 36, 24);
            gl.drawArrays(gl.TRIANGLES, 0, foliageVertCount);
          }

          if (uploadedSolidVerts > 0) {
            gl.bindBuffer(gl.ARRAY_BUFFER, solidBuf);
            if (needsDynamicRebuild && sPtr > 0) {
              if (lowGpu) gl.bufferData(gl.ARRAY_BUFFER, solidArr.subarray(0, sPtr), gl.STREAM_DRAW);
              else gl.bufferSubData(gl.ARRAY_BUFFER, 0, solidArr.subarray(0, sPtr));
            }
            gl.vertexAttribPointer(solidLoc.pos, 3, gl.FLOAT, false, 36, 0);
            gl.vertexAttribPointer(solidLoc.norm, 3, gl.FLOAT, false, 36, 12);
            gl.vertexAttribPointer(solidLoc.col, 3, gl.FLOAT, false, 36, 24);
            gl.drawArrays(gl.TRIANGLES, 0, uploadedSolidVerts);
          }

          gl.disableVertexAttribArray(solidLoc.pos);
          gl.disableVertexAttribArray(solidLoc.norm);
          gl.disableVertexAttribArray(solidLoc.col);
        }

        // Cleanly restore WebGL state so MapLibre symbol/POI layers render crisply above 3D geometry
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        if (!paused && !interacting) {
          if (frameIntervalMs > 0) {
            if (!repaintTimer) {
              repaintTimer = setTimeout(() => {
                repaintTimer = null;
                if (!paused && !interacting && mapRef) mapRef.triggerRepaint();
              }, frameIntervalMs);
            }
          } else {
            mapRef.triggerRepaint();
          }
        }
      }
    };
  }

  global.createLivingCityLayer = createLivingCityLayer;
})(window);
