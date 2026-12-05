// Generates the full-page background image: a Kelvin-Helmholtz shear layer between a peach
// fluid (upper right) and a sky-blue fluid (lower left), shown the way a simulation shows it,
// as a continuous concentration field with a diverging colour map: peach -> white -> sky.
// White is where the two fluids have mixed, so it follows the rolled-up interface.
//
//   node tools/make_kh_background.js
//
// writes assets/media/site-background.png and site-background-dark.png. The page loads them through
// layouts/_partials/hooks/body-end/site-background.html (Hugo converts it to WebP) and
// .site-bg in assets/css/custom.css.
//
// How the field is made:
//   1. Flow: a row of Stuart vortices, psi = ln(cosh y - EPS cos x), an exact solution for a
//      rolled-up shear layer.
//   2. The concentration is a passive scalar. Its value at a pixel is the initial profile at
//      the place that fluid came from, found by following the flow backwards from the pixel.
//      The time followed grows along the layer, so the layer develops from a ripple at one end
//      to rolled-up billows at the other.
//   3. Initial profile: a smooth step across the layer (the diffuse interface) plus a much
//      wider ramp, so the colour keeps deepening all the way to the page corners.
//   4. Diffusion: the field is blurred, more where the layer is older. Thin, tightly wound
//      arms merge, which is what leaves the billow cores pale.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ── Picture ────────────────────────────────────────────────────────────────────────────────
const IMG_W = 1200, IMG_H = 750;     // pixels written; the browser scales it to cover the page
const W = 1600, H = 1000;            // working coordinates (all lengths below are in these)
const SKY = [0xCF, 0xEA, 0xF6], PEACH = [0xFB, 0xD9, 0xC9], WHITE = [255, 255, 255];

// ── Layer ──────────────────────────────────────────────────────────────────────────────────
const ANGLE = 24 * Math.PI / 180;    // direction of the layer (falling to the right):
                                     // peach is above and to the right of it, sky below and to the left
const CENTER = [W * 0.5, H * 0.5];   // a point on the undisturbed layer
const LAMBDA = 360;                  // billow spacing
const LENGTH = 2700;                 // length over which the layer develops, centred on CENTER
const EPS = 0.45;                    // vortex concentration, 0 (plain shear) to 1 (point vortices)
const T_MAX = 8;                     // age of the layer where fully developed (more = more turns)

// ── Colour ─────────────────────────────────────────────────────────────────────────────────
const STEP = 0.5;                    // share of the colour change that happens across the interface
const STEP_WIDTH = 80;               // thickness scale of the diffuse interface
const RAMP_WIDTH = 480;              // scale of the wide ramp that runs out to the corners
const WHITE_GAMMA = 1.35;            // > 1 widens the white zone around the interface
const BLUR_YOUNG = 4, BLUR_OLD = 7;  // diffusion blur where the layer is young / fully developed

function age(u) {                    // 0..1 along the layer
  const t = Math.min(1, Math.max(0, (u + LENGTH / 2 - 0.08 * LENGTH) / (0.62 * LENGTH)));
  return 0.04 + 0.96 * t * t * (3 - 2 * t);
}

// Follow the Stuart flow backwards from (x, y) for time T (units where the spacing is 2 pi).
function origin(x, y, T) {
  const n = Math.max(1, Math.ceil(T / 0.06)), h = -T / n;
  const vel = (px, py, out) => {
    const e = Math.exp(py), ch = 0.5 * (e + 1 / e), sh = 0.5 * (e - 1 / e);
    const d = ch - EPS * Math.cos(px);
    out[0] = sh / d; out[1] = -EPS * Math.sin(px) / d;
  };
  const k1 = [0, 0], k2 = [0, 0], k3 = [0, 0], k4 = [0, 0];
  for (let i = 0; i < n; i++) {
    vel(x, y, k1);
    vel(x + 0.5 * h * k1[0], y + 0.5 * h * k1[1], k2);
    vel(x + 0.5 * h * k2[0], y + 0.5 * h * k2[1], k3);
    vel(x + h * k3[0], y + h * k3[1], k4);
    x += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    y += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
  }
  return y;
}

// Concentration in -1 (sky) .. +1 (peach) as a function of the distance w from the layer.
function profile(w) {
  return STEP * Math.tanh(w / STEP_WIDTH) + (1 - STEP) * Math.tanh(w / RAMP_WIDTH);
}

function gaussianBlur(src, w, h, sigma) {
  const r = Math.ceil(sigma * 3), k = new Float32Array(2 * r + 1);
  let sum = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-i * i / (2 * sigma * sigma)); sum += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += k[i + r] * src[y * w + Math.min(w - 1, Math.max(0, x + i))];
    tmp[y * w + x] = s;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += k[i + r] * tmp[Math.min(h - 1, Math.max(0, y + i)) * w + x];
    out[y * w + x] = s;
  }
  return out;
}

// ── Field ──────────────────────────────────────────────────────────────────────────────────
const scale = W / IMG_W, unit = LAMBDA / (2 * Math.PI);
const cosA = Math.cos(ANGLE), sinA = Math.sin(ANGLE);
const field = new Float32Array(IMG_W * IMG_H), ages = new Float32Array(IMG_W * IMG_H);
for (let py = 0; py < IMG_H; py++) {
  for (let px = 0; px < IMG_W; px++) {
    const X = (px + 0.5) * scale - CENTER[0], Y = (py + 0.5) * scale - CENTER[1];
    const u = X * cosA + Y * sinA;            // along the layer
    const w = X * sinA - Y * cosA;            // across it, positive towards the peach side
    const a = age(u), y = w / unit;
    ages[py * IMG_W + px] = a;
    // Far from the layer the flow is a uniform stream and fluid keeps its distance from it.
    const y0 = Math.abs(y) > 6 ? y : origin((u + LENGTH / 2) / unit, y, T_MAX * a);
    field[py * IMG_W + px] = profile(y0 * unit);
  }
}
const young = gaussianBlur(field, IMG_W, IMG_H, BLUR_YOUNG / scale);
const old = gaussianBlur(field, IMG_W, IMG_H, BLUR_OLD / scale);

// ── Colour and PNG ─────────────────────────────────────────────────────────────────────────
// The same field twice: by day peach -> white -> sky, by night the same three places in deep
// tones: a dusk-rose side, a lighter slate blue along the layer, a
// deep-blue side. Text of the night theme (mist, light blue, coral) reads on all three.
const NIGHT_PEACH = [0x5E, 0x3C, 0x4C], NIGHT_SKY = [0x1C, 0x3B, 0x61], NIGHT_MID = [0x41, 0x53, 0x78];
function chunk(type, data) {
  const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(type, 4, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(Buffer.concat([head.subarray(4), data])) >>> 0, 0);
  return Buffer.concat([head, data, crc]);
}
function write(name, plus, minus, mid) {
  let seed = 20261204;
  const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const raw = Buffer.alloc(IMG_H * (1 + IMG_W * 3));
  for (let py = 0; py < IMG_H; py++) {
    const row = py * (1 + IMG_W * 3);
    raw[row] = 0;
    for (let px = 0; px < IMG_W; px++) {
      const i = py * IMG_W + px, a = ages[i];
      const c = young[i] * (1 - a) + old[i] * a;
      const end = c >= 0 ? plus : minus, m = Math.pow(Math.min(1, Math.abs(c)), WHITE_GAMMA);
      for (let ch = 0; ch < 3; ch++) {
        // A little noise before rounding, so that the very gentle gradient does not show bands.
        const v = mid[ch] + (end[ch] - mid[ch]) * m + (rand() - 0.5);
        raw[row + 1 + px * 3 + ch] = Math.min(255, Math.max(0, Math.round(v)));
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(IMG_W, 0); ihdr.writeUInt32BE(IMG_H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))
  ]);
  const out = path.join(__dirname, '..', 'assets', 'media', name);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, png);
  console.log('wrote', out, (png.length / 1024).toFixed(0), 'KB');
}
write('site-background.png', PEACH, SKY, WHITE);
write('site-background-dark.png', NIGHT_PEACH, NIGHT_SKY, NIGHT_MID);
