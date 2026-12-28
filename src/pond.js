// The world behind the page, painted in chunky pixels (one is PX screen pixels).
// The ground is baked once into tiles as you reach them. One small canvas over it
// redraws everything that moves: ASCII grass and water, the moon, koi and the fire.
// The page itself is plain HTML and reads fine without any of this.
{
'use strict';
const PX = 3, CELL_W = 4, CELL_H = 6, TILE = 128, MARGIN = 80;
const $ = selector => document.querySelector(selector);
const ground = $('#ground'), life = $('#life'), motionButton = $('#motion');
const ctx = life.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------------------------------------------------------------- numbers */
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const smooth = v => v * v * (3 - 2 * v);
function hash(x, y, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
  const top = hash(ix, iy, seed) * (1 - fx) + hash(ix + 1, iy, seed) * fx;
  const low = hash(ix, iy + 1, seed) * (1 - fx) + hash(ix + 1, iy + 1, seed) * fx;
  return top * (1 - fy) + low * fy;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16;

/* ---------------------------------------------------------------- colors */
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const pack = ([r, g, b], a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const WATER = ['#04141a', '#062129', '#0a333a', '#114c50', '#1f706d', '#4fa898'].map(c => pack(rgb(c)));
const LAND = ['#050b0a', '#07110f', '#0a1a16', '#0f251d'].map(c => pack(rgb(c)));
const RIM = pack(rgb('#a5e0cf'));

/* ---------------------------------------------------------------- characters: a 3 by 5 pixel font */
const GLYPHS = Object.fromEntries(Object.entries({
  '.': '000000000000010', ',': '000000000010100', "'": '010010000000000', '"': '101101000000000',
  ':': '000010000010000', ';': '000010000010100', '-': '000000111000000', '~': '000001111100000',
  '=': '000111000111000', '+': '000010111010000', '*': '000101010101000', '|': '010010010010010',
  '/': '001001010100100', '\\': '100100010001001', '^': '010101000000000', 'v': '000000101101010',
  'o': '000010101010000', '%': '101001010100101', '#': '101111101111101', '@': '111101101100111',
  '0': '010101101101010', '1': '010110010010111'
}).map(([char, bits]) => [char, [...bits].flatMap((bit, i) => bit === '1' ? [[i % 3, Math.floor(i / 3)]] : [])]));

/* ---------------------------------------------------------------- the lay of the land */
let W = 0, H = 0, narrow = false, pond = null, trail = null, quiet = [], moon = null, fire = null, pads = [], tiles = [];
let originX = 0;

// Box of an element in world pixels.
function box(element) {
  const r = element.getBoundingClientRect();
  return { x: (r.left - originX) / PX, y: (r.top + scrollY) / PX, w: r.width / PX, h: r.height / PX };
}

// How far inside the water a spot is; negative on land. The top of the page is
// open water. The banks come in once you are past it, and the far shore ends it.
function depth(x, y) {
  const inset = -34 + (34 + pond.inset) * smooth(clamp((y - pond.open) / 90, 0, 1));
  const side = Math.min(x - inset, W - inset - x), end = pond.end - y, round = narrow ? 22 : 54;
  const d = side < round && end < round ? round - Math.hypot(round - side, round - end) : Math.min(side, end);
  if (d < -20 || d > 60) return d;
  return d + ((noise(x / 21, y / 21, 3) - .5) * 15 + (noise(x / 6, y / 6, 4) - .5) * 4) * (narrow ? .4 : 1);
}

// A trail gives its x at any y, so whoever travels it only needs to know how far down it is.
function layTrail(start, end, lists) {
  const points = start;
  for (const stop of lists.flatMap(list => [...list.children])) {
    const card = box(stop.querySelector('.card')), spot = box(stop.querySelector('.mark-spot'));
    if (narrow) points.push({ x: card.x / 2, y: card.y + 14, spot: { y: card.y + 14 } });
    else {
      const x = spot.x + spot.w / 2, y = spot.y + spot.h / 2, away = card.x < spot.x ? 1 : -1;
      points.push({ x: x + away * 52, y, spot: { x, y, away } });
    }
  }
  points.push(end);
  // Straight down, across at 45 degrees where there is room, and down again.
  const at = y => {
    if (y <= points[0].y) return points[0].x;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (y > b.y) continue;
      const gap = b.y - a.y, dx = b.x - a.x, run = Math.min(gap, Math.abs(dx)) || 1;
      return a.x + dx * clamp((y - a.y - (gap - run) / 2) / run, 0, 1);
    }
    return points[points.length - 1].x;
  };
  return { at, y0: points[0].y, y1: end.y, stops: points.filter(p => p.spot) };
}

function survey() {
  const page = document.body.getBoundingClientRect();
  originX = page.left;
  W = Math.ceil(page.width / PX); H = Math.ceil(page.height / PX);
  narrow = innerWidth <= 960;
  const hero = box($('#top')), contact = box($('#contact'));
  pond = { inset: narrow ? 3 : Math.max(4, W * .03 - 8), open: hero.h * .92, end: contact.y - 8 };
  quiet = [...document.querySelectorAll('[data-quiet], .card')].map(box);
  const f = box($('#fire'));
  fire = { x: Math.round(f.x + f.w / 2), y: Math.round(f.y + f.h - 14) };
  const r = narrow ? Math.min(W * .2, 34) : Math.min(W * .105, hero.h * .2);
  moon = { x: Math.round(W * (narrow ? .72 : .78)), y: Math.round(narrow ? Math.max(60, hero.h * .24) : hero.h * .38), r: Math.round(r) };

  const gutter = narrow ? box($('.stop .card')).x / 2 : W / 2;
  trail = layTrail(narrow
    ? [{ x: gutter, y: hero.h - 22 }]
    : [{ x: moon.x, y: moon.y + moon.r + 8 }, { x: W / 2, y: hero.h + 34 }],
  { x: gutter, y: pond.end - 16 }, [...document.querySelectorAll('.stops')]);

  // Lily pads by the shore.
  pads = [];
  const clear = (x, y, reach) => !quiet.some(q => x > q.x - reach && x < q.x + q.w + reach && y > q.y - reach && y < q.y + q.h + reach);
  for (let y = pond.open + 110, i = 0; y < pond.end - 50; y += narrow ? 90 : 52, i++) {
    const size = 6 + Math.round(hash(i, 1, 11) * 6), out = pond.inset + 12 + hash(i, 1, 10) * 14;
    const pad = { x: Math.round(i % 2 ? W - out : out), y: Math.round(y), r: size, turn: hash(i, 1, 12) * 6.28, bloom: hash(i, 1, 13) > .5 };
    if (clear(pad.x, pad.y, size + 2)) pads.push(pad);
  }

  tiles.forEach(tile => tile?.remove());
  tiles = [];
  cells.clear();
  life.width = W; life.height = Math.min(H, Math.ceil(innerHeight / PX) + MARGIN * 2);
  life.style.width = `${W * PX}px`; life.style.height = `${life.height * PX}px`;
  frame = ctx.createImageData(life.width, life.height);
  ink = new Uint32Array(frame.data.buffer);
  placeKoi();
}

/* ---------------------------------------------------------------- baking the ground */
function ellipse(g, cx, cy, rx, ry, color) {
  for (let y = Math.floor(-ry); y <= ry; y++) for (let x = Math.floor(-rx); x <= rx; x++) {
    const nx = x / rx, ny = y / ry, d = nx * nx + ny * ny;
    const c = d <= 1 && (typeof color === 'function' ? color(nx, ny, d, cx + x, cy + y) : color);
    if (c) { g.fillStyle = c; g.fillRect(Math.round(cx) + x, Math.round(cy) + y, 1, 1); }
  }
}
function flatStone(g, x, y, rx, ry, shadow = true) {
  if (shadow) ellipse(g, x + 1, y + 2, rx, ry, '#03050a');
  ellipse(g, x, y, rx, ry, (nx, ny, d, px, py) => d > .72 && ny < 0 ? '#5a6fa5' : ny > .5 ? '#1b2543' : bayer(px, py) > .8 + ny * .5 ? '#3a4c78' : '#2c3860');
}
function lilyPad(g, x, y, r, turn, bloom) {
  ellipse(g, x + 1, y + 2, r, r * .72, '#031014');
  ellipse(g, x, y, r, r * .72, (nx, ny, d, px, py) => {
    const a = Math.atan2(ny, nx), away = Math.abs(((a - turn + 9.42) % 6.28) - 3.14);
    if (away < .3 && d > .03) return null;
    return d > .8 ? (ny < 0 ? '#5a9a5c' : '#15382c') : bayer(px, py) > .8 && Math.sin(a * 6) > 0 ? '#2f6a45' : '#1f5038';
  });
  if (bloom) { ellipse(g, x + r * .4, y - 2, 3, 2.4, '#b4476a'); ellipse(g, x + r * .4, y - 2.6, 2, 1.4, '#f2a6cc'); g.fillStyle = '#ffe0a8'; g.fillRect(Math.round(x + r * .4), Math.round(y - 3), 1, 1); }
}
function moonShade(nx, ny) {
  let v = .97 - .16 * Math.max(0, nx * .7 + ny * .5);
  for (const [x, y, r] of [[-.32, -.28, .25], [.36, -.42, .16], [.22, .12, .2], [-.45, .3, .13], [.62, .05, .1], [-.02, -.68, .1]]) {
    const d = Math.hypot(nx - x, ny - y);
    if (d < r) v -= d > r * .7 && ny < y ? .38 : .27;
  }
  return v;
}
function bake(index) {
  const tile = document.createElement('canvas'), top = index * TILE, height = Math.min(TILE, H - top);
  tile.width = W; tile.height = height;
  tile.style.cssText = `top:${top * PX}px;width:${W * PX}px;height:${height * PX}px`;
  const g = tile.getContext('2d'), image = g.createImageData(W, height), out = new Uint32Array(image.data.buffer);
  for (let j = 0; j < height; j++) for (let x = 0; x < W; x++) {
    const y = top + j, d = depth(x, y), dither = bayer(x, y);
    let color;
    if (d < 0) {
      const v = noise(x / 26, y / 26, 1) * 2.4 + noise(x / 5, y / 5, 2) * 1.1 - (d > -5 ? 1.6 : 0);
      color = LAND[clamp(Math.floor(v + dither - .5), 0, 3)];
    } else if (d < 1.3) color = hash(x, y, 7) > .22 ? RIM : WATER[5];
    else {
      const shore = Math.max(0, 1 - d / 26);
      const vein = Math.abs(noise(x / 13, y / 13, 9) - .5) < .022 + shore * .02 ? .8 : 0;
      const calm = .8 + .7 * smooth(clamp((y - pond.open) / 90, 0, 1)); // Quieter water behind the name.
      const v = .35 + shore * shore * 3.4 + (noise(x / 60, y / 40, 5) - .3) * calm + vein * (.2 + shore) * (calm - .6);
      color = WATER[clamp(Math.floor(v + dither), 0, 5)];
    }
    out[j * W + x] = color;
  }
  g.putImageData(image, 0, 0);
  g.translate(0, -top);
  const near = (y, reach) => y > top - reach && y < top + TILE + reach;

  for (const p of pads) if (near(p.y, 20)) lilyPad(g, p.x, p.y, p.r, p.turn, p.bloom);

  for (let y = Math.floor(Math.max(trail.y0, top - 2)); y <= Math.min(trail.y1, top + TILE + 2); y++) {
    const x = Math.round(trail.at(y));
    g.fillStyle = '#1f706d'; g.fillRect(x - 3, y, 7, 1);
    g.fillStyle = '#04141a'; g.fillRect(x - 2, y, 5, 1);
  }
  if (!narrow) for (const { spot, x } of trail.stops) if (near(spot.y, 40)) {
    // A still round pool under each logo, fed by the current.
    const left = Math.round(Math.min(x, spot.x)), wide = Math.round(Math.abs(x - spot.x)), y = Math.round(spot.y);
    g.fillStyle = '#1f706d'; g.fillRect(left, y - 2, wide, 5);
    g.fillStyle = '#04141a'; g.fillRect(left, y - 1, wide, 3);
    ellipse(g, spot.x, spot.y, 26, 26, (nx, ny, d) => d > .93 ? '#1f706d' : d > .8 ? '#062129' : d > .74 ? '#114c50' : '#04141a');
  }
  ground.append(tile);
  tiles[index] = tile;
}

function bakeNear(limit) {
  const first = Math.max(0, Math.floor((scrollY / PX - 60) / TILE)), last = Math.min(Math.ceil(H / TILE) - 1, Math.floor(((scrollY + innerHeight) / PX + 60) / TILE));
  for (let i = first; i <= last; i++) if (!tiles[i]) bake(i);
  // Then one more tile ahead per frame, so fast scrolling finds it ready.
  if (limit) for (const i of [last + 1, last + 2, first - 1]) if (i >= 0 && i * TILE < H && !tiles[i]) { bake(i); break; }
}

/* ---------------------------------------------------------------- koi */
const COATS = [
  { base: '#f97316', spot: '#fff1e0', fin: '#ffb27a' }, { base: '#f4f1ea', spot: '#e4532d', fin: '#dfe8f5' },
  { base: '#f0b060', spot: '#ffe0a8', fin: '#ffd48a' }, { base: '#7fb8d0', spot: '#e6f4ff', fin: '#b4dcf0' }, { base: '#e6d3d8', spot: '#3a3350', fin: '#c7a7b4' }
];
const BODY = [1.7, 2.5, 3.1, 3.4, 3.5, 3.4, 3.1, 2.7, 2.2, 1.7, 1.2, .9];
const LINK = 2.1;
let school = [], guideKoi = null;

const makeKoi = (x, y, coat, angle = Math.PI / 2) => ({ coat: COATS[coat % COATS.length], angle, homeX: x, homeY: y, seed: coat * 1.7 + x, spine: BODY.map((_, i) => [x - Math.cos(angle) * i * LINK, y - Math.sin(angle) * i * LINK]) });

function placeKoi() {
  school = [makeKoi(moon.x - moon.r * 1.1, moon.y + moon.r * .5, 1, 2)];
  for (let y = pond.open + 170, i = 0; y < pond.end - 30; y += narrow ? 230 : 170, i++) school.push(makeKoi(W * (i % 2 ? .82 : .18), y, i + 2, i));
  guideKoi = makeKoi(trail.at(trail.y0), trail.y0, 0);
}
function follow(spine) {
  for (let i = 1; i < spine.length; i++) {
    const dx = spine[i][0] - spine[i - 1][0], dy = spine[i][1] - spine[i - 1][1], d = Math.hypot(dx, dy) || 1;
    spine[i][0] = spine[i - 1][0] + dx / d * LINK; spine[i][1] = spine[i - 1][1] + dy / d * LINK;
  }
}
function swim(koi, t, dt) {
  const head = koi.spine[0];
  let tx = koi.homeX + Math.cos(t * .23 + koi.seed) * (narrow ? 26 : 46), ty = koi.homeY + Math.sin(t * .31 + koi.seed * 2) * 30, speed = 11;
  if (pointer && Math.hypot(pointer.x - head[0], pointer.y - head[1]) < 90 && depth(pointer.x, pointer.y) > 8) { tx = pointer.x; ty = pointer.y; speed = 20; }
  const want = Math.atan2(ty - head[1], tx - head[0]), turn = Math.atan2(Math.sin(want - koi.angle), Math.cos(want - koi.angle));
  koi.angle += clamp(turn, -1.5 * dt, 1.5 * dt) + Math.sin(t * 5 + koi.seed) * .02;
  const near = Math.min(1, Math.hypot(tx - head[0], ty - head[1]) / 14);
  head[0] += Math.cos(koi.angle) * speed * dt * (.35 + near * .65); head[1] += Math.sin(koi.angle) * speed * dt * (.35 + near * .65);
  follow(koi.spine);
}
function disc(x, y, r, color) {
  ctx.fillStyle = color;
  for (let j = Math.round(-r); j <= r; j++) {
    const half = Math.sqrt(Math.max(0, r * r - j * j));
    ctx.fillRect(Math.round(x - half), Math.round(y + j), Math.max(1, Math.round(half * 2)), 1);
  }
}
function drawKoi(koi, top, t) {
  const { spine, coat } = koi, n = spine.length;
  if (spine[0][1] < top - 40 || spine[0][1] > top + life.height + 40) return;
  // Bend the body a little more toward the tail, as if it is pushing water.
  const p = spine.map(([x, y], i) => {
    const [ax, ay] = spine[Math.max(0, i - 1)], [bx, by] = spine[Math.min(n - 1, i + 1)], d = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / d, ny = (bx - ax) / d, sway = Math.sin(t * 5 + koi.seed - i * .55) * (i / n) * 1.5;
    return { x: x + nx * sway, y: y - top + ny * sway, nx, ny, bx: (bx - ax) / d, by: (by - ay) / d };
  });
  ctx.globalAlpha = .45;
  for (let i = 0; i < n; i++) disc(p[i].x + 3, p[i].y + 4, BODY[i], '#020c0f');
  ctx.globalAlpha = .9;
  const tail = p[n - 1];
  for (const side of [1, -1]) {
    for (let u = 0; u < 7; u++) disc(tail.x + tail.bx * u + tail.nx * side * u * .55, tail.y + tail.by * u + tail.ny * side * u * .55, .5 + u * .16, coat.fin);
    for (const [i, size] of [[3, 5], [7, 3]]) for (let u = 0; u < size; u++) {
      const o = p[i], reach = BODY[i] + u * .8;
      disc(o.x + o.nx * side * reach + o.bx * u, o.y + o.ny * side * reach + o.by * u, 1.1 - u * .1, coat.fin);
    }
  }
  ctx.globalAlpha = 1;
  for (let i = n - 1; i >= 0; i--) disc(p[i].x, p[i].y, BODY[i], coat.base);
  for (const [i, off, r] of [[1, 0, 1.7], [4, 1, 2], [5, 1.2, 1.7], [8, -.4, 1.5]]) disc(p[i].x + p[i].nx * off, p[i].y + p[i].ny * off, r, coat.spot);
  ctx.fillStyle = '#10122a';
  for (const side of [1, -1]) ctx.fillRect(Math.round(p[1].x + p[1].nx * side * 2), Math.round(p[1].y + p[1].ny * side * 2), 1, 1);
}

/* ---------------------------------------------------------------- light */
const halos = {};
function glow(x, y, r, color, alpha) {
  const halo = halos[color] ||= (() => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 128;
    const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, `rgba(${color},.75)`); fill.addColorStop(.3, `rgba(${color},.26)`); fill.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = fill; g.fillRect(0, 0, 128, 128);
    return c;
  })();
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha;
  ctx.drawImage(halo, Math.round(x - r), Math.round(y - r), r * 2, r * 2);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
const WARM = '240,150,80', COOL = '95,225,195', PALE = '150,215,205';

/* ---------------------------------------------------------------- ASCII */
let frame = null, ink = null;
const cells = new Map(); // What each row of character cells stands on, worked out once.
function cellRow(row) {
  let line = cells.get(row);
  if (line) return line;
  line = [];
  const y = row * CELL_H + 3;
  for (let col = 0; col * CELL_W < W; col++) {
    const x = col * CELL_W + 2;
    if (Math.hypot((x - fire.x) / 1.25, y - fire.y + 34) < 40 || quiet.some(q => x > q.x - 5 && x < q.x + q.w + 5 && y > q.y - 5 && y < q.y + q.h + 5)) continue;
    const d = depth(x, y);
    if (d < -3) {
      const thick = noise(x / 34, y / 34, 21), pick = hash(col, row, 22);
      if (pick < thick * .85) line.push({ col, x, land: true, kind: hash(col, row, 23) });
    } else if (d > 5) line.push({ col, x, land: false, kind: hash(col, row, 24) });
  }
  cells.set(row, line);
  return line;
}
function put(char, x, y, r, g, b, a) {
  const color = pack([Math.min(255, r), Math.min(255, g), Math.min(255, b)], Math.min(255, a));
  for (const [i, j] of GLYPHS[char]) {
    const px = x + i, py = y + j;
    if (px >= 0 && px < life.width && py >= 0 && py < life.height) ink[py * life.width + px] = color;
  }
}
const MOON_RAMP = '.:-=+*o%#@';

function drawCharacters(top, t, lights) {
  ink.fill(0);
  const rows = Math.ceil((top + life.height) / CELL_H);
  for (let row = Math.floor(top / CELL_H); row < rows; row++) {
    const y = row * CELL_H + 3;
    for (const cell of cellRow(row)) {
      const { x, col, kind } = cell, sx = col * CELL_W, sy = row * CELL_H - top;
      let warm = 0;
      for (const l of lights) {
        const dx = x - l.x, dy = y - l.y;
        if (dx > l.r || dx < -l.r || dy > l.r || dy < -l.r) continue;
        const k = 1 - Math.hypot(dx, dy) / l.r;
        if (k > 0) warm += k * k * l.power;
      }
      if (cell.land) {
        warm = Math.min(1.1, warm);
        const wind = Math.sin(x * .045 + y * .02 - t * 1.5) + (noise(x / 20 - t * .5, y / 20, 31) - .5) * 1.6;
        if (kind > .985) { // A few fireflies.
          const blink = Math.max(0, Math.sin(t * 1.3 + kind * 9000));
          put('.', sx + Math.round(Math.sin(t * .7 + col) * 2), sy + Math.round(Math.cos(t * .5 + row) * 2), 255, 224, 150, 40 + 215 * blink * blink);
        } else if (kind > .95) put('*', sx, sy, 150 + warm * 105, 72 + warm * 90, 96 + warm * 50, 200);
        else {
          const char = kind > .5 ? (wind > .75 ? '/' : wind < -.75 ? '\\' : '|') : kind > .32 ? '"' : kind > .2 ? ';' : kind > .1 ? "'" : ',';
          put(char, sx, sy, 24 + warm * 216 + kind * 14, 60 + warm * 112 + kind * 34, 46 + warm * 24, 225);
        }
        continue;
      }
      if (Math.hypot(x - moon.x, y - moon.y) < moon.r + 5) continue;
      let wave = noise(x / 17 + t * .12, y / 9 - t * .18, 43) * .62 + noise(x / 7 - t * .2, y / 5, 44) * .38, ring = 0;
      for (const r of ripples) {
        const age = t - r.t, d = Math.hypot(x - r.x, (y - r.y) * 1.25);
        ring = Math.max(ring, (1 - Math.abs(d - age * 26) / 5) * (1 - age / r.life));
      }
      if (ring > .1) { put(ring > .55 ? '=' : ring > .3 ? '~' : '-', sx, sy, 70 + ring * 150, 170 + ring * 80, 160 + ring * 75, 90 + ring * 165); continue; }
      const reach = y > trail.y0 - 4 && y < trail.y1 ? Math.abs(x - trail.at(y)) : 99;
      if (reach < 21 && reach > 5) { // Bits drift beside the current: ones where the koi has been, zeros where it hasn't.
        const passed = y < guideKoi.spine[0][1], near = 1 - (reach - 5) / 16;
        if (kind < .3 + near * .45 && noise(x / 5, y / 9 - t * .8, 45) > .4) put(passed ? '1' : '0', sx, sy, passed ? 150 : 50, passed ? 245 : 130, passed ? 215 : 120, (passed ? 95 : 70) + near * (passed ? 150 : 70));
        continue;
      }
      if (y < pond.open) wave -= .09;
      if (wave > .62) put(wave > .74 ? '~' : wave > .68 ? '-' : '.', sx, sy, 40 + warm * 80, 125 + warm * 50, 120 + warm * 20, 60 + (wave - .62) * 600);
    }
  }
}

// The moon is a reflection, so all of it is characters and all of it moves:
// each row slides on the same slow swell, more when a ripple passes.
function drawMoon(top, t) {
  if (moon.y + moon.r < top) return;
  for (let row = -Math.ceil(moon.r / 5); row * 5 <= moon.r; row++) {
    const y = row * 5, half = Math.sqrt(Math.max(0, moon.r * moon.r - y * y));
    if (half < moon.r * .3) continue; // No stray character at the poles.
    const slide = Math.round(Math.sin(y * .16 - t * 1.5) * 2.4 + Math.sin(y * .37 + t * .9) * 1.1);
    for (let x = -Math.floor(half / CELL_W) * CELL_W; x <= half; x += CELL_W) {
      const shade = moonShade(x / moon.r, y / moon.r), glint = noise((x + slide) / 9, y / 6 - t * .5, 41);
      const v = clamp((shade - .5) * 1.85 + (glint - .5) * .3, 0, .99);
      put(MOON_RAMP[2 + Math.floor(v * 8)], moon.x + x + slide - 1, moon.y + y - top - 2, 120 + v * 135, 175 + v * 75, 165 + v * 65, 255);
    }
  }
}

/* ---------------------------------------------------------------- the campfire: heat rises through a grid of characters */
const FIRE_W = 17, FIRE_H = 20, heat = new Float32Array(FIRE_W * (FIRE_H + 1));
function burn() {
  for (let x = 0; x < FIRE_W; x++) heat[FIRE_H * FIRE_W + x] = Math.min(1, Math.max(0, 1.25 - Math.abs(x - 8) / 6.4)) * (.8 + Math.random() * .4);
  for (let y = 0; y < FIRE_H; y++) for (let x = 0; x < FIRE_W; x++) {
    const from = clamp(x + Math.floor(Math.random() * 3) - 1, 0, FIRE_W - 1);
    heat[y * FIRE_W + x] = Math.max(0, heat[(y + 1) * FIRE_W + from] - Math.random() * (.075 + Math.abs(x - 8) * .011));
  }
}
for (let i = 0; i < 40; i++) burn();
function drawFireCharacters(top) {
  for (let y = 0; y < FIRE_H; y++) for (let x = 0; x < FIRE_W; x++) {
    const v = heat[y * FIRE_W + x];
    if (v < .09) continue;
    put(".':^*+%#@@"[Math.min(9, Math.floor(v * 10))], fire.x - FIRE_W * 2 + x * CELL_W, fire.y - top - FIRE_H * 5 + y * 5 + 1, 150 + v * 190, 30 + v * 215, 20 + Math.max(0, v - .55) * 330, 255);
  }
}
function ringStones(front, top) {
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2 + .1;
    if ((Math.sin(a) > 0) === front) flatStone(ctx, fire.x + Math.cos(a) * 36, fire.y - top + 2 + Math.sin(a) * 11, 5, 3.4, front);
  }
}
function log(x, y, w) {
  ctx.fillStyle = '#2a170c'; ctx.fillRect(x, y + 3, w, 2);
  ctx.fillStyle = '#5a3418'; ctx.fillRect(x, y, w, 3);
  ctx.fillStyle = '#b8732f'; ctx.fillRect(x + 2, y, w - 4, 1);
  ctx.fillStyle = '#e0a458'; ctx.fillRect(x, y + 1, 2, 2); ctx.fillRect(x + w - 2, y + 1, 2, 2);
}
function drawHearth(top) {
  const y = fire.y - top;
  log(fire.x - 23, y + 1, 30); log(fire.x - 6, y + 4, 30); log(fire.x - 14, y - 2, 28);
  ringStones(true, top);
}

/* ---------------------------------------------------------------- each frame */
let clock = 0, last = 0, paused = calm.matches, pointer = null, ripples = [], scheduled = false, lastWake = 0;

function travel(dt) {
  const eye = (scrollY + innerHeight * .56) / PX, ease = dt ? 1 - Math.exp(-dt * 5) : 1;
  const head = guideKoi.spine[0], goal = clamp(eye, trail.y0 + 26, trail.y1), y = head[1] + (goal - head[1]) * ease;
  head[0] = trail.at(y) + Math.sin(clock * 1.7) * 1.2;
  head[1] = y;
  if (!dt || Math.abs(guideKoi.spine[1][1] - y) > 60) guideKoi.spine.forEach((p, i) => { p[1] = y - i * LINK; p[0] = trail.at(p[1]); });
  else follow(guideKoi.spine);
}

function draw(dt) {
  const t = clock, view = Math.floor(scrollY / PX), top = clamp(view - MARGIN, 0, Math.max(0, H - life.height));
  bakeNear(dt > 0);
  travel(dt);
  if (dt) {
    for (const koi of school) if (Math.abs(koi.homeY - view - innerHeight / PX / 2) < 260) swim(koi, t, dt);
    burn();
    // The koi leaves rings as it goes, and now and then something touches the water.
    if (t - lastWake > 1.5) {
      lastWake = t;
      ripples.push({ x: guideKoi.spine[0][0], y: guideKoi.spine[0][1], t, life: 1.5 });
      if (Math.random() > .4) ripples.push({ x: Math.random() * W, y: view + Math.random() * innerHeight / PX, t, life: 2.4 });
    }
  }
  ripples = ripples.filter(r => t - r.t < r.life);

  const seen = (y, reach) => y > top - reach && y < top + life.height + reach;
  const flicker = .92 + Math.sin(t * 9) * .04 + Math.sin(t * 23) * .04;
  const lights = [];
  if (seen(fire.y, 130)) lights.push({ x: fire.x, y: fire.y - 14, r: 120, power: 1.15 * flicker });
  if (pointer) lights.push({ x: pointer.x, y: pointer.y, r: 34, power: .7 });

  life.style.top = `${top * PX}px`;
  drawCharacters(top, t, lights);
  drawMoon(top, t);
  if (seen(fire.y, 110)) drawFireCharacters(top);
  ctx.clearRect(0, 0, life.width, life.height);
  ctx.putImageData(frame, 0, 0);

  if (seen(fire.y, 40)) { ctx.globalCompositeOperation = 'destination-over'; ringStones(false, top); ctx.globalCompositeOperation = 'source-over'; }
  if (seen(moon.y, moon.r * 2)) glow(moon.x, moon.y - top, moon.r * 2.1, PALE, .5);
  // The stretch of current the koi has swum is lit, with pulses running after it.
  const reached = guideKoi.spine[0][1];
  for (let y = Math.max(Math.ceil(trail.y0), top); y < Math.min(reached, top + life.height); y++) {
    if (reached < trail.y0 + 28) break;
    const x = Math.round(trail.at(y)), pulse = ((y - t * 34) % 46 + 46) % 46;
    ctx.fillStyle = pulse > 40 ? '#f4fff8' : pulse > 30 ? '#a9f5dc' : '#3fbfa0';
    ctx.fillRect(x - 1, y - top, 3, 1);
    if (y % 9 === 0) glow(x, y - top, narrow ? 11 : 20, COOL, .34);
  }
  for (const { x, y, spot } of trail.stops) if (seen(y, 60)) {
    const lit = reached >= y - 6;
    ctx.fillStyle = lit ? '#dcfff2' : '#1f706d'; ctx.fillRect(Math.round(x) - 3, Math.round(y) - top - 3, 7, 7);
    ctx.fillStyle = lit ? '#3fbfa0' : '#04141a'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - top - 1, 3, 3);
    if (lit) { glow(x, y - top, narrow ? 18 : 30, COOL, .8); if (!narrow) { ctx.fillStyle = '#a9f5dc'; ctx.fillRect(Math.round(Math.min(x + spot.away * -3, spot.x + spot.away * 26)), Math.round(y) - top, 23, 1); glow(spot.x, spot.y - top, 58, COOL, .75); } }
  }
  for (const koi of school) drawKoi(koi, top, t);
  if (seen(reached, 40)) { glow(guideKoi.spine[4][0], guideKoi.spine[4][1] - top, 34, WARM, .6); drawKoi(guideKoi, top, t); }

  if (seen(fire.y, 130)) { drawHearth(top); glow(fire.x, fire.y - top - 20, 105, WARM, .62 * flicker); }
}

function tick(now) {
  scheduled = false;
  if (document.hidden) return;
  if (paused) draw(0);
  else {
    schedule();
    if (now - last < 30) return; // About 30 frames a second is plenty for pixels this size.
    const dt = Math.min(.08, (now - last) / 1000);
    last = now; clock += dt;
    draw(dt);
  }
}
function schedule() { if (!scheduled) { scheduled = true; requestAnimationFrame(tick); } }

/* ---------------------------------------------------------------- page controls */
function setPaused(value) {
  paused = value;
  motionButton.textContent = paused ? 'Play' : 'Pause';
  motionButton.setAttribute('aria-pressed', String(paused));
  motionButton.setAttribute('aria-label', paused ? 'Play background motion' : 'Pause background motion');
  schedule();
}
motionButton.addEventListener('click', () => setPaused(!paused));
calm.addEventListener('change', () => setPaused(calm.matches));

const links = [...document.querySelectorAll('.bar nav a')], sections = links.map(link => $(link.hash));
function markSection() {
  let here = -1;
  sections.forEach((section, i) => { if (section.getBoundingClientRect().top < innerHeight * .4) here = i; });
  if (scrollY + innerHeight > document.documentElement.scrollHeight - 80) here = sections.length - 1;
  links.forEach((link, i) => i === here ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current'));
}
addEventListener('scroll', () => { markSection(); schedule(); }, { passive: true });
addEventListener('visibilitychange', schedule);

let lastRipple = 0;
addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || paused) return;
  pointer = { x: (event.clientX - originX) / PX, y: (event.clientY + scrollY) / PX };
  if (clock - lastRipple > .3) { lastRipple = clock; ripples.push({ ...pointer, t: clock, life: .9 }); }
}, { passive: true });
addEventListener('pointerdown', event => {
  if (!paused) ripples.push({ x: (event.clientX - originX) / PX, y: (event.clientY + scrollY) / PX, t: clock, life: 2.6 });
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

// The path is laid from the page, so it is laid again whenever the page changes shape.
let settling = 0;
new ResizeObserver(() => {
  clearTimeout(settling);
  settling = setTimeout(() => { survey(); markSection(); schedule(); }, 60);
}).observe(document.body);
survey();
markSection();
setPaused(paused);
}
