// The world behind the page, painted in chunky pixels (one is PX screen pixels).
// The ground is baked once into tiles as you reach them. One small canvas over it
// redraws everything that moves: ASCII grass and water, koi, lanterns and the fire.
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
const WATER = ['#081030', '#0c1a47', '#123062', '#1b477a', '#286690', '#4a93ab'].map(c => pack(rgb(c)));
const LAND = ['#060a14', '#080f1b', '#0b1624', '#0f1d2c'].map(c => pack(rgb(c)));
const RIM = pack(rgb('#b4dcf0')), MOON = [185, 208, 245];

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
let W = 0, H = 0, narrow = false, ponds = [], trails = {}, quiet = [], moon = null, fire = null, traces = [], pads = [], tiles = [];
let originX = 0;

// Box of an element in world pixels.
function box(element) {
  const r = element.getBoundingClientRect();
  return { x: (r.left - originX) / PX, y: (r.top + scrollY) / PX, w: r.width / PX, h: r.height / PX };
}

// How far inside the water a spot is; negative on land.
function depth(x, y) {
  let best = -99;
  for (const p of ponds) {
    if (y < p.y0 - 30 || y > p.y1 + 30) continue;
    const r = p.r, qx = Math.max(p.x0 + r - x, x - p.x1 + r), qy = Math.max(p.y0 + r - y, y - p.y1 + r);
    best = Math.max(best, qx > 0 && qy > 0 ? r - Math.hypot(qx, qy) : r - Math.max(qx, qy));
  }
  if (best < -20 || best > 60) return best;
  return best + ((noise(x / 21, y / 21, 3) - .5) * 15 + (noise(x / 6, y / 6, 4) - .5) * 4) * (narrow ? .4 : 1);
}

// A trail gives its x at any y, so whoever travels it only needs to know how far down it is.
function makeTrail(points, square) {
  const at = y => {
    if (y <= points[0].y) return points[0].x;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (y > b.y) continue;
      const gap = b.y - a.y, dx = b.x - a.x;
      if (!square) return a.x + dx * smooth((y - a.y) / gap) + Math.sin(y / 17) * (narrow ? 1 : 2.5);
      const run = Math.min(gap, Math.abs(dx)) || 1;
      return a.x + dx * clamp((y - a.y - (gap - run) / 2) / run, 0, 1);
    }
    return points[points.length - 1].x;
  };
  return { at, y0: points[0].y, y1: points[points.length - 1].y, stops: points.filter(p => p.spot) };
}

function layTrail(list, start, end, square) {
  const points = [start];
  for (const stop of list.children) {
    const card = box(stop.querySelector('.card')), spot = box(stop.querySelector('.mark-spot'));
    if (narrow) points.push({ x: card.x / 2, y: card.y + 14, spot: { y: card.y + 14 } });
    else {
      const x = spot.x + spot.w / 2, y = spot.y + spot.h / 2, away = card.x < spot.x ? 1 : -1;
      points.push({ x: x + away * 52, y, spot: { x, y, away } });
    }
  }
  points.push(end);
  return makeTrail(points, square);
}

function survey() {
  const page = document.body.getBoundingClientRect();
  originX = page.left;
  W = Math.ceil(page.width / PX); H = Math.ceil(page.height / PX);
  narrow = innerWidth <= 960;
  const hero = box($('#top')), projects = box($('#projects')), contact = box($('#contact'));
  const inset = narrow ? 3 : Math.max(10, W * .035);
  const lakeTop = projects.y + (narrow ? 8 : 34);
  ponds = [
    { x0: inset, x1: W - inset, y0: narrow ? 20 : 26, y1: hero.y + hero.h - 14, r: narrow ? 26 : 60 },
    { x0: inset, x1: W - inset, y0: lakeTop, y1: contact.y - 26, r: narrow ? 26 : 60 }
  ];
  const gutter = narrow ? box($('.stop .card')).x / 2 : W / 2;
  const below = selector => { const b = box($(selector)); return b.y + b.h + 7; };
  trails = {
    stones: layTrail($('[data-path=stones]'), { x: gutter, y: narrow ? ponds[0].y1 + 6 : below('#experience .head') }, { x: gutter, y: lakeTop - 3 }, false),
    current: layTrail($('[data-path=current]'), { x: gutter, y: narrow ? lakeTop + 8 : below('#projects .head') }, { x: gutter, y: box($('#beyond-work')).y + 34 }, true)
  };
  quiet = [...document.querySelectorAll('[data-quiet], .card')].map(box);
  const f = box($('#fire'));
  fire = { x: Math.round(f.x + f.w / 2), y: Math.round(f.y + f.h - 14) };
  moon = narrow
    ? { x: W * .7, y: Math.min(hero.h * .27, 78), r: Math.min(W * .24, 44) }
    : { x: W * .755, y: hero.h * .43, r: Math.min(W * .15, hero.h * .27) };
  moon.x = Math.round(moon.x); moon.y = Math.round(moon.y); moon.r = Math.round(moon.r);

  // Faint circuit lines on the pond floor, and lily pads by the shore.
  traces = []; pads = [];
  const moonClear = (x, y, reach) => Math.hypot(x - moon.x, y - moon.y) > moon.r + reach;
  const clear = (x, y, reach) => moonClear(x, y, reach) && !quiet.some(q => x > q.x - reach && x < q.x + q.w + reach && y > q.y - reach && y < q.y + q.h + reach);
  ponds.forEach((pond, n) => {
    for (let y = pond.y0 + 30, i = 0; y < pond.y1 - 50; y += narrow ? 60 : 34, i++) {
      const side = i % 2 ? 1 : -1, turn = 10 + hash(i, n, 5) * 22, first = 14 + hash(i, n, 6) * 40, last = 10 + hash(i, n, 7) * 34;
      const x = Math.round(side < 0 ? pond.x0 + 20 + hash(i, n, 8) * W * .16 : pond.x1 - 20 - hash(i, n, 8) * W * .16), top = Math.round(y);
      const line = [[x, top], [x - side * first, top], [x - side * (first + turn), top + turn], [x - side * (first + turn + last), top + turn]].map(p => p.map(Math.round));
      if (line.every(([a, b]) => clear(a, b, 4)) && clear((line[1][0] + line[2][0]) / 2, top + turn / 2, 4)) traces.push(line);
      const pad = { x: Math.round(side < 0 ? pond.x0 + 12 + hash(i, n, 10) * 14 : pond.x1 - 12 - hash(i, n, 10) * 14), y: top + 16, r: 6 + Math.round(hash(i, n, 11) * 6), turn: hash(i, n, 12) * 6.28, bloom: hash(i, n, 13) > .5 };
      if (hash(i, n, 9) > .45 && clear(pad.x, pad.y, pad.r + 2)) pads.push(pad);
    }
  });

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
  ellipse(g, x + 1, y + 2, r, r * .72, '#060d28');
  ellipse(g, x, y, r, r * .72, (nx, ny, d, px, py) => {
    const a = Math.atan2(ny, nx), away = Math.abs(((a - turn + 9.42) % 6.28) - 3.14);
    if (away < .3 && d > .03) return null;
    return d > .8 ? (ny < 0 ? '#2f7f78' : '#0e2a3c') : bayer(px, py) > .8 && Math.sin(a * 6) > 0 ? '#1c5759' : '#143f4c';
  });
  if (bloom) { ellipse(g, x + r * .4, y - 2, 3, 2.4, '#8a5aa8'); ellipse(g, x + r * .4, y - 2.6, 2, 1.4, '#f2a6cc'); g.fillStyle = '#ffe0a8'; g.fillRect(Math.round(x + r * .4), Math.round(y - 3), 1, 1); }
}
function moonShade(nx, ny) {
  let v = .97 - .16 * Math.max(0, nx * .7 + ny * .5);
  for (const [x, y, r] of [[-.32, -.28, .25], [.36, -.42, .16], [.22, .12, .2], [-.45, .3, .13], [.62, .05, .1], [-.02, -.68, .1]]) {
    const d = Math.hypot(nx - x, ny - y);
    if (d < r) v -= d > r * .78 && ny < y ? .3 : .19;
  }
  return v;
}
// 0 where the moon is solid pixels, 1 where it has come apart into characters.
const moonLoose = ny => clamp((ny + .22) / .62, 0, 1);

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
      const v = shore * shore * 3.6 + (noise(x / 44, y / 30, 5) - .3) * 2.7 + vein * (.35 + shore);
      color = WATER[clamp(Math.floor(v + dither), 0, 5)];
      const nx = (x - moon.x) / moon.r, ny = (y - moon.y) / moon.r, dist = nx * nx + ny * ny;
      if (dist <= 1 && dither > moonLoose(ny)) {
        const shade = Math.round(moonShade(nx, ny) * 9 + dither * .9 - .45) / 9;
        color = pack([222 * shade, 236 * shade, 255 * Math.min(1, shade * 1.04)].map(c => Math.min(255, c)));
      }
    }
    out[j * W + x] = color;
  }
  g.putImageData(image, 0, 0);
  g.translate(0, -top);
  const near = (y, reach) => y > top - reach && y < top + TILE + reach;

  for (const line of traces) {
    if (!near(line[0][1], 60)) continue;
    g.fillStyle = '#1d4a86';
    walk(line, (x, y) => { if (depth(x, y) > 12) g.fillRect(x, y, 1, 1); });
    for (const [x, y] of [line[0], line[3]]) if (depth(x, y) > 12) { g.fillRect(x - 1, y - 1, 3, 3); g.fillStyle = '#4a93ab'; g.fillRect(x, y, 1, 1); g.fillStyle = '#1d4a86'; }
  }
  for (const p of pads) if (near(p.y, 20)) lilyPad(g, p.x, p.y, p.r, p.turn, p.bloom);

  const { stones, current } = trails;
  for (let y = stones.y0, i = 0; y <= stones.y1; y += narrow ? 8 : 10, i++) {
    if (near(y, 12)) flatStone(g, Math.round(stones.at(y) + (i % 2 ? 2 : -2) * (narrow ? .5 : 1)), Math.round(y), narrow ? 4 : 7 + (i % 3), narrow ? 2.6 : 3.8);
  }
  for (let y = Math.floor(Math.max(current.y0, top - 2)); y <= Math.min(current.y1, top + TILE + 2); y++) {
    const x = Math.round(current.at(y));
    g.fillStyle = '#286690'; g.fillRect(x - 3, y, 7, 1);
    g.fillStyle = '#0a1233'; g.fillRect(x - 2, y, 5, 1);
  }
  if (!narrow) {
    for (const { spot, x } of stones.stops) if (near(spot.y, 40)) {
      for (let i = 1; i < 3; i++) flatStone(g, Math.round(spot.x + (x - spot.x) * (.42 + i * .19)), Math.round(spot.y + (i % 2)), 4, 3);
      flatStone(g, spot.x, spot.y + 5, 21, 13);
    }
    for (const { spot, x } of current.stops) if (near(spot.y, 40)) {
      const left = Math.round(Math.min(x, spot.x)), wide = Math.round(Math.abs(x - spot.x)), y = Math.round(spot.y);
      g.fillStyle = '#286690'; g.fillRect(left, y - 1, wide, 3);
      g.fillStyle = '#6fc3c9'; g.fillRect(left, y, wide, 1);
      lilyPad(g, spot.x, spot.y + 4, 21, spot.away > 0 ? 2.4 : .7, false);
    }
  }
  ground.append(tile);
  tiles[index] = tile;
}

// Every pixel along a polyline whose parts are straight or at 45 degrees.
function walk(points, visit) {
  let n = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) || 1;
    for (let s = 0; s < steps; s++) visit(Math.round(ax + (bx - ax) * s / steps), Math.round(ay + (by - ay) * s / steps), n++);
  }
  return n;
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
  const [first, lake] = ponds;
  school = [[moon.x - moon.r * .9, moon.y + moon.r * .75, 0], [moon.x + moon.r * .7, moon.y + moon.r * 1.05, 1], [W * .55, first.y0 + (first.y1 - first.y0) * .16, 2]].map(([x, y, c]) => makeKoi(x, y, c, c * 2));
  for (let y = lake.y0 + 60, i = 0; y < lake.y1 - 30; y += narrow ? 190 : 120, i++) school.push(makeKoi(W * (i % 2 ? .8 : .2), y, i + 1, i));
  const y = trails.current.y0;
  guideKoi = makeKoi(trails.current.at(y), y, 0);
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
  for (let i = 0; i < n; i++) disc(p[i].x + 3, p[i].y + 4, BODY[i], '#040822');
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

/* ---------------------------------------------------------------- sprites */
const PALETTE = { h: '#5a3418', s: '#f2c9a0', e: '#10122a', c: '#4a6fc4', C: '#2c4688', p: '#1b2543', b: '#0b0f19', K: '#7286b8', k: '#2c3860', y: '#ffe0a8', o: '#f0b060', d: '#1b2543' };
const LAMP = ['...K...', '..kkk..', '.kkkkk.', '..oyo..', '..yyy..', '..oyo..', '.kkkkk.', '...k...', '...k...', '...k...', '...k...', '..kkk..'];
const WALKER = {
  down: ['..hhhh..', '.hhhhhh.', '.hsssss.', '.sesses.', '..ssss..', '.cccccc.', 'ccccccCs', 's.cccC..', '..pppp..'],
  up: ['..hhhh..', '.hhhhhh.', '.hhhhhh.', '.hhhhhh.', '..ssss..', '.CccccC.', 'CccccccC', 's.cccC.s', '..pppp..'],
  still: ['..p..p..', '..b..b..'], left: ['..p..p..', '..b.....'], right: ['..p..p..', '.....b..']
};
function stamp(rows, x, y, dark) {
  rows.forEach((row, j) => [...row].forEach((mark, i) => {
    if (mark === '.') return;
    ctx.fillStyle = dark && 'yo'.includes(mark) ? PALETTE.d : PALETTE[mark];
    ctx.fillRect(Math.round(x) + i, Math.round(y) + j, 1, 1);
  }));
}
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
const WARM = '240,160,80', COOL = '111,195,201', PALE = '160,195,255';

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
        } else if (kind > .95) put('*', sx, sy, 106 + warm * 150, 74 + warm * 110, 140 + warm * 50, 215);
        else {
          const char = kind > .5 ? (wind > .75 ? '/' : wind < -.75 ? '\\' : '|') : kind > .32 ? '"' : kind > .2 ? ';' : kind > .1 ? "'" : ',';
          put(char, sx, sy, 26 + warm * 214 + kind * 10, 58 + warm * 122 + kind * 26, 68 + warm * 16, 225);
        }
        continue;
      }
      const nx = (x - moon.x) / moon.r, ny = (y - moon.y) / moon.r;
      if (nx * nx + ny * ny < 1) {
        const loose = moonLoose(ny);
        if (loose < .12) continue;
        const drift = Math.sin(y * .5 + t * 1.6 + nx * 2) * loose;
        const v = clamp(moonShade(nx + drift * .06, ny) + noise(x / 7, y / 7 - t * .6, 41) * .35 - .3 - loose * .12, 0, .99);
        const lit = .55 + v * .6;
        put(MOON_RAMP[Math.floor(v * 10)], sx + Math.round(drift), sy, MOON[0] * lit + 30, MOON[1] * lit + 20, 255, 255 * Math.min(1, loose * 2.2));
        continue;
      }
      // Moonlight on the water below it, thinning out as it goes.
      const trail = (y - moon.y) / moon.r - .85;
      if (trail > 0 && trail < 1.5 && Math.abs(nx) < .75 - trail * .42 && noise(x / 11 + 9, y / 3 - t * .7, 42) > .36 + trail * .24) {
        put(kind > .5 ? '=' : '~', sx, sy, 130, 170, 235, 215 - trail * 105);
        continue;
      }
      let wave = noise(x / 17 + t * .12, y / 9 - t * .18, 43) * .62 + noise(x / 7 - t * .2, y / 5, 44) * .38, ring = 0;
      for (const r of ripples) {
        const age = t - r.t, d = Math.hypot(x - r.x, (y - r.y) * 1.25);
        ring = Math.max(ring, (1 - Math.abs(d - age * 26) / 5) * (1 - age / r.life));
      }
      if (ring > .1) { put(ring > .55 ? '=' : ring > .3 ? '~' : '-', sx, sy, 90 + ring * 150, 170 + ring * 75, 215 + ring * 40, 90 + ring * 165); continue; }
      const c = trails.current, reach = y > c.y0 && y < c.y1 ? Math.abs(x - c.at(y)) : 99;
      if (reach < 15 && reach > 5 && kind > .5) { // Bits drift beside the current: koi are ones, still water is zero.
        const passed = y < guideKoi.spine[0][1];
        if (noise(x / 5, y / 9 - t * .8, 45) > .42) put(passed ? '1' : '0', sx, sy, passed ? 125 : 45, passed ? 225 : 105, passed ? 225 : 150, passed ? 210 : 120);
        continue;
      }
      if (wave > .6) put(wave > .74 ? '~' : wave > .67 ? '-' : '.', sx, sy, 45 + warm * 80, 105 + warm * 60, 160 + warm * 30, 70 + (wave - .6) * 700);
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
let clock = 0, last = 0, paused = calm.matches, walkerY = -1, stride = 0, facing = 'down', pointer = null, ripples = [], scheduled = false;

function travel(dt) {
  const eye = (scrollY + innerHeight * .56) / PX, ease = dt ? 1 - Math.exp(-dt * 5) : 1;
  const { stones, current } = trails;
  const want = clamp(eye, stones.y0, stones.y1);
  if (walkerY < 0 || Math.abs(want - walkerY) > 400) walkerY = want;
  const step = (want - walkerY) * ease;
  walkerY = clamp(walkerY + step, stones.y0, stones.y1); stride += Math.abs(step);
  if (Math.abs(step) > .15) facing = step > 0 ? 'down' : 'up';
  const head = guideKoi.spine[0], goal = clamp(eye, current.y0 + 26, current.y1), y = head[1] + (goal - head[1]) * ease;
  head[0] = current.at(y) + Math.sin(clock * 1.7) * 1.2;
  head[1] = y;
  if (!dt || Math.abs(guideKoi.spine[1][1] - y) > 60) guideKoi.spine.forEach((p, i) => { p[1] = y - i * LINK; p[0] = current.at(p[1]); });
  else follow(guideKoi.spine);
}

function draw(dt) {
  const t = clock, view = Math.floor(scrollY / PX), top = clamp(view - MARGIN, 0, Math.max(0, H - life.height));
  bakeNear(dt > 0);
  travel(dt);
  if (dt) {
    for (const koi of school) if (Math.abs(koi.homeY - view - innerHeight / PX / 2) < 260) swim(koi, t, dt);
    burn();
  }
  ripples = ripples.filter(r => t - r.t < r.life);

  const { stones, current } = trails, seen = (y, reach) => y > top - reach && y < top + life.height + reach;
  const flicker = .92 + Math.sin(t * 9) * .04 + Math.sin(t * 23) * .04, wx = stones.at(walkerY);
  const lamps = stones.stops.map(({ x, y, spot }) => ({ x: narrow ? x + 3 : x + spot.away * 13, y: y - 6, lit: walkerY >= y - 14 })).filter(l => seen(l.y, 60));
  const small = narrow ? .62 : 1, lights = [];
  if (seen(walkerY, 70)) lights.push({ x: wx, y: walkerY, r: 62 * small, power: flicker });
  for (const l of lamps) if (l.lit) lights.push({ x: l.x, y: l.y, r: 56 * small, power: .95 });
  if (seen(fire.y, 130)) lights.push({ x: fire.x, y: fire.y - 14, r: 120, power: 1.15 * flicker });
  if (pointer) lights.push({ x: pointer.x, y: pointer.y, r: 34, power: .7 });

  life.style.top = `${top * PX}px`;
  drawCharacters(top, t, lights);
  if (seen(fire.y, 110)) drawFireCharacters(top);
  ctx.clearRect(0, 0, life.width, life.height);
  ctx.putImageData(frame, 0, 0);

  if (seen(fire.y, 40)) { ctx.globalCompositeOperation = 'destination-over'; ringStones(false, top); ctx.globalCompositeOperation = 'source-over'; }
  if (seen(moon.y, moon.r * 2)) glow(moon.x, moon.y - top - moon.r * .2, moon.r * 1.9, PALE, .42);
  // Stones already walked stay warm.
  for (let y = stones.y0; y <= walkerY; y += narrow ? 8 : 10) if (seen(y, 8)) glow(stones.at(y), y - top, narrow ? 8 : 15, WARM, .3);
  // The stretch of current the koi has swum is lit, with pulses running after it.
  const reached = guideKoi.spine[0][1];
  for (let y = Math.max(Math.ceil(current.y0), top); y < Math.min(reached, top + life.height); y++) {
    if (reached < current.y0 + 28) break;
    const x = Math.round(current.at(y)), pulse = ((y - t * 34) % 46 + 46) % 46;
    ctx.fillStyle = pulse > 40 ? '#f2ffff' : pulse > 30 ? '#a8ecec' : '#4fb0bd';
    ctx.fillRect(x - 1, y - top, 3, 1);
    if (y % 9 === 0) glow(x, y - top, narrow ? 11 : 20, COOL, .34);
  }
  for (const { x, y, spot } of current.stops) if (seen(y, 60)) {
    const lit = reached >= y - 6;
    ctx.fillStyle = lit ? '#d3ffff' : '#286690'; ctx.fillRect(Math.round(x) - 3, Math.round(y) - top - 3, 7, 7);
    ctx.fillStyle = lit ? '#6fc3c9' : '#0a1233'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - top - 1, 3, 3);
    if (lit) { glow(x, y - top, narrow ? 18 : 30, COOL, .8); if (!narrow) glow(spot.x, spot.y - top, 48, COOL, .6); }
  }
  traces.forEach((line, i) => {
    if (!seen(line[0][1], 40)) return;
    const length = walk(line, () => {}), at = Math.floor((t * 22 + i * 37) % (length * 3));
    walk(line, (x, y, n) => { if (n <= at && n > at - 5 && depth(x, y) > 12) { ctx.fillStyle = n === at ? '#e8ffff' : '#6fc3c9'; ctx.fillRect(x, y - top, 1, 1); if (n === at) glow(x, y - top, 8, COOL, .7); } });
  });

  for (const koi of school) drawKoi(koi, top, t);
  if (seen(reached, 40) && (scrollY + innerHeight * .7) / PX > current.y0) { glow(guideKoi.spine[4][0], guideKoi.spine[4][1] - top, 34, WARM, .6); drawKoi(guideKoi, top, t); }

  for (const l of lamps) {
    stamp(LAMP, l.x - 3, l.y - top - 6, !l.lit);
    if (l.lit) glow(l.x, l.y - top - 2, 40 * small, WARM, .75 * flicker);
  }
  if (!narrow) for (const { y, spot } of stones.stops) if (walkerY >= y - 14 && seen(y, 60)) glow(spot.x, spot.y - top, 50, WARM, .5);
  if (seen(fire.y, 130)) { drawHearth(top); glow(fire.x, fire.y - top - 20, 105, WARM, .62 * flicker); }
  if (seen(walkerY, 70)) {
    const legs = Math.abs(clamp((scrollY + innerHeight * .56) / PX, stones.y0, stones.y1) - walkerY) > 1 ? (Math.floor(stride / 4) % 2 ? WALKER.left : WALKER.right) : WALKER.still;
    const y = walkerY - top - 10;
    stamp([...WALKER[facing], ...legs], wx - 4, y);
    ctx.fillStyle = PALETTE.k; ctx.fillRect(Math.round(wx) + 4, Math.round(y) + 7, 1, 2);
    ctx.fillStyle = PALETTE.o; ctx.fillRect(Math.round(wx) + 3, Math.round(y) + 9, 3, 3);
    ctx.fillStyle = PALETTE.y; ctx.fillRect(Math.round(wx) + 4, Math.round(y) + 9, 1, 2);
    glow(wx + 4, y + 10, 46 * small, WARM, flicker);
  }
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
