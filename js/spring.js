/* Background: spring. A bright pixel-art meadow under an anime sky: towering
   cumulus, a blazing sun, a lake reflecting the mountains, a far shore with a
   cottage and a windmill, and a big cherry tree with a rope swing on a knoll.

   Life in it: wind waves through the grass with a big gust every so often
   (petals and dandelion seeds fly, the swing swings higher), cloud shadows
   sliding over the land, two bunnies playing on the knoll, swans and a duck
   family on the lake, fish jumping, birds, butterflies, and now and then a
   sun-shower with a rainbow.

   Time of day follows the visitor's clock: dawn, day, golden hour, dusk and a
   starry night with a moon and fireflies. Add ?hour=19 to the URL to preview a
   time, or ?rainbow to see a sun-shower and a gust straight away.
   Scrolling moves the layers at different speeds (parallax), and the cursor
   parts the grass and flowers. Also about: baby bunnies from a burrow, a deer
   that comes to drink, a cat napping on the swing, bees, a hot-air balloon.

   Everything is drawn in software into a small buffer (about 320 x 180) and
   scaled up with hard edges, so it reads as pixel art. Colours come from fixed
   ramps blended with ordered (Bayer) dithering; volumes (clouds, crowns,
   bushes) are built from little lit spheres. Runs only in spring mode. */
(() => {
  const root = document.documentElement;
  const wrap = document.getElementById('pixel');
  if (!wrap) return;
  const cv = wrap.querySelector('canvas');
  const ctx = cv.getContext('2d', { alpha: false });
  if (!ctx) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(location.search);
  const forced = parseFloat(params.get('hour'));       /* ?hour=19.5 previews a time of day */
  const demo = params.has('rainbow');                    /* ?rainbow shows a sun-shower and a gust right away */

  /* ---------------------------------------------------------------- helpers */
  const C = (h) => { const n = parseInt(h.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
  const ramp = (a) => a.map(C);
  const BY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const bay = (x, y) => (BY[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  /* pick from a ramp, dithering between neighbouring steps */
  const pick = (P, v, x, y) => {
    v = v < 0 ? 0 : v > 1 ? 1 : v;
    const f = v * (P.length - 1);
    let i = f | 0;
    if (f - i > bay(x, y)) i++;
    return P[i >= P.length ? P.length - 1 : i];
  };
  const hash = (x, y) => {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const sm = (t) => t * t * (3 - 2 * t);
  const noise = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = sm(x - ix), fy = sm(y - iy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const fbm = (x, y, o = 4) => {
    let v = 0, a = 0.5, n = 0;
    for (let i = 0; i < o; i++) { v += a * noise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; }
    return v / n;
  };
  /* ridged multifractal: 1 - |noise| folded, squared, summed over octaves */
  const ridge = (x, o) => {
    let v = 0, a = 0.5, n = 0;
    for (let i = 0; i < o; i++) { const k = 1 - Math.abs(noise(x, 7.3 + i * 3.1) * 2 - 1); v += a * k * k; n += a; x *= 2.1; a *= 0.5; }
    return v / n;
  };
  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rnd = Math.random;
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mixC = (a, b, k) => {
    k = cl(k, 0, 1);
    const r = (a & 255) + ((b & 255) - (a & 255)) * k;
    const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * k;
    const bl = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * k;
    return (0xff000000 | (bl << 16) | (g << 8) | r) >>> 0;
  };
  const lighten = (c, a) => {
    const r = Math.min(255, (c & 255) + a), g = Math.min(255, ((c >> 8) & 255) + a), b = Math.min(255, ((c >> 16) & 255) + a * 0.85);
    return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  };
  /* light from the upper left, slightly toward the viewer */
  const LX = -0.48, LY = -0.72, LZ = 0.5;

  /* ---------------------------------------------------------------- palette: bright, saturated, happy */
  const SKY = ramp(['#1352c4', '#1c62d4', '#2673e0', '#3586ea', '#4a9af2', '#63aff7', '#80c3fa', '#a0d5fb', '#c2e5fc', '#e0f2fc', '#f3fbfb']);
  const CLOUD = ramp(['#7193d4', '#8aa8e0', '#a6bfec', '#c3d5f5', '#dde8fb', '#f1f6fe', '#ffffff']);
  const WISP = C('#e8f4fe');
  const FAR = ramp(['#4f7ccc', '#6290d8', '#77a4e2', '#8eb8ea', '#a9cbf1', '#c3dcf6']);
  const SNOW = ramp(['#9fbbe6', '#c8dbf5', '#eaf3fd', '#ffffff']);
  const MID = ramp(['#2f7a6a', '#3a8c72', '#4b9f7a', '#62b285', '#80c594']);
  const LEAF = ramp(['#1b5636', '#226a3f', '#2d7f48', '#3c9551', '#52aa5c', '#70be68', '#94d276']);
  const BUSH = ramp(['#0e3a2c', '#14503a', '#1c6845', '#28814f', '#3a995a', '#55b166', '#7dc875', '#a6dc86']);
  const PINE = ramp(['#174a38', '#1f5c42', '#2a704b', '#3a8656', '#4f9c60']);
  const PINKT = ramp(['#a24f7c', '#c46b97', '#df8eb3', '#f1b4cd', '#fcd8e6']);
  const MEAD = ramp(['#2a6a2c', '#357f32', '#41953a', '#52aa41', '#6abd4a', '#88cf56', '#a9e065', '#ccef84']);
  const BARK = ramp(['#24181b', '#352425', '#4a332f', '#62443a', '#7c5846', '#987056', '#b28a6a']);
  const BLOSSOM = ramp(['#7c2c57', '#9a3c6c', '#b95282', '#d56d9b', '#ea8db5', '#f6abc9', '#fcc8dc', '#ffe3ee', '#fff6fa']);
  const DEEP = C('#2267c4'), GLINT = C('#ffffff'), ROPE = C('#ecdcb4'), ROPE2 = C('#a8946e');
  const SEAT = ramp(['#4a3128', '#6e4b3a', '#93684e']);
  const FLOWERS = ramp(['#ffffff', '#ffd94a', '#b08cf0', '#ff9cc0', '#ff7f7f']);
  const WING = ramp(['#ffffff', '#ffd94a']);
  const BIRD = C('#2d3f66');
  const SHADE = C('#163562');
  const RAINBOW = ramp(['#ff4f5e', '#ff9a3d', '#ffe15a', '#62d96f', '#4aa8ff', '#5d63ff', '#a974ff']);
  /* drawn before the colour grade but must stay bright at night, so the grade skips these exact values */
  const STAR1 = C('#fefefd'), STAR2 = C('#c8d5f8'), MOON = C('#fff6dc'), MOON2 = C('#e6d9b4');
  const FIRE = C('#eaff8c'), WIN = C('#ffcf66'), SMOKE = C('#eef2f7');
  const WALL = ramp(['#d9c7a4', '#f6ead0']), ROOF = ramp(['#a8352f', '#d7493f']), MILL = ramp(['#cdc3b5', '#f4efe6']);
  const TULIPS = [ramp(['#a3182e', '#d92e45', '#ff5a6e']), ramp(['#c48a00', '#ffc928', '#ffe680']), ramp(['#c2457a', '#ff86b2', '#ffc0d8'])];
  const DANDE = ramp(['#c9d3df', '#eef2f6', '#ffffff']);

  /* sprites: '.' is empty */
  const BUNP = { w: C('#f3eee8'), W: C('#ffffff'), g: C('#c8bdb3'), k: C('#2a1e22'), p: C('#f4a3b6') };
  const BUNP2 = { w: C('#c49a74'), W: C('#f4ece2'), g: C('#93704f'), k: C('#2a1e22'), p: C('#f2a0b0') };
  const BUN = ['.....w.w.', '.....p.p.', '....wwww.', '.wwwwwwkp', 'Wwwwwwww.', 'wwwwwwww.', '.gw..gw..'];
  const BUN_EAR = ['......ww.', '.....p.p.'];
  const BUN_HOP = 'g.......g';
  const SWP = { w: C('#ffffff'), g: C('#cfdbea'), o: C('#ff9a3c'), k: C('#1e1e24') };
  const SWAN = ['.....ko.', '.....w..', '....w...', 'gg..ww..', 'gwwwwwww', '.gwwwwg.'];
  const DKP = { G: C('#2f8a4a'), y: C('#f2c14a'), b: C('#9a7652'), B: C('#5e4834'), Y: C('#ffe066') };
  const DUCK = ['...Gy', '.bbG.', 'Bbbb.'];
  const CHICK = ['.Yy', 'YY.'];
  const BABY = ['..w.w', '..www', 'wwwwk', '.g.g.'];
  const DEERP = { b: C('#a8724a'), d: C('#7a4e32'), W: C('#f5efe6'), k: C('#2a1e1a') };
  const DEER = ['.....d.d', '.....bbk', '....bb..', 'Wbbbbb..', '.bbbbb..'];
  const DEER_LEGS = ['.d..d...', 'd....d..'];
  const DEER_DRINK = ['........', '........', '........', 'Wbbbbbb.', '.bbbbbbb', '.d..d..k'];
  const CATP = { o: C('#f2a453'), a: C('#c46f34'), T: C('#c46f34'), k: C('#2a1e1a') };
  const CAT_NAP = ['...a.a', 'oooooo', 'Toooo.'];
  const CAT_SIT = ['...a.a', 'T..oko', 'Toooo.', '.o..o.'];
  const CAT_FLICK = ['T..a.a', '...oko', 'Toooo.', '.o..o.'];
  const BEE1 = C('#ffd23f'), BEE2 = C('#2a2320'), BEEW = C('#f4fbff');
  const BALLOONS = [
    [ramp(['#9e1f2e', '#d93a48', '#ff7a7a']), ramp(['#c9b9a0', '#f2e6cf', '#ffffff'])],
    [ramp(['#1f5fa8', '#3a8de0', '#8ccaff']), ramp(['#c08a10', '#f2c230', '#ffe58a'])],
    [ramp(['#6b2fa0', '#9b4fd6', '#cf96ff']), ramp(['#c0507a', '#f07aa8', '#ffbcd6'])],
  ];

  /* ---------------------------------------------------------------- time of day: a colour grade per phase */
  const ID = [1, 1, 1, 0, 0, 0];
  const LOOK = {
    day: { top: ID, hor: ID, gnd: ID, night: 0 },
    dawn: { top: [0.62, 0.62, 0.9, 18, 8, 30], hor: [1, 0.78, 0.78, 70, 40, 35], gnd: [0.86, 0.8, 0.84, 14, 6, 10], night: 0.1 },
    golden: { top: [0.72, 0.55, 0.85, 30, 0, 25], hor: [1.05, 0.72, 0.5, 80, 30, 0], gnd: [1, 0.8, 0.62, 22, 6, 0], night: 0 },
    dusk: { top: [0.3, 0.26, 0.52, 12, 6, 30], hor: [0.78, 0.45, 0.55, 55, 18, 30], gnd: [0.42, 0.37, 0.55, 6, 2, 16], night: 0.6 },
    night: { top: [0.1, 0.13, 0.28, 0, 4, 14], hor: [0.2, 0.25, 0.42, 4, 8, 22], gnd: [0.17, 0.22, 0.38, 0, 3, 12], night: 1 },
  };
  const KEYS = [[0, 'night'], [4.8, 'night'], [6, 'dawn'], [7.6, 'day'], [16.3, 'day'], [18.2, 'golden'], [19.5, 'dusk'], [20.6, 'night'], [24, 'night']];
  function look(h) {
    let i = 0;
    while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
    const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1];
    const k = sm(cl((h - h0) / (h1 - h0 || 1), 0, 1)), A = LOOK[a], B = LOOK[b];
    const L = (p, q) => p.map((v, j) => v + (q[j] - v) * k);
    const o = { top: L(A.top, B.top), hor: L(A.hor, B.hor), gnd: L(A.gnd, B.gnd), night: A.night + (B.night - A.night) * k };
    o.id = [...o.top, ...o.hor, ...o.gnd].every((v, j) => Math.abs(v - ID[j % 6]) < 0.004);
    return o;
  }
  const hourNow = () => {
    if (!isNaN(forced)) return ((forced % 24) + 24) % 24;
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  };

  /* ---------------------------------------------------------------- state */
  let built = false, W = 0, H = 0, H2 = 0, px = 4, s = 1, ts = 1, q = 1, wide = true, img, buf, zc, bmask;
  let base, mtn, land, gY, cloudA, cloudB, CW, angB, distB, bloom, bloomBox, shTile, rbIdx, rbBand;
  let hz, span, sunX, sunY, sunR, sunVis = 1, treeX, treeY, pivot, ropeL, canopy, clumps, puffs, zMin, zRange, blades, petals, motes;
  let stars, moon, flies, cottage, mill, smoke, swim, bunnies, deco, lakeMin, lakeMax;
  let LK = look(12), lastHour = -1, lastLookAt = -99;
  let oM = 0, oL = 0, scrollP = 0;
  let babies, burrow, babyNext = 26, babyOut = 0, deer = null, deerNext = 40, cat, bees, tulipIdx, balloon = null, balloonNext = 32;
  const mouse = { x: -999, y: -999, tx: -999, ty: -999, on: false, a: 0 };
  let bird = null, nextBird = 5, fish = null, fishNext = 6, gStart = -100, gNext = demo ? 21 : 34, burst = true, rb = null, rbNext = demo ? 20.5 : 50;

  const put = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && x < W && y >= 0 && y < H) buf[y * W + x] = c; };
  const ground = (x) => gY[cl(x | 0, 0, W - 1)];
  /* the wind: a slow wave rolling across the field from right to left, plus big gusts now and then */
  const genv = (u) => (u < 0 || u > 6 ? 0 : Math.pow(Math.sin((Math.PI * u) / 6), 2));
  const boost = (x, t) => genv(t - gStart - (W - x) / (55 * s));
  const gust = (x, t) => 0.25 + 1.1 * sm(cl(noise(x / (90 * s) + t * 0.28, 0.5) * 1.3 - 0.15, 0, 1)) + 1.25 * boost(x, t);
  /* where on screen the lake surface at layer row y sits, given the parallax */
  const lakeOff = (y) => oM + (oL - oM) * cl((y - hz) / span, 0, 1);

  function line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (let i = 0; i < 600; i++) {
      put(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  /* draw a sprite anchored at its bottom centre; optionally mirrored, or reflected in water */
  function sprite(rows, pal, x, y, flip, refl) {
    const h = rows.length, w = rows[0].length;
    const X0 = Math.round(x - (w * q) / 2), Y0 = Math.round(y) - h * q;
    for (let r = 0; r < h; r++)
      for (let c = 0; c < w; c++) {
        const ch = rows[r][flip ? w - 1 - c : c];
        if (ch === '.') continue;
        let col = pal[ch];
        let yy = Y0 + r * q;
        if (refl) { yy = Math.round(y) + (h - 1 - r) * q; col = mixC(col, DEEP, 0.5); }
        for (let a = 0; a < q; a++) for (let b = 0; b < q; b++) put(X0 + c * q + b, yy + a, col);
      }
  }

  /* ---------------------------------------------------------------- the sun moves with the clock */
  function setSun(h) {
    const el = Math.sin((Math.PI * (h - 6.2)) / 13.2);
    sunVis = h > 5.6 && h < 20 ? cl(el * 5 + 0.25, 0, 1) : 0;
    sunX = Math.round(W * ((wide ? 0.12 : 0.18) + 0.12 * cl((h - 6) / 13, 0, 1)));
    /* it climbs quickly and lingers low, so golden hour keeps the sun above the peaks */
    sunY = Math.round(hz - (hz - H * 0.14) * Math.pow(Math.max(0, el), 0.35) - Math.min(0, el) * H * 0.2);
    bloom = new Uint8Array(W * H);
    const br = Math.ceil(sunR * 7);
    bloomBox = [Math.max(0, sunX - br), Math.max(0, sunY - br), Math.min(W, sunX + br), Math.min(H, sunY + br)];
    for (let y = bloomBox[1]; y < bloomBox[3]; y++)
      for (let x = bloomBox[0]; x < bloomBox[2]; x++) {
        const d = Math.hypot(x - sunX, y - sunY) / sunR;
        const g = 120 * Math.exp(-(d - 1) * 0.75) + 40 * Math.exp(-d * 0.25);
        const a = d < 1 ? 255 : g * 0.6;
        bloom[y * W + x] = cl(Math.round((a + (bay(x, y) - 0.5) * 18) / 9) * 9, 0, 255);
      }
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const a = Math.atan2(y - sunY, x - sunX);
        angB[y * W + x] = Math.round(((a + Math.PI) / (Math.PI * 2)) * 1023);
        distB[y * W + x] = Math.hypot(x - sunX, y - sunY) / H;
      }
  }

  /* ---------------------------------------------------------------- build the static layers */
  function build() {
    const vw = wrap.clientWidth || innerWidth, vh = wrap.clientHeight || innerHeight;
    px = cl(Math.round(Math.min(vw, vh * 1.78) / 320), 3, 7);
    W = Math.ceil(vw / px); H = Math.ceil(vh / px);
    H2 = H + Math.ceil(H * 0.2) + 2;                 /* the land runs below the screen, for parallax */
    cv.width = W; cv.height = H;
    cv.style.width = W * px + 'px'; cv.style.height = H * px + 'px';
    img = ctx.createImageData(W, H); buf = new Uint32Array(img.data.buffer);
    zc = new Float32Array(W * H);
    bmask = new Int16Array(W * H);
    const R = rng(11);
    wide = W / H > 1.1;
    s = Math.min(H, W * 1.15) / 180;
    ts = s * (wide ? 1.3 : 1.15);
    q = s > 1.6 ? 2 : 1;
    hz = Math.round(H * 0.6);
    sunR = Math.max(4, 7.5 * s);
    treeX = Math.round(W * (wide ? 0.78 : 0.7));
    angB = new Uint16Array(W * H); distB = new Float32Array(W * H);

    /* sky: deep blue overhead to pale cyan at the horizon, with high wisps */
    base = new Uint32Array(W * H);
    for (let y = 0; y < H; y++) {
      const v0 = Math.pow(cl(y / hz, 0, 1), 0.85);
      for (let x = 0; x < W; x++) {
        const d = Math.hypot(x - W * 0.2, y - H * 0.17) / H;
        const v = v0 + Math.max(0, 0.35 - d) * 0.9;
        const wx = x + y * 1.6;
        const w = fbm(wx / (70 * s), y / (5 * s) + 3, 4) * fbm(wx / (25 * s) + 7, y / (14 * s), 2);
        const wk = cl((w - 0.3) * 6, 0, 1) * cl(1.3 - y / (hz * 0.55), 0, 1);
        let c = pick(SKY, v + wk * 0.25, x, y);
        if (wk > 0.05) c = mixC(c, WISP, wk * 0.55);
        base[y * W + x] = c;
      }
    }

    /* the rainbow's bands, centred low over the lake */
    const rcx = W * 0.44, rcy = hz + H * 0.12, r0 = H * 0.46, bw = 1.4 * s;
    const ri = [], rbB = [];
    for (let y = 0; y < hz; y++)
      for (let x = 0; x < W; x++) {
        const u = (r0 - Math.hypot(x - rcx, y - rcy)) / bw;
        if (u >= 0 && u < 7) { ri.push(y * W + x); rbB.push(u | 0); }
      }
    rbIdx = Int32Array.from(ri); rbBand = Uint8Array.from(rbB);

    /* mountains: a hazy far range with snow, a green ridge, then the shoreline trees */
    mtn = new Uint32Array(W * H);
    const mset = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < W && y >= 0 && y < hz) mtn[y * W + x] = c; };
    const far = new Float32Array(W + 2), mid = new Float32Array(W + 2);
    for (let x = -1; x <= W; x++) {
      const xw = x / H;
      /* ridged noise gives sharp crests; two hero peaks rise above the range */
      let h = 0.7 * ridge(xw * 1.5 + 3, 4) + 0.3 * fbm(xw * 0.8 + 8, 7, 2);
      h = cl((h - 0.3) / 0.5, 0, 1) * 0.75;
      const u = x / W;
      for (const [pc, ph, pw] of [[wide ? 0.2 : 0.25, 1, 0.15], [wide ? 0.56 : 0.65, 0.82, 0.12]])
        h = Math.max(h, ph * Math.pow(Math.max(0, 1 - Math.abs(u - pc) / pw), 1.6) + (fbm(xw * 6, 3, 3) - 0.5) * 0.08);
      far[x + 1] = hz - H * (0.04 + 0.25 * h);
      mid[x + 1] = hz - H * (0.015 + 0.06 * fbm(xw * 3.1 + 11, 2, 4));
    }
    for (let x = 0; x < W; x++) {
      const ft = far[x + 1];
      for (let y = Math.max(0, Math.floor(ft)); y < hz; y++) {
        const depth = (y - ft) / (hz - ft + 1);
        const sx = cl(Math.round(x + (y - ft) * 0.7 * (noise(x * 0.05, 9) - 0.3)), 0, W - 1);
        const slope = cl((far[sx + 2] - far[sx]) / s, -1.5, 1.5);
        const light = 0.5 - slope * 0.45 * (1 - depth) + (fbm(x * 0.09, y * 0.2, 3) - 0.5) * 0.45;
        const alt = (hz - y) / H;
        let c;
        if (alt > 0.17 + 0.035 * noise(x * 0.25, y * 0.25) && depth < 0.5) c = pick(SNOW, 0.25 + light * 1.0, x, y);
        else c = pick(FAR, light * 0.5 + depth * 0.55 + 0.05, x, y);
        mtn[y * W + x] = c;
      }
      const mt = mid[x + 1], ms = mid[x + 2] - mid[x];
      for (let y = Math.max(0, Math.floor(mt)); y < hz; y++) {
        const depth = (y - mt) / (hz - mt + 1);
        mtn[y * W + x] = pick(MID, 0.6 - ms * 0.6 / s + depth * 0.25 + (fbm(x * 0.2, y * 0.3, 2) - 0.5) * 0.5, x, y);
      }
    }
    const tz = new Float32Array(W * H).fill(-1e9);
    const sphere = (cx, cy, r, z0, P, haze, bias) => {
      const ri = Math.ceil(r);
      for (let oy = -ri; oy <= ri; oy++)
        for (let ox = -ri; ox <= ri; ox++) {
          const X = Math.round(cx) + ox, Y = Math.round(cy) + oy;
          if (X < 0 || X >= W || Y < 0 || Y >= hz) continue;
          const d2 = ox * ox + oy * oy, rr = r * (0.9 + 0.2 * hash(X * 3, Y * 5));
          if (d2 > rr * rr) continue;
          const nz = Math.sqrt(Math.max(0, 1 - d2 / (r * r))), z = z0 + nz * r;
          if (z <= tz[Y * W + X]) continue;
          tz[Y * W + X] = z;
          const l = (ox / r) * LX + (oy / r) * LY + nz * LZ;
          let c = pick(P, 0.45 + l * 0.5 + bias + (hash(X, Y) - 0.5) * 0.2, X, Y);
          if (haze) c = mixC(c, FAR[4], haze);
          mtn[Y * W + X] = c;
        }
    };
    const pine = (cx, by, h, z0, haze) => {
      const top = by - h;
      for (let Y = Math.max(0, Math.floor(top)); Y < Math.min(hz, by); Y++) {
        const f = (Y - top) / h, tier = ((Y - top) / (2.2 * s)) % 1;
        const hw = Math.max(0.5, h * 0.4 * f * (0.7 + 0.4 * tier));
        for (let X = Math.round(cx - hw); X <= Math.round(cx + hw); X++) {
          if (X < 0 || X >= W) continue;
          const u = (X - cx) / hw, z = z0 + (1 - Math.abs(u)) * hw;
          if (z <= tz[Y * W + X]) continue;
          tz[Y * W + X] = z;
          let c = pick(PINE, 0.55 - u * 0.4 - tier * 0.25 + (1 - f) * 0.2 + (hash(X, Y) - 0.5) * 0.2, X, Y);
          if (haze) c = mixC(c, FAR[4], haze);
          mtn[Y * W + X] = c;
        }
      }
    };
    for (let row = 0; row < 2; row++) {
      const haze = row ? 0 : 0.38, sc = row ? 1 : 0.75;
      for (let x = -6 * s; x < W + 6 * s; x += (2.2 + R() * 3.2) * s * sc) {
        const h = (5 + R() * 7) * s * sc, byy = hz - (row ? 0 : 1.5 * s), z0 = R() * 2;
        const kind = R();
        if (kind < 0.16) pine(x, byy, h * 1.1, z0, haze);
        else {
          const P = kind > 0.9 ? PINKT : LEAF, r = h * 0.42, cy = byy - h * 0.55;
          sphere(x, cy, r, z0, P, haze, 0);
          sphere(x - r * 0.6, cy + r * 0.45, r * 0.7, z0 - 1, P, haze, -0.05);
          sphere(x + r * 0.6, cy + r * 0.4, r * 0.72, z0 - 1, P, haze, -0.1);
        }
      }
    }

    /* a cottage with a red roof and a chimney, and a windmill, on the far shore */
    {
      const b0 = hz - 1, cx0 = Math.round(W * (wide ? 0.1 : 0.08)), cw = Math.max(5, Math.round(9 * s)), wh = Math.max(3, Math.round(5 * s));
      for (let y = b0 - wh; y < b0; y++) for (let x = cx0; x < cx0 + cw; x++) mset(x, y, WALL[x < cx0 + cw * 0.55 ? 1 : 0]);
      const rh = Math.ceil(cw / 2);
      for (let r = 0; r <= rh; r++) for (let x = cx0 - 1 + r; x <= cx0 + cw - r; x++) mset(x, b0 - wh - 1 - r, ROOF[x < cx0 + cw / 2 ? 1 : 0]);
      const chx = cx0 + Math.round(cw * 0.75), chTop = b0 - wh - 1 - Math.min(chx - (cx0 - 1), cx0 + cw - chx) - Math.round(2 * s);
      for (let y = chTop; y < b0 - wh - 1; y++) { mset(chx, y, C('#7a5446')); if (s > 1.4) mset(chx + 1, y, C('#5e4034')); }
      const dx = cx0 + Math.round(cw * 0.22), ws = Math.max(1, Math.round(s));
      for (let y = b0 - Math.max(2, Math.round(2.5 * s)); y < b0; y++) for (let k = 0; k < ws; k++) mset(dx + k, y, C('#6b4632'));
      const wx = cx0 + Math.round(cw * 0.6), wy = b0 - wh + Math.max(1, Math.round(s));
      for (let a = 0; a < ws; a++) for (let b = 0; b < ws; b++) mset(wx + b, wy + a, C('#4f78b0'));
      cottage = { win: [wx, wy, ws], smoke: [chx, chTop - 1] };

      const mx = Math.round(W * (wide ? 0.31 : 0.36)), mh = Math.round(13 * s);
      for (let y = b0 - mh; y < b0; y++) {
        const f = (b0 - y) / mh, half = 2.6 * s * (1 - f) + 1.2 * s * f;
        for (let x = Math.round(mx - half); x <= Math.round(mx + half); x++) mset(x, y, MILL[x < mx ? 1 : 0]);
      }
      for (let y = b0 - Math.round(2.5 * s); y < b0; y++) mset(mx, y, C('#6b4632'));
      const capW = Math.round(1.8 * s);
      for (let r = 0; r < Math.max(2, Math.round(2 * s)); r++) for (let x = mx - capW + r; x <= mx + capW - r; x++) mset(x, b0 - mh - 1 - r, C('#a33d36'));
      mill = { x: mx, y: b0 - mh - 1, L: 8 * s };
    }
    for (let x = 0; x < W; x++) for (let y = hz - Math.max(1, Math.round(s)); y < hz; y++) mtn[y * W + x] = LEAF[0];

    /* the meadow, rising to a knoll under the tree; it runs past the bottom of the screen */
    gY = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      const k = (x - treeX) / (W * (wide ? 0.17 : 0.3));
      gY[x] = H * 0.8 + H * 0.022 * Math.sin((x / W) * 5 + 1) + H * 0.04 * (fbm(x / H * 3, 5, 3) - 0.5) - H * 0.075 * Math.exp(-k * k);
    }
    span = H * 0.8 - hz;
    treeY = Math.round(gY[treeX]) + 2;
    land = new Uint32Array(W * H2);
    const shX = treeX + 14 * ts, shY = treeY + 2, shRx = 36 * ts, shRy = 5 * ts;
    for (let x = 0; x < W; x++) {
      const g = gY[x], top = Math.floor(g);
      for (let y = Math.max(0, top); y < H2; y++) {
        const dd = Math.min(1, (y - g) / (H - g + 1));
        let v = 0.78 - dd * 0.45 + (fbm(x * 0.07 / s, y * 0.16 / s, 3) - 0.5) * 0.5;
        if (y - g < 1.2) v = 1;
        const ex = (x - shX) / shRx, ey = (y - shY) / shRy;
        if (ex * ex + ey * ey < 1) v -= 0.3;
        let c = pick(MEAD, v, x, y);
        const hsh = hash(x * 7, y * 13);
        if (dd < 0.5 && hsh > 0.985) c = FLOWERS[(hash(x, y) * 5) | 0];
        const tx = (x - treeX) / (32 * ts);
        if (Math.abs(tx) < 1 && y - g < 8 * ts && hsh < 0.1 * (1 - Math.abs(tx))) c = BLOSSOM[6 + (hsh * 20 > 1 ? 1 : 0)];
        land[y * W + x] = c;
      }
    }

    /* the tree: a recursive trunk and branches, bark with vertical fissures */
    const segs = [], ends = [];
    const grow = (x, y, a, len, w, d) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      segs.push([x, y, x2, y2, w, w * 0.68]);
      if (d === 0) { ends.push([x2, y2]); return; }
      const n = d > 3 ? 2 : R() < 0.5 ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const na = a + (i - (n - 1) / 2) * (0.6 + R() * 0.35) + (R() - 0.5) * 0.35;
        grow(x2, y2, na * 0.86 - Math.PI / 2 * 0.14, len * (0.66 + R() * 0.16), w * 0.68, d - 1);
      }
      if (d <= 2) ends.push([x2, y2]);
    };
    grow(treeX, treeY, -Math.PI / 2 + 0.06, 24 * ts, 7.5 * ts, 5);
    const bx = treeX, by = treeY - 21 * ts, bl = 34 * ts;
    const bpt = (u) => [bx - bl * u, by - 7 * ts * u + 5 * ts * u * u];
    for (let i = 0; i < 8; i++) {
      const [x0, y0] = bpt(i / 8), [x1, y1] = bpt((i + 1) / 8);
      segs.push([x0, y0, x1, y1, 4 * ts * (1 - i / 8) + 1.2 * ts, 4 * ts * (1 - (i + 1) / 8) + 1.2 * ts]);
    }
    pivot = bpt(0.74); pivot[1] = Math.round(pivot[1]) + 1;
    ropeL = Math.max(8, Math.min(17 * ts, ground(pivot[0]) - pivot[1] - 6 * ts));
    segs.push([treeX - 7 * ts, treeY + 1, treeX, treeY - 7 * ts, 3 * ts, 4.5 * ts]);
    segs.push([treeX + 7 * ts, treeY + 1, treeX, treeY - 7 * ts, 3 * ts, 4.5 * ts]);
    segs.push([treeX - 3 * ts, treeY + 1, treeX, treeY - 5 * ts, 2.5 * ts, 4 * ts]);
    for (const [x0, y0, x1, y1, w0, w1] of segs) {
      const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.ceil(L * 2));
      for (let i = 0; i <= n; i++) {
        const u = i / n, cx = x0 + (x1 - x0) * u, cy = y0 + (y1 - y0) * u, r = Math.max(0.6, (w0 + (w1 - w0) * u) / 2);
        for (let oy = -Math.ceil(r); oy <= Math.ceil(r); oy++)
          for (let ox = -Math.ceil(r); ox <= Math.ceil(r); ox++) {
            if (ox * ox + oy * oy > r * r + 0.3) continue;
            const X = Math.round(cx + ox), Y = Math.round(cy + oy);
            if (X < 0 || X >= W || Y < 0 || Y >= H2) continue;
            const fis = noise(X * 0.9 / ts, Y * 0.12 / ts) - 0.5;
            let v = 0.6 - (ox / r) * 0.42 - (oy / r) * 0.1 + fis * 0.55 + (hash(X, Y * 3) - 0.5) * 0.15;
            if (r > 1.5 && ox / r < -0.55) v += 0.2;
            land[Y * W + X] = pick(BARK, v, X, Y);
          }
      }
    }

    /* the crown: blossom clumps at the branch tips, each made of small puffs */
    canopy = { x: treeX - 3 * ts, y: treeY - 57 * ts, rx: 42 * ts, ry: 27 * ts };
    clumps = [];
    for (const [ex, ey] of ends) clumps.push({ x: ex + (R() - 0.5) * 4 * ts, y: ey + (R() - 0.5) * 4 * ts, r: (6 + R() * 4) * ts });
    for (let i = 0; i < 30; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()) * 0.85;
      clumps.push({ x: canopy.x + Math.cos(a) * canopy.rx * d, y: canopy.y + Math.sin(a) * canopy.ry * d, r: (7 + R() * 5) * ts });
    }
    for (const c of clumps) {
      const ex = (c.x - canopy.x) / canopy.rx, ey = (c.y - canopy.y) / canopy.ry, e = Math.hypot(ex, ey);
      if (e > 0.92) { c.x = canopy.x + (ex / e) * 0.92 * canopy.rx; c.y = canopy.y + (ey / e) * 0.92 * canopy.ry; }
    }
    puffs = []; zMin = 1e9; let zMax = -1e9;
    clumps.forEach((c) => {
      c.ph = R() * 6.283;
      c.lift = cl((treeY - c.y) / (70 * ts), 0.2, 1.2);
      const gx = (c.x - canopy.x) / canopy.rx, gy = (c.y - canopy.y) / canopy.ry;
      c.gl = -gx * 0.14 - gy * 0.22;
      c.z = (1 - Math.min(1, Math.hypot(gx, gy))) * 14 * ts + R() * 6 * ts;
      const m = 6 + ((R() * 6) | 0);
      for (let j = 0; j < m; j++) {
        const a = R() * Math.PI * 2, d = Math.sqrt(R()) * c.r * 0.65;
        const ox = Math.cos(a) * d, oy = Math.sin(a) * d * 0.85 - c.r * 0.1;
        const r = c.r * (0.36 + R() * 0.24);
        const z = c.z + Math.sqrt(Math.max(0, c.r * c.r - d * d)) * 0.6;
        puffs.push({ c, ox, oy, r, z, id: puffs.length });
        zMin = Math.min(zMin, z); zMax = Math.max(zMax, z + r);
      }
    });
    zRange = Math.max(1, zMax - zMin);

    /* grass blades + flowers in the meadow, nearer ones taller */
    blades = [];
    let area = 0;
    for (let x = 0; x < W; x++) area += H2 - gY[x];
    const N = Math.round(area * 0.4);
    for (let i = 0; i < N; i++) {
      const x = R() * W, g = ground(x), k = Math.pow(R(), 0.75), y = g + 1 + (H2 + 2 - g) * k;
      const kk = Math.min(1, (y - g) / (H - g + 1));
      const h = 1 + kk * kk * 9 * s + R() * 2.5 * s * kk;
      const fl = R() < 0.055 ? 1 + ((R() * 5) | 0) : 0;
      blades.push({ x, y: Math.round(y), h: fl ? h + 1.5 * s : h, k: kk, v: 0.18 + R() * 0.38 - kk * 0.12, ph: R() * 6.283, fl });
    }
    blades.sort((a, b) => a.y - b.y);

    /* clouds: anime cumulus built from shaded spheres with flat bases, in two tiling layers */
    CW = Math.max(W * 2, 520);
    const cumulus = (count, b0, b1, w0, w1, tall, puffN) => {
      const L = new Uint32Array(CW * H), Z = new Float32Array(CW * H).fill(-1e9);
      for (let i = 0; i < count; i++) {
        const cx = ((i + 0.2 + R() * 0.6) / count) * CW, baseY = b0 + R() * (b1 - b0), w = (w0 + R() * (w1 - w0)) * s;
        const hgt = w * tall * (0.7 + R() * 0.5);
        const P = [];
        for (let k = 0; k < puffN; k++) {
          const u = R() * 2 - 1, hf = Math.pow(R(), 1.4) * (1 - Math.pow(Math.abs(u), 1.6));
          const r = (0.05 + 0.09 * (1 - hf)) * w * (0.7 + R() * 0.6);
          P.push([cx + u * w * 0.5, baseY - hf * hgt - r * 0.2, r, R() * w * 0.1]);
        }
        for (const [pxc, pyc, r, pz] of P)
          for (const sh of [-CW, 0, CW]) {
            const cxs = pxc + sh;
            if (cxs + r < 0 || cxs - r >= CW) continue;
            const ri = Math.ceil(r);
            for (let oy = -ri; oy <= ri; oy++) {
              const Y = Math.round(pyc) + oy;
              if (Y < 0 || Y >= H || Y > baseY) continue;
              for (let ox = -ri; ox <= ri; ox++) {
                const X = Math.round(cxs) + ox;
                if (X < 0 || X >= CW) continue;
                const d2 = ox * ox + oy * oy;
                if (d2 > r * r) continue;
                const nz = Math.sqrt(1 - d2 / (r * r)), z = pz + nz * r;
                const k = Y * CW + X;
                if (z <= Z[k]) continue;
                Z[k] = z;
                const l = (ox / r) * LX + (oy / r) * LY + nz * LZ;
                const lift = cl((baseY - Y) / (hgt + 1), 0, 1);
                let v = 0.3 + l * 0.55 + lift * 0.35;
                if (baseY - Y < 3 * s) v -= 0.25 * (1 - (baseY - Y) / (3 * s));
                L[k] = pick(CLOUD, v, X, Y);
              }
            }
          }
      }
      return L;
    };
    cloudA = cumulus(wide ? 4 : 3, hz - H * 0.07, hz - H * 0.03, 60, 105, 0.48, 110);
    cloudB = cumulus(wide ? 5 : 4, H * 0.2, H * 0.36, 22, 46, 0.38, 38);

    /* cloud shadows: a tiling field of soft blobs that slides over the land and lake */
    const SR = H2 - hz;
    shTile = new Uint8Array(CW * SR);
    for (let y = 0; y < SR; y++)
      for (let x = 0; x < CW; x++) {
        const f = (xx) => fbm(xx / (48 * s) + 4, y / (13 * s) + 3, 3);
        const v = f(x) * (CW - x) / CW + f(x - CW) * x / CW;
        shTile[y * CW + x] = Math.round(cl((v - 0.53) * 5, 0, 1) * 255);
      }

    /* night sky */
    stars = [];
    for (let i = 0; i < 150; i++) stars.push({ x: (R() * W) | 0, y: (Math.pow(R(), 1.3) * hz * 0.85) | 0, k: R() * 0.9, ph: R() * 6.283, big: R() < 0.08 });
    moon = { x: Math.round(W * (wide ? 0.6 : 0.5)), y: Math.round(H * 0.12), r: Math.max(3, 5 * s) };
    flies = [];
    for (let i = 0; i < 28; i++) flies.push({ x: R(), y: R(), ph: R() * 6.283, sp: 0.5 + R() });

    /* the lake's open water (left of the knoll), for the swimmers and fish */
    const swimY = hz + span * 0.5;
    lakeMin = 4 * s; lakeMax = lakeMin;
    while (lakeMax < W - 2 && gY[Math.round(lakeMax)] > swimY + 4 * s) lakeMax++;
    lakeMax = Math.max(lakeMin + 20 * s, lakeMax - 8 * s);
    swim = [
      { kind: 'swan', x: lakeMin + (lakeMax - lakeMin) * 0.3, y: hz + span * 0.42, dir: 1, v: 2.2 * s, lead: true },
      { kind: 'swan', x: lakeMin + (lakeMax - lakeMin) * 0.3 - 10 * s, y: hz + span * 0.42 + 1, dir: 1, v: 2.2 * s, follow: 0, gap: 10 * s },
      { kind: 'duck', x: lakeMin + (lakeMax - lakeMin) * 0.75, y: hz + span * 0.62, dir: -1, v: 3 * s, lead: true },
      { kind: 'chick', x: 0, y: hz + span * 0.62, dir: -1, v: 3 * s, follow: 2, gap: 6 * s },
      { kind: 'chick', x: 0, y: hz + span * 0.62, dir: -1, v: 3 * s, follow: 2, gap: 10 * s },
      { kind: 'chick', x: 0, y: hz + span * 0.62, dir: -1, v: 3 * s, follow: 2, gap: 14 * s },
    ];
    for (const b of swim) if (b.follow !== undefined) b.x = swim[b.follow].x - swim[b.follow].dir * b.gap;
    smoke = [];
    bunnies = [
      { x: treeX - 16 * ts, dir: 1, mode: 'sit', until: 3, lift: 0, tx: 0, h0: 0, pal: BUNP },
      { x: treeX - 27 * ts, dir: 1, mode: 'sit', until: 5, lift: 0, tx: 0, h0: 0, pal: BUNP2 },
    ];

    /* a burrow beside the tree, where the baby bunnies live; a cat asleep on the swing */
    burrow = { x: Math.round(treeX + 14 * ts), y: Math.round(ground(treeX + 14 * ts) + 3 * s) };
    babies = [0, 1].map((i) => ({ x: burrow.x, dir: i ? -1 : 1, mode: 'in', until: 0, lift: 0, tx: 0, h0: 0, pal: i ? BUNP2 : BUNP }));
    cat = { mode: 'nap', x: 0, t0: 0, until: 0, fx: 0, fy: 0, gx: 0, dir: -1 };

    /* meadow decorations planted at every depth of the field (and below the screen, so scrolling
       keeps revealing more): bushes with flat bases, and clumps of tulips and dandelions.
       Nearer (lower) ones are bigger. They live in the land layer, so they move with the ground. */
    deco = [];
    const depthAt = (x, y) => cl((y - ground(x)) / (H - ground(x) + 1), 0, 1.4);
    const free = (x, y) => Math.abs(x - treeX) > 10 * ts || y > treeY + 8 * s;
    const nb = wide ? 7 : 4;
    for (let i = 0; i < nb; i++) {
      const x = ((i + 0.15 + R() * 0.7) / nb) * W, g = ground(x), y = Math.round(g + 5 * s + Math.pow(R(), 0.7) * (H2 - g - 6 * s));
      if (!free(x, y)) continue;
      const k = depthAt(x, y), R0 = (5 + 12 * k) * s, P = [], n = Math.round(14 + k * 26);
      for (let j = 0; j < n; j++) {
        const a = Math.PI + R() * Math.PI, d = Math.sqrt(R()) * R0;
        P.push({ ox: Math.cos(a) * d * 1.25, oy: Math.sin(a) * d * 0.8, r: (0.24 + R() * 0.2) * R0, z: R0 - d + R() * R0 * 0.3, id: i * 97 + j, ph: R() * 6.283 });
      }
      P.sort((a, b) => a.z - b.z);
      deco.push({ type: 'bush', x, y, k, R0, puffs: P, fl: R() < 0.65 ? [0, 3, 1][(R() * 3) | 0] : -1 });
    }
    const nC = Math.round(W / (wide ? 11 : 8));
    for (let i = 0; i < nC; i++) {
      const cx = R() * W, g = ground(cx), cy = g + 3 * s + Math.pow(R(), 0.85) * (H2 - g - 3 * s);
      const kind = R() < 0.28 ? -1 : (R() * 3) | 0, n = 2 + ((R() * 5) | 0);
      for (let j = 0; j < n; j++) {
        const x = cx + (R() - 0.5) * 14 * s, y = Math.round(cy + (R() - 0.5) * 5 * s);
        if (!free(x, y) || y < ground(x) + 2) continue;
        const k = depthAt(x, y);
        deco.push({ type: 'flower', x, y, k, h: (3 + 15 * k) * s * (0.8 + R() * 0.4), ph: R() * 6.283, kind, qd: Math.max(1, Math.round(q * (0.5 + k * 0.85))) });
      }
    }
    deco.sort((a, b) => a.y - b.y);
    tulipIdx = [];
    deco.forEach((d, i) => { if (d.type === 'flower' && d.kind >= 0 && d.k > 0.3) tulipIdx.push(i); });
    bees = [0, 1, 2, 3].map(() => ({ tgt: -1, from: null, t0: -9, next: 0, cx: 0, cy: 0, ph: R() * 6.283 }));

    /* petals start already spread across the scene */
    petals = [];
    const PN = Math.round(34 + W * 0.13);
    for (let i = 0; i < PN; i++) { const p = {}; spawn(p, true); petals.push(p); }
    motes = [];
    for (let i = 0; i < 16; i++) motes.push({ x: R(), y: R(), ph: R() * 6.283 });
    lastHour = -1;
    built = true;
  }

  function spawn(p, anywhere) {
    p.z = 0.6 + rnd() * 0.8;
    p.ph = rnd() * 6.283;
    p.land = rnd() * 0.9;
    if (anywhere) { p.x = rnd() * W; p.y = H * 0.15 + rnd() * (hz - H * 0.15 + 20 * s); }
    else if (rnd() < 0.3) { p.x = W + 2; p.y = H * (0.2 + rnd() * 0.5); }
    else { const c = clumps[(rnd() * clumps.length) | 0]; p.x = c.x + (rnd() - 0.5) * c.r * 1.6; p.y = c.y - oL + (rnd() - 0.3) * c.r; }
  }

  /* ---------------------------------------------------------------- animate */
  function step(t, dt) {
    /* the clock: re-grade and move the sun about once a second */
    if (t - lastLookAt > 1) {
      lastLookAt = t;
      const h = hourNow();
      LK = look(h);
      if (Math.abs(h - lastHour) > 0.02) { lastHour = h; setSun(h); }
    }
    const night = LK.night;

    /* gusts: every 20-30 s, a front of wind sweeps the scene and shakes petals loose */
    if (t > gNext) { gStart = t; gNext = t + 18 + rnd() * 14; burst = false; }
    if (!burst && boost(treeX, t) > 0.45) {
      burst = true;
      for (let i = 0; i < 45; i++) { const p = { extra: true }; spawn(p, false); if (p.x > W) spawn(p, false); petals.push(p); }
      for (const d of deco) {
        if (d.type !== 'flower' || d.kind >= 0) continue;
        const y = d.y - d.h - oL;
        if (y < 0 || y >= H) continue;
        for (let i = 0; i < 3; i++) petals.push({ extra: true, seed: true, x: d.x + (rnd() - 0.5) * 3 * s, y: y + (rnd() - 0.5) * 3 * s, z: 0.7 + rnd() * 0.6, ph: rnd() * 6.283, land: 2 });
      }
    }
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      const g = gust(p.x, t);
      p.x += (-(4 + 15 * g) * s + Math.sin(t * 1.7 + p.ph) * 6 * s) * dt * p.z;
      p.y += (p.seed ? -1.5 + Math.sin(t * 1.3 + p.ph) * 3 : 4 + Math.sin(t * 2.3 + p.ph * 2) * 4) * s * dt * p.z;
      const gr = ground(p.x) - oL;
      if (p.x < -3 || p.y < -4 || p.y > gr + (H - gr) * p.land) {
        if (p.extra) petals.splice(i, 1);
        else spawn(p, false);
      }
    }

    if (!bird && t > nextBird && sunVis > 0.5) bird = { t0: t, y: H * (0.1 + rnd() * 0.22), n: 3 + ((rnd() * 3) | 0), v: (7 + rnd() * 4) * s };

    /* a sun-shower and rainbow, on a bright day */
    if (!rb && t > rbNext) {
      if (sunVis > 0.6 && night < 0.05) rb = { t0: t };
      else rbNext = t + 30;
    }
    if (rb && t - rb.t0 > 24) { rb = null; rbNext = t + 70 + rnd() * 80; }

    /* fish */
    if (!fish && t > fishNext) {
      const y = hz + span * (0.2 + rnd() * 0.45);
      let x = lakeMin + rnd() * (lakeMax - lakeMin);
      if (ground(x) > y + 4 * s) fish = { x, y, dir: rnd() < 0.5 ? -1 : 1, t0: t };
      fishNext = t + 6 + rnd() * 9;
    }
    if (fish && t - fish.t0 > 3.6) fish = null;

    /* swans and ducks: leaders cruise and turn at the shore, the rest follow */
    for (const b of swim) {
      if (b.lead) {
        b.x += b.dir * b.v * dt;
        if (b.x > lakeMax) b.dir = -1;
        if (b.x < lakeMin) b.dir = 1;
      } else {
        const L = swim[b.follow], tx = L.x - L.dir * b.gap, d = tx - b.x;
        if (Math.abs(d) > 0.3) { b.dir = d > 0 ? 1 : -1; b.x += b.dir * Math.min(Math.abs(d), b.v * 1.35 * dt); }
      }
    }

    /* smoke from the cottage chimney */
    if (rnd() < dt * 2.6) smoke.push({ x: cottage.smoke[0], y: cottage.smoke[1], a: 0, life: 4 + rnd() * 2 });
    for (let i = smoke.length - 1; i >= 0; i--) {
      const m = smoke[i];
      m.a += dt; m.y -= 2.6 * s * dt; m.x -= (0.8 + gust(m.x, t) * 1.5) * s * dt;
      if (m.a > m.life) smoke.splice(i, 1);
    }

    stepLife(t, dt);

    /* two bunnies: they sit, twitch and blink, hop about the knoll, and often go and play
       together: one sets off, the other follows, and when they sit close they face each other */
    const bx0 = Math.max(6 * s, treeX - 44 * ts), bx1 = Math.min(W - 6 * s, treeX + 40 * ts);
    for (let i = 0; i < bunnies.length; i++) {
      const bn = bunnies[i], other = bunnies[1 - i];
      if (bn.mode === 'sit') {
        if (other.mode === 'sit' && Math.abs(other.x - bn.x) < 16 * s) bn.dir = other.x > bn.x ? 1 : -1;
        if (t > bn.until && night < 0.6) {
          bn.mode = 'hop'; bn.h0 = t;
          if (rnd() < 0.6) bn.tx = (other.mode === 'hop' ? other.tx : other.x) + (rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 7) * s;
          else bn.tx = treeX + (rnd() * 76 - 40) * ts;
          bn.tx = cl(bn.tx, bx0, bx1);
          if (Math.abs(bn.tx - bn.x) < 4 * s) bn.tx = cl(bn.x + (bn.x < treeX ? 1 : -1) * 14 * ts, bx0, bx1);
          bn.dir = bn.tx > bn.x ? 1 : -1;
          if (other.mode === 'sit' && rnd() < 0.55) other.until = Math.min(other.until, t + 0.3 + rnd() * 0.7);   /* chase! */
        }
      } else {
        const hopDur = 0.42, hopLen = 4.5 * s;
        bn.x += bn.dir * (hopLen / hopDur) * dt;
        bn.lift = Math.abs(Math.sin((Math.PI * (t - bn.h0)) / hopDur));
        if (bn.dir > 0 ? bn.x >= bn.tx : bn.x <= bn.tx) { bn.mode = 'sit'; bn.lift = 0; bn.until = t + 2 + rnd() * 6; }
      }
    }
  }

  /* the swing seat's position in land coordinates */
  const swingAt = (t) => {
    const th = Math.sin(t * 1.25) * (0.1 + 0.08 * gust(treeX, t)) + Math.sin(t * 0.47) * 0.03;
    return { x: pivot[0] + Math.sin(th) * ropeL, y: pivot[1] + Math.cos(th) * ropeL };
  };

  function stepLife(t, dt) {
    const night = LK.night, hr = hourNow();

    /* baby bunnies: out all morning, and for a little while every couple of minutes */
    if (t > babyNext) { babyOut = t + 18 + rnd() * 10; babyNext = t + 80 + rnd() * 80; }
    const wantOut = night < 0.5 && ((hr > 5.4 && hr < 10.5) || t < babyOut);
    babies.forEach((b, i) => {
      if (b.mode === 'in') { if (wantOut && t > b.until) { b.mode = 'peek'; b.going = false; b.until = t + 1.4 + i * 0.9; b.x = burrow.x; } return; }
      if (b.mode === 'peek') {
        if (t > b.until) { if (b.going) { b.mode = 'in'; b.until = t + 1; } else { b.mode = 'sit'; b.until = t + 0.4; } }
        return;
      }
      if (b.mode === 'sit') {
        if (t < b.until) return;
        b.mode = 'hop'; b.h0 = t;
        const sib = babies[1 - i];
        if (!wantOut) { b.tx = burrow.x; b.homing = true; }
        else b.tx = cl((rnd() < 0.5 && sib.mode !== 'in' ? sib.x : burrow.x) + (rnd() - 0.5) * 30 * s, burrow.x - 22 * s, burrow.x + 20 * s);
        b.tx = cl(b.tx, 6 * s, W - 6 * s);
        b.dir = b.tx > b.x ? 1 : b.tx < b.x ? -1 : b.dir;
        return;
      }
      const hopDur = 0.3, hopLen = 2.6 * s;
      b.x += b.dir * (hopLen / hopDur) * dt;
      b.lift = Math.abs(Math.sin((Math.PI * (t - b.h0)) / hopDur));
      if (b.dir > 0 ? b.x >= b.tx : b.x <= b.tx) {
        b.x = b.tx; b.lift = 0;
        if (b.homing) { b.homing = false; b.mode = 'peek'; b.going = true; b.until = t + 0.6; }
        else { b.mode = 'sit'; b.until = t + 0.8 + rnd() * 2.5; }
      }
    });

    /* a deer comes along the far shore for a drink */
    if (!deer && t > deerNext && night < 0.75) deer = { x: W + 8 * s, dir: -1, mode: 'walk', tx: W * (0.44 + rnd() * 0.14), until: 0, rip: 0 };
    if (deer) {
      if (deer.mode === 'walk') {
        deer.x += deer.dir * 3 * s * dt;
        if (deer.dir < 0 && deer.x <= deer.tx) { deer.mode = 'drink'; deer.until = t + 7 + rnd() * 6; }
        if (deer.dir > 0 && deer.x > W + 10 * s) { deer = null; deerNext = t + 55 + rnd() * 60; }
      } else if (t > deer.until) { deer.mode = 'walk'; deer.dir = 1; }
    }

    /* the cat: naps on the swing; a strong gust sends it off, it sulks, then climbs back on */
    const sp = swingAt(t), seatX = sp.x + 1.8 * ts, cs = cat, gb = boost(treeX, t);
    if (cs.mode === 'nap') { if (gb > 0.55) { cs.mode = 'jump'; cs.t0 = t; cs.fx = seatX; cs.fy = sp.y; cs.gx = cl(seatX - 12 * s, 4 * s, W - 4 * s); cs.dir = -1; } }
    else if (cs.mode === 'jump') { if (t - cs.t0 > 0.6) { cs.mode = 'sit'; cs.x = cs.gx; cs.until = t + 6 + rnd() * 6; } }
    else if (cs.mode === 'sit') { if (t > cs.until && gb < 0.05) { cs.mode = 'walk'; cs.dir = seatX > cs.x ? 1 : -1; } }
    else if (cs.mode === 'walk') {
      cs.x += cs.dir * 3.5 * s * dt;
      if ((seatX - cs.x) * cs.dir <= 0) { cs.mode = 'leap'; cs.t0 = t; cs.fx = cs.x; cs.fy = ground(cs.x) + 1; }
    } else if (cs.mode === 'leap' && t - cs.t0 > 0.5) cs.mode = 'nap';

    /* bees pick a new tulip every few seconds (one that's on screen if possible) */
    for (const b of bees) {
      if (t < b.next || !tulipIdx.length) continue;
      let pickI = tulipIdx[(rnd() * tulipIdx.length) | 0];
      for (let k = 0; k < 8; k++) {
        const c = tulipIdx[(rnd() * tulipIdx.length) | 0], y = deco[c].y - oL;
        if (y > H * 0.6 && y < H) { pickI = c; break; }
      }
      b.from = b.tgt < 0 ? null : [b.cx, b.cy]; b.tgt = pickI; b.t0 = t; b.next = t + 3 + rnd() * 5;
    }

    /* a hot-air balloon drifts across every few minutes */
    if (!balloon && t > balloonNext && night < 0.5) balloon = { x: -14 * s, y: H * (0.1 + rnd() * 0.14), v: (2 + rnd()) * s, pal: BALLOONS[(rnd() * BALLOONS.length) | 0], ph: rnd() * 6 };
    if (balloon) { balloon.x += balloon.v * dt; if (balloon.x > W + 16 * s) { balloon = null; balloonNext = t + 80 + rnd() * 90; } }
  }

  /* how far the cursor pushes a blade or stem rooted at (x, base) of height h */
  const R_PART = () => 14 * s;
  function part(x, base, h) {
    if (mouse.a < 0.02) return 0;
    const R = R_PART(), dx = x - mouse.x;
    if (dx > R || dx < -R) return 0;
    const dy = base - mouse.y;
    if (dy < -3 * s || dy > 18 * s) return 0;
    const f = 1 - Math.abs(dx) / R;
    return (dx >= 0 ? 1 : -1) * Math.max(f * f * 1.3, f > 0.15 ? 0.25 : 0) * (1 - Math.max(0, dy) / (18 * s)) * mouse.a * Math.max(h, 3 * s) * 1.1;
  }

  /* one meadow decoration: a bush (flat base, contact shadow, puffs) or a tulip / dandelion */
  function drawDeco(d, t) {
    const by = d.y - oL;
    if (by < -2 || by - 60 * s > H) return;
    const g = Math.min(1.8, gust(d.x, t));
    if (d.type === 'bush') {
      const R0 = d.R0, sw = R0 * 1.35, sh = Math.max(1, R0 * 0.2);
      for (let oy = -Math.ceil(sh); oy <= Math.ceil(sh); oy++)
        for (let ox = -Math.ceil(sw); ox <= Math.ceil(sw); ox++) {
          if ((ox * ox) / (sw * sw) + (oy * oy) / (sh * sh) > 1) continue;
          const X = Math.round(d.x) + ox, Y = by + oy;
          if (X >= 0 && X < W && Y >= 0 && Y < H) buf[Y * W + X] = mixC(buf[Y * W + X], C('#16401f'), 0.45);
        }
      /* a dark silhouette first so the bush separates from the grass, then each puff lit */
      for (let pass = 0; pass < 2; pass++)
        for (const p of d.puffs) {
          const lift = cl(-p.oy / R0, 0, 1);
          const cx = Math.round(d.x + p.ox + Math.sin(t * 1.3 + p.ph) * 0.5 * g * lift * (1 + d.k)), cy = Math.round(by + p.oy), r = p.r + (pass ? 0 : 1), ri = Math.ceil(r);
          for (let oy = -ri; oy <= ri; oy++) {
            const Y = cy + oy;
            if (Y < 0 || Y >= H || Y > by) continue;
            for (let ox = -ri; ox <= ri; ox++) {
              const X = cx + ox;
              if (X < 0 || X >= W) continue;
              const e = hash(ox + p.id * 13, oy + p.id * 7), d2 = ox * ox + oy * oy, rr = r * (0.85 + 0.25 * e);
              if (d2 > rr * rr) continue;
              const k = Y * W + X;
              bmask[k] = d.y;
              if (!pass) { buf[k] = BUSH[0]; continue; }
              const nz = Math.sqrt(Math.max(0, 1 - d2 / (r * r))), l = (ox / r) * LX + (oy / r) * LY + nz * LZ;
              const v = 0.22 + l * 0.42 + (p.z / R0) * 0.32 + (e - 0.5) * 0.2 + lift * 0.14;
              buf[k] = d.fl >= 0 && e > 0.95 && l > 0.05 ? FLOWERS[d.fl] : pick(BUSH, v, X, Y);
            }
          }
        }
      return;
    }
    const sway = cl(Math.sin(t * 1.6 + d.ph) * 0.12 - (g - 0.25) * 0.16, -0.4, 0.4) * d.h + part(d.x, by, d.h) * 0.8, tipY = by - d.h, qd = d.qd;
    let hx = d.x, hy = tipY;
    for (let y = by; y >= tipY; y--) {
      const u = (y - tipY) / d.h, X = Math.round(d.x + sway * (1 - u) * (1 - u));
      hx = X; hy = y;
      if (y < 0 || y >= H) continue;
      put(X, y, MEAD[1]);
      if (qd > 1) put(X + 1, y, MEAD[0]);
      if (d.k > 0.3 && Math.abs(y - (by - d.h * 0.4)) < 0.5)
        for (let k = 1; k <= 2 * qd; k++) { put(X - k, y - Math.round(k * 0.6), MEAD[3]); put(X + k, y - Math.round(k * 0.5) + 1, MEAD[2]); }
    }
    if (d.k < 0.3) { const c = d.kind < 0 ? DANDE[2] : TULIPS[d.kind][1]; put(hx, hy - 1, c); put(hx, hy - 2, d.kind < 0 ? DANDE[1] : TULIPS[d.kind][2]); return; }
    if (d.kind < 0) {
      const rr = 1.4 * qd + 0.6, ri = Math.ceil(rr);
      for (let oy = -ri; oy <= ri; oy++)
        for (let ox = -ri; ox <= ri; ox++) {
          if (ox * ox + oy * oy > rr * rr || hash(ox + d.ph * 99, oy) < 0.15) continue;
          put(hx + ox, hy - ri + oy, DANDE[ox + oy > 1 ? 0 : ox + oy > -1 ? 1 : 2]);
        }
    } else {
      const P = TULIPS[d.kind];
      for (let r = 0; r < 4; r++)
        for (let c = -1; c <= 1; c++) {
          if (r === 0 && c === 0) continue;
          const col = P[c < 0 ? 2 : c > 0 ? 0 : 1];
          for (let a = 0; a < qd; a++) for (let b = 0; b < qd; b++) put(hx + c * qd + b, hy - (4 - r) * qd + a, col);
        }
    }
  }

  function render(t) {
    const night = LK.night, day = sunVis * (1 - night);
    oM = Math.round(H * 0.06 * scrollP); oL = Math.round(H * 0.16 * scrollP);
    const hzE = hz - oM;
    mouse.x += (mouse.tx - mouse.x) * 0.35; mouse.y += (mouse.ty - mouse.y) * 0.35;
    mouse.a += ((mouse.on ? 1 : 0) - mouse.a) * 0.15;
    buf.set(base);
    const windRaw = gust(treeX, t), wind = Math.min(windRaw, 1.9);

    /* stars and moon (they sit behind the clouds) */
    if (night > 0.05) {
      for (const st of stars) {
        if (st.k * 0.75 + 0.25 > night) continue;
        const tw = Math.sin(t * 2.2 + st.ph * 7);
        if (tw < -0.5) continue;
        const c = tw > 0.2 ? STAR1 : STAR2;
        put(st.x, st.y, c);
        if (st.big && tw > 0.5) { put(st.x - 1, st.y, STAR2); put(st.x + 1, st.y, STAR2); put(st.x, st.y - 1, STAR2); put(st.x, st.y + 1, STAR2); }
      }
      if (night > 0.35) {
        const { x: mx, y: my, r: mr } = moon, ri = Math.ceil(mr);
        for (let oy = -ri; oy <= ri; oy++)
          for (let ox = -ri; ox <= ri; ox++) {
            if (ox * ox + oy * oy > mr * mr) continue;
            const ex = ox - mr * 0.5, ey = oy + mr * 0.25;
            if (ex * ex + ey * ey < mr * mr * 0.8) continue;      /* crescent */
            put(mx + ox, my + oy, hash(ox + 40, oy + 40) > 0.82 ? MOON2 : MOON);
          }
      }
    }

    /* rainbow, fading in and out behind the clouds */
    if (rb) {
      const a = t - rb.t0, env = sm(cl(a / 5, 0, 1)) * sm(cl((24 - a) / 6, 0, 1)) * 0.42;
      for (let i = 0; i < rbIdx.length; i++) {
        const k = rbIdx[i], x = k % W, y = (k / W) | 0;
        const ends = cl((hz - y) / (H * 0.25), 0, 1);
        if (env * ends > bay(x, y) * 0.5) buf[k] = mixC(buf[k], RAINBOW[rbBand[i]], env * ends * 0.9 + 0.1);
      }
    }

    /* clouds, drifting left: the big towers slowly, the small ones faster */
    const lay = (L, speed) => {
      const off = Math.floor(t * speed * s) % CW;
      for (let y = 0; y < hz; y++) {
        const row = y * CW, out = y * W;
        for (let x = 0; x < W; x++) { const c = L[row + ((x + off) % CW)]; if (c) buf[out + x] = c; }
      }
    };
    lay(cloudA, 0.45);
    lay(cloudB, 1.4);

    /* the hot-air balloon: a striped, lit envelope with a basket on ropes */
    if (balloon) {
      const r = 5.5 * s, cx = balloon.x, cy = balloon.y + Math.sin(t * 0.8 + balloon.ph) * 1.5 * s, ri = Math.ceil(r * 1.25), [A, B] = balloon.pal;
      for (let oy = -ri; oy <= ri; oy++) {
        const fy = oy / r, w = r * (fy < 0 ? Math.sqrt(Math.max(0, 1 - fy * fy)) : Math.max(0, 1 - Math.pow(fy / 1.2, 1.7)));
        for (let ox = -Math.ceil(w); ox <= Math.ceil(w); ox++) {
          if (Math.abs(ox) > w) continue;
          const u = w > 0 ? ox / w : 0, X = Math.round(cx + ox), Y = Math.round(cy + oy);
          if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
          const stripe = Math.floor((Math.asin(cl(u, -1, 1)) / Math.PI + 0.5) * 6);
          buf[Y * W + X] = pick(stripe % 2 ? A : B, 0.55 - u * 0.4 - fy * 0.35, X, Y);
        }
      }
      const by = cy + r * 1.2 + 3 * s, rope = C('#6b4a32');
      line(cx - r * 0.3, cy + r * 1.1, cx - 1.2 * s, by - 1, rope);
      line(cx + r * 0.3, cy + r * 1.1, cx + 1.2 * s, by - 1, rope);
      for (let a = 0; a < Math.max(2, 2 * s); a++) for (let b = -Math.round(1.3 * s); b <= Math.round(1.3 * s); b++) put(cx + b, by + a, b < 0 ? C('#9a6a3e') : C('#6e4a2a'));
    }

    /* a small flock crossing far off */
    if (bird) {
      const lead = W + 6 - (t - bird.t0) * bird.v;
      for (let i = 0; i < bird.n; i++) {
        const bx = Math.round(lead + i * 5 * s), by = Math.round(bird.y + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2.2 * s + Math.sin(t * 0.8 + i) * 1.2);
        const up = ((t * 5 + i * 0.7) | 0) % 2 === 0;
        put(bx, by, BIRD);
        put(bx - 1, by + (up ? -1 : 0), BIRD); put(bx + 1, by + (up ? -1 : 0), BIRD);
        if (s > 1.3) { put(bx - 2, by + (up ? -2 : 1), BIRD); put(bx + 2, by + (up ? -2 : 1), BIRD); }
      }
      if (lead + bird.n * 5 * s < -6) { bird = null; nextBird = t + 12 + rnd() * 18; }
    }

    /* mountains, far shore, cottage, windmill (parallax: they rise a little as you scroll) */
    for (let y = 0; y < hzE; y++) {
      const src = (y + oM) * W, out = y * W;
      for (let x = 0; x < W; x++) { const c = mtn[src + x]; if (c) buf[out + x] = c; }
    }
    {
      const hx = mill.x, hy = mill.y - oM, a0 = t * 0.55;
      for (let k = 0; k < 4; k++) {
        const a = a0 + (k * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a);
        line(hx, hy, hx + ca * mill.L, hy + sa * mill.L, C('#7a5f4c'));
        line(hx + ca * mill.L * 0.3 - sa * 1.5 * s, hy + sa * mill.L * 0.3 + ca * 1.5 * s, hx + ca * mill.L - sa * 1.5 * s, hy + sa * mill.L + ca * 1.5 * s, C('#f2e9da'));
      }
      put(hx, hy, C('#3d2c24'));
      for (const m of smoke) {
        const k = m.a / m.life, X = Math.round(m.x), Y = Math.round(m.y - oM);
        if (Y < 0 || Y >= H || X < 0 || X >= W) continue;
        const i = Y * W + X;
        buf[i] = mixC(buf[i], SMOKE, 0.75 * (1 - k));
        if (k > 0.3 && s > 1.2) put(X + 1, Y, mixC(buf[i], SMOKE, 0.5 * (1 - k)));
      }
    }

    /* the deer, walking or drinking on the far shore (behind the big tree) */
    if (deer) {
      const Y = hz - oM, flip = deer.dir < 0;
      if (deer.mode === 'drink') sprite(DEER_DRINK, DEERP, deer.x, Y, flip, false);
      else sprite(DEER.concat([DEER_LEGS[((t * 6) | 0) % 2]]), DEERP, deer.x, Y, flip, false);
    }

    /* the lake: a rippled mirror of everything above the horizon */
    for (let y = hzE; y < H; y++) {
      const dy = y - hzE, k = cl(dy / span, 0, 1);
      const srcY = cl(hzE - 1 - Math.round(dy * 1.15), 0, hzE - 1) * W;
      const wob = Math.round(Math.sin(dy * 0.75 / s - t * 1.6) * (0.4 + dy * 0.05));
      const tint = 0.2 + 0.32 * k;
      const gw = (1.4 + dy * 0.14) * s, gp = 0.9 + k * 0.08;
      for (let x = 0; x < W; x++) {
        let c = mixC(buf[srcY + cl(x + wob, 0, W - 1)], DEEP, tint + (bay(x, y) - 0.5) * 0.12);
        if (noise(x * 0.06 / s + t * 0.15, y * 0.9 / s) > 0.72) c = lighten(c, 30);
        if (day > 0.3 && Math.abs(x - sunX) < gw && hash(x, y + ((t * 5) | 0) * 131) > gp) c = mixC(c, GLINT, (0.85 - k * 0.5) * day);
        buf[y * W + x] = c;
      }
    }

    if (deer && deer.mode === 'drink') {
      const mx = deer.x + (deer.dir < 0 ? -4 : 4) * q, age = (t * 0.7) % 1, rx = 1 + age * 5 * s, ry = Math.max(1, rx * 0.25);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2, X = Math.round(mx + Math.cos(a) * rx), Y = Math.round(hzE + 1 + ry + Math.sin(a) * ry);
        if (X >= 0 && X < W && Y >= hzE && Y < H) buf[Y * W + X] = lighten(buf[Y * W + X], Math.round(40 * (1 - age)));
      }
    }

    /* fish: a leap, a splash, rings spreading */
    if (fish) {
      const a = t - fish.t0, Y0 = fish.y - lakeOff(fish.y);
      const ring = (age, amt) => {
        const rx = 1.5 + age * 5 * s, ry = rx * 0.28, n = Math.ceil(rx * 7);
        for (let i = 0; i < n; i++) {
          const an = (i / n) * Math.PI * 2, X = Math.round(fish.x + fish.dir * 6 * s + Math.cos(an) * rx), Y = Math.round(Y0 + Math.sin(an) * ry);
          if (X >= 0 && X < W && Y >= hzE && Y < H) buf[Y * W + X] = lighten(buf[Y * W + X], amt);
        }
      };
      if (a < 0.9) {
        const u = a / 0.9, X = fish.x + fish.dir * u * 6 * s, Y = Y0 - Math.sin(Math.PI * u) * 7 * s;
        const c1 = C('#ffb070'), c2 = C('#e8f0ff');
        put(X, Y, c1); put(X - fish.dir, Y + (u < 0.5 ? 1 : -1), c2);
        if (q > 1) put(X + fish.dir, Y, c1);
        if (u < 0.2) ring(0.1, 40);
      } else {
        const age = a - 0.9;
        if (age < 0.35) for (let i = 0; i < 4; i++) put(fish.x + fish.dir * 6 * s + (i - 1.5) * 1.5, Y0 - 1 - Math.sin(age * 9 + i) * 2 * s, GLINT);
        ring(age, Math.round(45 * (1 - age / 2.7)));
        if (age > 0.6) ring(age - 0.6, Math.round(30 * (1 - age / 2.7)));
      }
    }

    /* swans and ducks, with reflections and a V of ripples behind */
    for (const b of swim) {
      const Y = Math.round(b.y - lakeOff(b.y) + Math.sin(t * 1.5 + b.x * 0.1) * 0.5);
      const rows = b.kind === 'swan' ? SWAN : b.kind === 'duck' ? DUCK : CHICK, pal = b.kind === 'swan' ? SWP : DKP;
      const moving = b.lead || Math.abs(swim[b.follow].x - swim[b.follow].dir * b.gap - b.x) > 0.5;
      if (moving) {
        const n = Math.round((b.kind === 'chick' ? 4 : 9) * s);
        for (let i = 2; i < n; i++) {
          const X = Math.round(b.x - b.dir * (i + rows[0].length * q * 0.4)), amt = Math.round(28 * (1 - i / n));
          for (const sg of [-1, 1]) {
            const YY = Y + Math.round(sg * i * 0.22);
            if (X >= 0 && X < W && YY >= hzE && YY < H) buf[YY * W + X] = lighten(buf[YY * W + X], amt);
          }
        }
      }
      const flip = b.dir < 0;
      sprite(rows, pal, b.x, Y, flip, true);
      sprite(rows, pal, b.x, Y + 1, flip, false);
    }

    /* land, trunk and branches (parallax: these rise faster) */
    for (let y = 0; y < H; y++) {
      const ly = y + oL;
      if (ly >= H2) break;
      const src = ly * W, out = y * W;
      for (let x = 0; x < W; x++) { const c = land[src + x]; if (c) buf[out + x] = c; }
    }

    /* the blossom crown: every puff is a little sphere, depth-tested, lit from the sun */
    zc.fill(-1e9);
    for (const p of puffs) {
      const c = p.c;
      const sw = Math.sin(t * 0.75 + c.ph) * (0.5 + wind * 0.9) * c.lift * 1.4 - wind * c.lift * 0.6;
      const cx = Math.round(c.x + p.ox + sw), cy = Math.round(c.y + p.oy + Math.sin(t * 0.9 + c.ph) * 0.4) - oL;
      const r = p.r, ri = Math.ceil(r), id = p.id;
      for (let oy = -ri; oy <= ri; oy++) {
        const Y = cy + oy;
        if (Y < 0 || Y >= H) continue;
        for (let ox = -ri; ox <= ri; ox++) {
          const X = cx + ox;
          if (X < 0 || X >= W) continue;
          const e = hash(ox + id * 31, oy + id * 17);
          const d2 = ox * ox + oy * oy, rr = r * (0.82 + 0.3 * e);
          if (d2 > rr * rr) continue;
          const qq = Math.min(1, d2 / (r * r)), nz = Math.sqrt(1 - qq), z = p.z + nz * r;
          const k = Y * W + X;
          if (z <= zc[k]) continue;
          zc[k] = z;
          const l = (ox / r) * LX + (oy / r) * LY + nz * LZ;
          const v = 0.26 + l * 0.34 + c.gl + ((z - zMin) / zRange) * 0.42 + (e - 0.5) * 0.22;
          buf[k] = e > 0.993 ? LEAF[5] : pick(BLOSSOM, v, X, Y);
        }
      }
    }

    /* the swing, pushed by the breeze (higher in a gust) */
    const th = Math.sin(t * 1.25) * (0.1 + 0.08 * windRaw) + Math.sin(t * 0.47) * 0.03;
    const pX = pivot[0], pY = pivot[1] - oL;
    const swx = pX + Math.sin(th) * ropeL, swy = pY + Math.cos(th) * ropeL;
    const gs = Math.round(ground(swx)) + 1 - oL;
    for (let i = -Math.round(4 * ts); i <= Math.round(4 * ts); i++) {
      const X = Math.round(swx + i);
      if (gs >= 0 && gs < H && X >= 0 && X < W) buf[gs * W + X] = mixC(buf[gs * W + X], C('#1f4a22'), 0.4);
    }
    line(pX + 2 * ts, pY - 1, swx + 2 * ts, swy - 1, ROPE2);
    line(pX, pY, swx, swy, ROPE);
    const nx = Math.cos(th), ny = -Math.sin(th), hw = 3.5 * ts;
    line(swx - nx * hw * 0.5, swy - ny * hw * 0.5, swx + nx * hw * 1.1 + 2 * ts, swy + ny * hw * 1.1 - 1, SEAT[2]);
    line(swx - nx * hw * 0.5, swy - ny * hw * 0.5 + 1, swx + nx * hw * 1.1 + 2 * ts, swy + ny * hw * 1.1, SEAT[0]);

    /* the cat */
    {
      const cs = cat, seatX = swx + 1.8 * ts;
      let X, Y, rows = Math.sin(t * 2.7) > 0.7 ? CAT_FLICK : CAT_SIT;
      if (cs.mode === 'nap') { X = seatX; Y = swy; rows = CAT_NAP; }
      else if (cs.mode === 'jump' || cs.mode === 'leap') {
        const u = cl((t - cs.t0) / (cs.mode === 'jump' ? 0.6 : 0.5), 0, 1);
        const ex = cs.mode === 'jump' ? cs.gx : seatX, ey = cs.mode === 'jump' ? ground(cs.gx) + 1 - oL : swy;
        X = cs.fx + (ex - cs.fx) * u; Y = cs.fy - oL + (ey - (cs.fy - oL)) * u - Math.sin(Math.PI * u) * 6 * s;
      } else { X = cs.x; Y = ground(cs.x) + 1 - oL; }
      sprite(rows, CATP, X, Y, cs.dir < 0, false);
      if (cs.mode === 'nap') {
        const ph = (t % 2.4) / 2.4, zx = Math.round(X + 3 * q + ph * 3 * s), zy = Math.round(Y - 5 * q - ph * 6 * s);
        if (ph < 0.85) for (const [a, b] of [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]])
          if (zx + a >= 0 && zx + a < W && zy + b >= 0 && zy + b < H) buf[(zy + b) * W + zx + a] = mixC(buf[(zy + b) * W + zx + a], GLINT, 0.85 * (1 - ph));
      }
    }

    /* grass, flowers, bushes, bent by the wind, drawn back to front so nearer things overlap */
    let di = 0;
    bmask.fill(-32000);
    const near = Math.round(3 * s);
    for (const b of blades) {
      while (di < deco.length && deco[di].y <= b.y) drawDeco(deco[di++], t);
      const by0 = b.y - oL;
      if (by0 - b.h > H) break;
      if (by0 < 0) continue;
      const g = gust(b.x, t);
      const sway = cl(cl((Math.sin(t * 2.2 + b.x * 0.16 / s + b.ph) * 0.3 - (g - 0.25) * 0.75) * 0.42, -0.75, 0.75) * b.h + part(b.x, by0, b.h), -0.95 * b.h, 0.95 * b.h);
      const sheen = (g - 0.6) * 0.35;
      const hh = Math.max(1, Math.round(b.h));
      let tx = b.x, ty = by0;
      for (let j = 0; j < hh; j++) {
        const f = j / hh;
        tx = Math.round(b.x + sway * f * f); ty = by0 - j;
        if (ty < 0 || ty >= H || tx < 0 || tx >= W) continue;
        if (b.y < bmask[ty * W + tx] + near) continue;          /* tucked behind a bush */
        buf[ty * W + tx] = pick(MEAD, b.v + f * 0.42 + sheen * f + b.k * 0.05, tx, ty);
      }
      if (b.fl) {
        const c = FLOWERS[b.fl - 1];
        put(tx, ty - 1, c);
        if (b.k > 0.55 && s > 0.9) { put(tx - 1, ty - 1, c); put(tx + 1, ty - 1, c); put(tx, ty - 2, c); put(tx, ty - 1, FLOWERS[1]); }
      }
    }

    while (di < deco.length) drawDeco(deco[di++], t);

    /* the bunnies */
    for (const bn of bunnies) {
      const Y = Math.round(ground(bn.x) - oL + 1 - bn.lift * 3 * q);
      const rows = BUN.slice();
      if (bn.mode === 'sit' && Math.sin(t * 3.1 + bn.x) > 0.93) { rows[0] = BUN_EAR[0]; rows[1] = BUN_EAR[1]; }
      const asleep = night > 0.6;
      if (asleep || ((t + (bn.pal === BUNP ? 0 : 1.7)) % 4.3) < 0.15) rows[3] = rows[3].replace('k', 'w');
      if (bn.lift > 0.2) rows[6] = BUN_HOP;
      sprite(rows, bn.pal, bn.x, Y, bn.dir < 0, false);
    }

    /* the burrow and the baby bunnies (peeking ones sink behind the burrow's front lip) */
    {
      const bxx = burrow.x, byy = burrow.y - oL, rw = 3.2 * s, rh = Math.max(1.2, 1.4 * s);
      for (let oy = -Math.ceil(rh); oy <= 0; oy++) for (let ox = -Math.ceil(rw); ox <= Math.ceil(rw); ox++)
        if ((ox * ox) / (rw * rw) + (oy * oy) / (rh * rh) <= 1) put(bxx + ox, byy + oy, C('#2a1a14'));
      for (const b of babies) {
        if (b.mode === 'in') continue;
        const rows = BABY.slice();
        if ((t + (b.pal === BUNP ? 0 : 2)) % 3.7 < 0.12) rows[2] = rows[2].replace('k', 'w');
        if (b.mode === 'peek') sprite(rows, b.pal, bxx, byy + 2 * q, b.dir < 0, false);
        else sprite(rows, b.pal, b.x, Math.round(ground(b.x) + 1 - oL - b.lift * 2 * q), b.dir < 0, false);
      }
      for (let ox = -Math.ceil(rw) - 1; ox <= Math.ceil(rw) + 1; ox++) for (let k = 1; k <= Math.max(2, Math.round(1.5 * s)); k++)
        put(bxx + ox, byy + k, k === 1 ? C('#7a5a3c') : C('#5a4030'));
    }

    /* bees looping between the tulips */
    if (night < 0.4)
      for (const b of bees) {
        const d = deco[b.tgt];
        if (!d) continue;
        const hx = d.x, hy = d.y - oL - d.h - 3 * d.qd, u = sm(cl((t - b.t0) / 1.6, 0, 1));
        const fx = b.from ? b.from[0] : hx, fy = b.from ? b.from[1] : hy;
        const x = fx + (hx - fx) * u + Math.cos(t * 5 + b.ph) * 3 * s * (0.3 + 0.7 * u);
        const y = fy + (hy - fy) * u + Math.sin(t * 8 + b.ph) * 1.6 * s - Math.sin(Math.PI * u) * 6 * s;
        b.cx = x; b.cy = y;
        put(x, y, BEE1); put(x + 1, y, BEE2); if (q > 1) put(x + 2, y, BEE1);
        if (((t * 24) | 0) % 2) { put(x, y - 1, BEEW); put(x + 1, y - 1, BEEW); }
      }

    /* butterflies over the meadow, by day */
    if (night < 0.5)
      for (let i = 0; i < 3; i++) {
        const bx = W * (0.08 + 0.55 * fbm(t * 0.05 + i * 9, i * 3, 2) * 1.4 - 0.15 + i * 0.1);
        const by = ground(bx) - oL - (5 + 12 * noise(t * 0.25 + i * 5, 3)) * s + Math.sin(t * 6 + i) * 0.6;
        const X = Math.round(bx), Y = Math.round(by), c = WING[i % 2], open = ((t * 9 + i * 3) | 0) % 3 !== 0;
        if (open) { put(X - 1, Y - 1, c); put(X + 1, Y - 1, c); put(X - 1, Y, c); put(X + 1, Y, c); if (s > 1.3) { put(X - 2, Y - 1, c); put(X + 2, Y - 1, c); } }
        else { put(X, Y - 1, c); put(X, Y - 2, c); }
        put(X, Y, BARK[0]);
      }

    /* cloud shadows sliding over land and water */
    if (day > 0.2) {
      const off = Math.floor(t * 1.4 * s) % CW, SR = H2 - hz;
      for (let y = hzE; y < H; y++) {
        const ty = Math.min(SR - 1, y - hzE + Math.round((oL - oM) * cl((y - hzE) / span, 0, 1))), row = ty * CW, out = y * W;
        for (let x = 0; x < W; x++) {
          const a = shTile[row + ((x + off) % CW)];
          if (a && (a / 255) * day > bay(x, y) * 0.9 + 0.08) buf[out + x] = mixC(buf[out + x], SHADE, 0.24);
        }
      }
    }

    /* drifting petals (two tones as they tumble) and dandelion seeds */
    for (const p of petals) {
      if (p.seed) { put(p.x, p.y, FLOWERS[0]); continue; }
      const flip = Math.sin(t * 5 + p.ph * 3);
      put(p.x, p.y, BLOSSOM[flip > 0 ? 8 : 5]);
      if (p.z > 1.15 && flip > 0.3) put(p.x + 1, p.y, BLOSSOM[6]);
    }

    /* pollen glinting in the light */
    if (day > 0.3)
      for (const m of motes) {
        const tw = Math.sin(t * 1.3 + m.ph * 5);
        if (tw < 0.2) continue;
        const x = (m.x * W * 0.6 + W * 0.05 + Math.sin(t * 0.2 + m.ph) * 8 * s - t * 2 * s * (0.5 + m.x)) % (W * 0.7);
        const y = m.y * H * 0.55 + H * 0.3 + Math.sin(t * 0.33 + m.ph * 2) * 6 * s;
        put((x + W * 0.7) % (W * 0.7), y, tw > 0.75 ? GLINT : FLOWERS[1]);
      }

    /* the sun-shower: light rain streaks for the first few seconds of a rainbow */
    if (rb) {
      const a = t - rb.t0, k = sm(cl(a / 1.5, 0, 1)) * sm(cl((9 - a) / 2.5, 0, 1));
      if (k > 0) {
        const n = Math.round(90 * k);
        for (let i = 0; i < n; i++) {
          const y0 = ((t * 120 * s + hash(i, 7) * 900) % (H + 20)) - 10, x0 = ((hash(i, 3) * W * 1.3 - y0 * 0.25) % W + W) % W;
          for (let j = 0; j < 3 * q; j++) {
            const X = Math.round(x0 - j * 0.25), Y = Math.round(y0 - j);
            if (X >= 0 && X < W && Y >= 0 && Y < H) buf[Y * W + X] = lighten(buf[Y * W + X], 34);
          }
        }
      }
    }

    /* soft god rays falling from the sun, down and to the right */
    if (day > 0.05) {
      const ray = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const a = (i / 1023) * Math.PI * 2 - Math.PI;
        const cone = sm(cl((a - 0.2) / 0.25, 0, 1)) * sm(cl((1.2 - a) / 0.35, 0, 1));
        ray[i] = cone * cl((noise(a * 9 + t * 0.05, 1.3) - 0.5) * 2.6, 0, 1) * day;
      }
      for (let i = 0, n = W * H; i < n; i++) {
        const r = ray[angB[i]];
        if (r <= 0) continue;
        const k = r * (1 - distB[i] * 0.9);
        if (k > bay(i % W, (i / W) | 0) * 1.6 + 0.12) buf[i] = lighten(buf[i], 10);
      }
    }

    /* the time-of-day grade: per-row multiply + add, sky to horizon to ground */
    if (!LK.id) {
      for (let y = 0; y < H; y++) {
        let m;
        if (y < hzE) { const k = Math.pow(y / Math.max(1, hzE), 1.3); m = LK.top.map((v, j) => v + (LK.hor[j] - v) * k); }
        else { const k = cl((y - hzE) / (H * 0.1), 0, 1); m = LK.hor.map((v, j) => v + (LK.gnd[j] - v) * k); }
        const mr = m[0], mg = m[1], mb = m[2], ar = m[3], ag = m[4], ab = m[5];
        for (let i = y * W, e = i + W; i < e; i++) {
          const c = buf[i];
          if (c === STAR1 || c === STAR2 || c === MOON || c === MOON2) continue;
          const r = Math.min(255, (c & 255) * mr + ar) | 0, g = Math.min(255, ((c >> 8) & 255) * mg + ag) | 0, b = Math.min(255, ((c >>> 16) & 255) * mb + ab) | 0;
          buf[i] = (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
        }
      }
    }

    /* the sun, drawn after the grade so it stays bright, and warmer as it gets low.
       Mountains hide it; its glow only leaks over them a little. */
    if (sunVis > 0.02) {
      const warm = cl((1 - LK.hor[2]) / 0.5, 0, 1);
      const tg = 1 - 0.3 * warm, tb = 0.88 - 0.55 * warm;
      const glowC = (c, a) => {
        const r = Math.min(255, (c & 255) + a), g = Math.min(255, ((c >> 8) & 255) + a * tg), b = Math.min(255, ((c >> 16) & 255) + a * tb);
        return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
      };
      const core = mixC(GLINT, C('#ffd889'), warm);
      const hidden = (x, y) => y >= hzE || mtn[(y + oM) * W + x] !== 0;
      const [b0, b1, b2, b3] = bloomBox;
      for (let y = b1; y < b3; y++)
        for (let x = b0; x < b2; x++) {
          const a = bloom[y * W + x];
          if (!a) continue;
          const i = y * W + x, occ = hidden(x, y);
          buf[i] = a === 255 && !occ ? core : glowC(buf[i], a * sunVis * (occ ? 0.25 : 1) * (a === 255 ? 0.5 : 1));
        }
      if (!hidden(sunX, sunY)) {
        const pulse = 0.9 + 0.1 * Math.sin(t * 1.3);
        const spike = (dx, dy, len, amt) => {
          for (let i = Math.round(sunR); i < len; i++) {
            const f = 1 - i / len, a = Math.round(amt * f * f * sunVis);
            if (a < 6) break;
            for (const sg of [-1, 1]) {
              const X = Math.round(sunX + dx * i * sg), Y = Math.round(sunY + dy * i * sg);
              if (X >= 0 && X < W && Y >= 0 && Y < H) buf[Y * W + X] = glowC(buf[Y * W + X], a);
            }
          }
        };
        spike(1, 0, sunR * 5 * pulse, 110); spike(0, 1, sunR * 3.6 * pulse, 100);
        spike(0.7071, 0.7071, sunR * 2.4 * pulse, 70); spike(0.7071, -0.7071, sunR * 2.4 * pulse, 70);
        const fx = W / 2 - sunX, fy = H * 0.5 - sunY;
        for (const [k, rr, amt] of [[0.55, 2.2, 20], [0.95, 4.5, 14], [1.35, 1.6, 26], [1.6, 7, 9]]) {
          const gx = sunX + fx * k, gy = sunY + fy * k, r = rr * s, ri = Math.ceil(r);
          for (let oy = -ri; oy <= ri; oy++)
            for (let ox = -ri; ox <= ri; ox++) {
              const d = Math.sqrt(ox * ox + oy * oy) / r;
              if (d > 1) continue;
              const X = Math.round(gx + ox), Y = Math.round(gy + oy);
              if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
              if (0.4 + d * 0.6 > bay(X, Y) * 0.5 + 0.2) buf[Y * W + X] = glowC(buf[Y * W + X], Math.round(amt * (0.5 + d * 0.5) * sunVis));
            }
        }
      }
    }

    /* after dark: a lit cottage window and fireflies */
    if (night > 0.3) {
      const [wx, wy, ws] = cottage.win, Y = wy - oM, glow = Math.round(40 * night);
      for (let a = -1; a <= ws; a++) for (let b = -1; b <= ws; b++) {
        const X = wx + b, YY = Y + a;
        if (X < 0 || X >= W || YY < 0 || YY >= H) continue;
        buf[YY * W + X] = a >= 0 && a < ws && b >= 0 && b < ws ? WIN : lighten(buf[YY * W + X], glow);
      }
      const n = Math.round(flies.length * night);
      for (let i = 0; i < n; i++) {
        const f = flies[i];
        const fx = ((f.x * W + Math.sin(t * 0.3 * f.sp + f.ph) * 14 * s + t * 1.2 * s * (f.sp - 1)) % W + W) % W;
        const fy = ground(fx) - oL - (3 + f.y * 22 + Math.sin(t * 0.7 * f.sp + f.ph * 2) * 4) * s;
        const pulse = Math.sin(t * 2.2 * f.sp + f.ph * 5);
        if (pulse < 0) continue;
        const X = Math.round(fx), Y = Math.round(fy);
        if (X < 1 || X >= W - 1 || Y < 1 || Y >= H - 1) continue;
        const a = Math.round(60 * pulse * night);
        buf[Y * W + X] = FIRE;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) buf[(Y + dy) * W + X + dx] = lighten(buf[(Y + dy) * W + X + dx], a);
      }
    }

    ctx.putImageData(img, 0, 0);
  }

  /* ---------------------------------------------------------------- run only while spring is showing */
  let raf = 0, on = false, last = 0, t = 0, stopTimer = 0;
  function loop(now) {
    raf = 0;
    if (!on) return;
    if (now - last >= 32) {           /* ~30 fps is plenty for pixel art and saves battery */
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now; t += dt;
      step(t, dt); render(t);
    }
    raf = requestAnimationFrame(loop);
  }
  function still() { lastLookAt = -99; step(40, 0); render(40); }
  function start() {
    if (!built) build();
    if (reduce) { still(); return; }
    if (on) return;
    on = true; last = performance.now();
    if (!t) { t = 20; lastLookAt = -99; step(t, 0); render(t); }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function stop() { on = false; if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  const showing = () => root.dataset.bg === 'spring';
  function sync() {
    clearTimeout(stopTimer);
    if (showing()) start();
    else stopTimer = setTimeout(stop, 2000);   /* keep animating while it fades out */
  }
  document.addEventListener('bgchange', sync);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : showing() && start()));
  /* parallax: how far into the first screen the page has scrolled */
  const onScroll = () => {
    scrollP = cl(scrollY / innerHeight, 0, 1.2);
    if (reduce && built && showing()) render(40);
  };
  addEventListener('scroll', onScroll, { passive: true });
  /* the cursor (or a dragging finger) parts the grass and flowers */
  addEventListener('pointermove', (e) => {
    mouse.tx = e.clientX / px; mouse.ty = e.clientY / px;
    if (!mouse.on) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
    mouse.on = true;
  }, { passive: true });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') mouse.on = false; });
  document.documentElement.addEventListener('mouseleave', () => (mouse.on = false));
  addEventListener('blur', () => (mouse.on = false));
  onScroll();
  /* rebuild at the new size (debounced), so the scaled canvas always covers the window */
  let rt = 0, seen = '';
  const onSize = () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      const key = wrap.clientWidth + 'x' + wrap.clientHeight;
      if (!built || key === seen) return;
      seen = key; build(); lastLookAt = -99; step(t || 40, 0); render(t || 40);
    }, 150);
  };
  if (window.ResizeObserver) new ResizeObserver(onSize).observe(wrap); else addEventListener('resize', onSize);
  sync();
})();
