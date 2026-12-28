// The circuit board behind the page, painted in chunky pixels (one is PX screen pixels).
// The board is baked once into tiles as you reach them. One small canvas over it
// redraws everything that moves: the charge, the bits beside it, chips and the sign.
// The page itself is plain HTML and reads fine without any of this.
{
'use strict';
const PX = 3, TILE = 128, MARGIN = 80;
const $ = selector => document.querySelector(selector), $$ = selector => [...document.querySelectorAll(selector)];
const ground = $('#ground'), life = $('#life'), motionButton = $('#motion');
const ctx = life.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------------------------------------------------------------- numbers */
const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const smooth = v => v * v * (3 - 2 * v);
const mix = (a, b, k) => a + (b - a) * k;
function hash(x, y, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + seed * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
  return mix(mix(hash(ix, iy, seed), hash(ix + 1, iy, seed), fx), mix(hash(ix, iy + 1, seed), hash(ix + 1, iy + 1, seed), fx), fy);
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16;
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const pack = ([r, g, b], a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;

/* ---------------------------------------------------------------- characters: a 3 by 5 pixel font */
const GLYPHS = Object.fromEntries(Object.entries({
  '0': '010101101101010', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001',
  '5': '111100110001110', '6': '011100111101010', '7': '111001010010010', '8': '010101010101010', '9': '010101011001110',
  R: '110101110101101', C: '011100100100011', U: '101101101101111'
}).map(([c, bits]) => [c, [...bits].flatMap((b, i) => b === '1' ? [[i % 3, Math.floor(i / 3)]] : [])]));

// Characters are written into a buffer and laid over the picture with flush().
const sheet = document.createElement('canvas'), sheetCtx = sheet.getContext('2d');
let ink, frame, view = { w: 0, h: 0 };
function sizeLife(w, h) {
  view = { w, h }; sheet.width = life.width = w; sheet.height = life.height = h;
  life.style.width = w * PX + 'px'; life.style.height = h * PX + 'px';
  frame = sheetCtx.createImageData(w, h); ink = new Uint32Array(frame.data.buffer);
}
function put(char, x, y, r, g, b, a = 255) {
  if (x < -3 || y < -5 || x >= view.w || y >= view.h || a < 4) return;
  const color = pack([Math.min(255, r), Math.min(255, g), Math.min(255, b)], Math.min(255, a));
  x = Math.round(x); y = Math.round(y);
  for (const [i, j] of GLYPHS[char]) { const px = x + i, py = y + j; if (px >= 0 && px < view.w && py >= 0 && py < view.h) ink[py * view.w + px] = color; }
}
function flush() { sheetCtx.putImageData(frame, 0, 0); ctx.drawImage(sheet, 0, 0); ink.fill(0); }

const halos = {};
function glow(x, y, r, color, alpha, ry = r) {
  const halo = halos[color] ||= (() => {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128;
    const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    f.addColorStop(0, `rgba(${color},.75)`); f.addColorStop(.3, `rgba(${color},.26)`); f.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = f; g.fillRect(0, 0, 128, 128); return c;
  })();
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(halo, Math.round(x - r), Math.round(y - ry), r * 2, ry * 2);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
}
const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
function disc(g, x, y, r, c) {
  g.fillStyle = c;
  for (let j = Math.ceil(-r); j <= r; j++) { const h = Math.round(Math.sqrt(Math.max(0, r * r - j * j))); g.fillRect(Math.round(x) - h, Math.round(y) + j, h * 2 + 1, 1); }
}

/* ---------------------------------------------------------------- the lay of the board, in drawn pixels from the top left of the page */
let W = 0, H = 0, narrow = false, originX = 0, tiles = [];
const GOLD = '255,196,92', HOT = '255,120,205';
let quiet = [], cpu, chips = [], bus = [], keys = [], total = 1, head = 0, wires = [], parts = [], panel, words, LINES;
const BOARD = ['#150a24', '#1b0e2e', '#221239'].map(c => pack(rgb(c)));
const clear = (x, y, m = 4) => !quiet.some(q => x > q.x - m && x < q.x + q.w + m && y > q.y - m && y < q.y + q.h + m);
const box = el => { const r = el.getBoundingClientRect(); return { x: (r.left - originX) / PX, y: (r.top + scrollY) / PX, w: r.width / PX, h: r.height / PX }; };
const mid = b => ({ x: Math.round(b.x + b.w / 2), y: Math.round(b.y + b.h / 2) });

// A route is corner points; corners are cut at 45 degrees, as on a real board.
function raster(points, cut = 9) {
  const p = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lb = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(cut, la / 2, lb / 2);
    if (!la || !lb) continue;
    p.push([b[0] - (b[0] - a[0]) / la * k, b[1] - (b[1] - a[1]) / la * k], [b[0] + (c[0] - b[0]) / lb * k, b[1] + (c[1] - b[1]) / lb * k]);
  }
  p.push(points[points.length - 1]);
  const out = []; let s = 0;
  for (let i = 1; i < p.length; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))), len = Math.hypot(x1 - x0, y1 - y0);
    for (let k = 0; k < n; k++) out.push([Math.round(mix(x0, x1, k / n)), Math.round(mix(y0, y1, k / n)), s + len * k / n]);
    s += len;
  }
  out.reach = s; return out;
}

function survey() {
  narrow = innerWidth <= 960;
  originX = document.body.getBoundingClientRect().left;
  W = Math.ceil(document.body.clientWidth / PX); H = Math.ceil(document.body.getBoundingClientRect().height / PX);
  sizeLife(W, Math.min(H, Math.ceil(innerHeight / PX) + MARGIN * 2));
  tiles.forEach(tile => tile?.remove()); tiles = [];
  quiet = [...$$('[data-quiet], .card')].map(box);
  const hero = box($('#top')); LINES = narrow ? 3 : 5;
  const nameTop = box($('.name')).y, S = narrow ? clamp((nameTop - 52) / 2, 14, 34) : Math.min(58, W * .13);
  cpu = { x: Math.round(W * (narrow ? .5 : .76)), y: Math.round(narrow ? 31 + S : hero.h * .47), s: Math.round(S) };
  chips = $$('.stop').map(el => ({ el, ...mid(box(el.querySelector('.mark-spot'))), s: narrow ? 22 : 34 }));
  const end = mid(box($('#sign')));
  panel = { x: end.x, y: end.y, cols: narrow ? 33 : 44, rows: 15 };
  // The bus: down the gutter on a phone, back and forth between chips on a desktop.
  bus = []; keys = [];
  const gut = narrow ? 11 : 0;
  for (let k = 0; k < LINES; k++) {
    const o = (k - (LINES - 1) / 2) * 3, route = [[cpu.x + o, cpu.y + cpu.s]];
    const over = (toX, y) => { const [fx] = route[route.length - 1], dir = Math.sign(toX + o - fx) || 1, yy = y - dir * o; route.push([fx, yy], [toX + o, yy]); };
    if (narrow) { over(gut, cpu.y + cpu.s + 11); over(panel.x, panel.y - 36); }
    else {
      let y = cpu.y + cpu.s;
      chips.forEach((c, i) => { const top = c.y - c.s; over(c.x, i ? (y + top) / 2 : Math.max(hero.h - 12, top - 40)); y = c.y + c.s; });
      over(panel.x, panel.y - 62);
    }
    route.push([panel.x + o, panel.y - 27]);
    bus.push(raster(route));
  }
  const lead = bus[(LINES - 1) / 2]; total = lead.reach;
  const sAt = c => { let best = 0, d = 1e9; for (const [x, y, s] of lead) { const e = Math.abs(y - c.y) + (narrow ? 0 : Math.abs(x - c.x)); if (e < d) { d = e; best = s; } } return best; };
  chips.forEach(c => { c.at = sAt(c) - (narrow ? 0 : c.s); });
  keys = [[cpu.y, 0], [hero.h * .75, 30], ...chips.map(c => [c.y + 6, c.at + 12]), [panel.y - 20, total]];
  // Dim routing under everything, with vias at the ends.
  wires = []; parts = [];
  for (let gy = 0; gy < H; gy += 44) for (let gx = -20; gx < W; gx += 74) {
    const r = i => hash(gx, gy, 100 + i), n = 2 + Math.floor(r(0) * 5), x = gx + r(1) * 50, y = gy + r(2) * 30, dir = r(3) > .5 ? 1 : -1, a = 14 + r(4) * 50, b = 20 + r(5) * 80;
    for (let k = 0; k < n; k++) wires.push({ y0: y - 40, y1: y + a + 110, px: raster(r(6) > .4 ? [[x + k * 3, y], [x + k * 3, y + a - dir * k * 3], [x + dir * b + k * 3, y + a - dir * k * 3], [x + dir * b + k * 3, y + a + 30 + r(7) * 40]] : [[x, y + k * 3], [x + a - k * 3, y + k * 3], [x + a - k * 3, y + 50 + k], [x + a + b, y + 50 + k * 3]]) });
    const px = Math.round(gx + r(8) * 60), py = Math.round(gy + r(9) * 34);
    const free = clear(px, py, 22) && clear(px + 24, py + 12, 14) && Math.hypot(px - cpu.x, py - cpu.y) > cpu.s * 1.9 && !chips.some(c => Math.hypot(px - c.x, py - c.y) < 66) && Math.hypot(px - panel.x, (py - panel.y) * 1.6) > 95 && !bus.some(l => l.some(([x, y], i) => i % 6 === 0 && Math.abs(x - px - 6) < 26 && Math.abs(y - py) < 18));
    if (free && r(10) > .55) parts.push({ x: px, y: py, kind: Math.floor(r(11) * 4), n: 1 + Math.floor(r(12) * 89) });
  }
  // Words for the light panel, drawn once with the page's own pixel face.
  const c = document.createElement('canvas'); c.width = 400; c.height = 15;
  const g = c.getContext('2d', { willReadFrequently: true }); g.font = "600 15px 'Pixelify Sans'"; g.fillStyle = '#fff'; g.textBaseline = 'middle';
  const text = 'LET’S BUILD SOMETHING'; g.fillText(text, 0, 8);
  words = { data: g.getImageData(0, 0, 400, 15).data, w: Math.ceil(g.measureText(text).width) + 14 };
}

/* ---------------------------------------------------------------- baking the board */
const soil = (x, y) => BOARD[clamp(Math.floor(noise(x / 46, y / 46, 91) * 2.6 + bayer(x, y) - .5), 0, 2)];
function via(g, x, y, c = '#8a6330') { rect(g, c, x - 1, y - 2, 3, 5); rect(g, c, x - 2, y - 1, 5, 3); rect(g, '#0b0514', x, y, 1, 1); }
function label(g, text, x, y, c) { g.fillStyle = c; [...text].forEach((ch, i) => { for (const [a, b] of GLYPHS[ch] || []) g.fillRect(x + i * 4 + a, y + b, 1, 1); }); }
function chip(g, { x, y, s }, pins) {
  for (let i = -s + 5; i <= s - 5; i += 5) for (const d of [-1, 1]) {
    rect(g, '#b98a3e', d < 0 ? x - s - 5 : x + s, y + i, 6, 2); rect(g, '#f0cf8a', d < 0 ? x - s - 5 : x + s, y + i, 6, 1);
    rect(g, '#b98a3e', x + i, d < 0 ? y - s - 5 : y + s, 2, 6);
  }
  rect(g, '#07030d', x - s + 2, y - s + 3, s * 2 + 1, s * 2 + 1);
  rect(g, '#0e0a16', x - s, y - s, s * 2 + 1, s * 2 + 1); rect(g, '#3b3150', x - s, y - s, s * 2 + 1, 1); rect(g, '#2a2239', x - s, y - s, 1, s * 2 + 1);
  disc(g, x - s + 5, y - s + 5, 1.6, '#3b3150');
}
function fixtures(g, a, b) {
  for (const w of wires) if (w.y1 > a && w.y0 < b) {
    g.fillStyle = '#34205280'; for (const [x, y] of w.px) if (y >= a && y < b && clear(x, y, 6)) g.fillRect(x, y, 1, 1); // Nothing runs under words.
    const e = w.px[w.px.length - 1], s = w.px[0]; for (const v of [s, e]) if (clear(v[0], v[1], 8)) { rect(g, '#46305f', v[0] - 1, v[1] - 1, 3, 3); rect(g, '#0b0514', v[0], v[1], 1, 1); }
  }
  // Traces fanning out from the processor.
  const r = cpu.s;
  if (cpu.y - r - 160 < b && cpu.y + r + 170 > a) for (let i = -r + 5, k = 0; i <= r - 5; i += 5, k++) {
    const spread = i * 1.5, far = 34 + Math.abs(i) * .7;
    for (const route of [[[cpu.x + r + 4, cpu.y + i], [cpu.x + r + far, cpu.y + i], [cpu.x + r + far + 12, cpu.y + spread * 1.4], [W + 6, cpu.y + spread * 1.4]], [[cpu.x + i, cpu.y - r - 4], [cpu.x + i, cpu.y - r - far + 14], [cpu.x + spread * 1.6, cpu.y - r - far - 6], [cpu.x + spread * 1.6, -4]], narrow ? null : [[cpu.x - r - 4, cpu.y + i], [cpu.x - r - 10 - (r - Math.abs(i)) * .5, cpu.y + i], [cpu.x - r - 22, cpu.y + spread * 1.5], [cpu.x - r - 26 - (k % 3) * 5, cpu.y + spread * 1.5]]]) if (route) {
      const px = raster(route, 6); g.fillStyle = k % 3 ? '#76511f' : '#a87a35'; for (const [x, y] of px) g.fillRect(x, y, 1, 1);
      const e = px[px.length - 1]; via(g, e[0], e[1], '#b98a3e');
    }
  }
  for (const p of parts) if (p.y > a - 20 && p.y < b + 20) {
    const { x, y } = p;
    if (p.kind === 0) { rect(g, '#8f8aa0', x, y, 3, 6); rect(g, '#8f8aa0', x + 11, y, 3, 6); rect(g, '#15101f', x + 3, y, 8, 6); rect(g, '#4a4260', x + 3, y, 8, 1); label(g, 'R' + p.n, x, y + 9, '#8d7bab'); }
    if (p.kind === 1) { rect(g, '#8f8aa0', x, y, 2, 6); rect(g, '#8f8aa0', x + 9, y, 2, 6); rect(g, '#a67c55', x + 2, y, 7, 6); rect(g, '#d0a273', x + 2, y, 7, 1); label(g, 'C' + p.n, x, y + 9, '#8d7bab'); }
    if (p.kind === 2) { disc(g, x + 8, y + 5, 7, '#07030d'); disc(g, x + 7, y + 4, 7, '#6d6780'); disc(g, x + 7, y + 4, 5.6, '#a9a4ba'); rect(g, '#3c3650', x + 2, y + 6, 11, 4); label(g, 'C' + p.n, x + 17, y + 2, '#8d7bab'); }
    if (p.kind === 3) { for (let i = 0; i < 4; i++) { rect(g, '#b98a3e', x + 1 + i * 5, y - 2, 2, 14); } rect(g, '#0e0a16', x - 1, y, 21, 10); rect(g, '#3b3150', x - 1, y, 21, 1); label(g, 'U' + p.n, x + 4, y + 3, '#6f6388'); }
  }
  for (const line of bus) { g.fillStyle = '#6b4a20'; for (const [x, y] of line) if (y >= a - 1 && y < b + 1) { g.fillRect(x, y, 1, 1); } }
  chip(g, cpu);
  if (cpu.y - r < b && cpu.y + r > a) { rect(g, '#231a33', cpu.x - r + 7, cpu.y - r + 7, r * 2 - 13, r * 2 - 13); rect(g, '#544673', cpu.x - r + 7, cpu.y - r + 7, r * 2 - 13, 1); rect(g, '#0a0612', cpu.x - r + 10, cpu.y - r + 10, r * 2 - 19, r * 2 - 19); }
  for (const c of chips) if (c.y + c.s + 20 > a && c.y - c.s - 20 < b) {
    if (narrow) rect(g, '#6b4a20', 12, c.y - 1, c.x - c.s - 14, 3);
    chip(g, c);
  }
  const pw = panel.cols * 3 + 9, ph = panel.rows * 3 + 9;
  if (panel.y - 40 < b && panel.y + 40 > a) { rect(g, '#07030d', panel.x - pw / 2 + 3, panel.y - ph / 2 + 4, pw, ph); rect(g, '#0c0815', panel.x - pw / 2, panel.y - ph / 2, pw, ph); rect(g, '#544673', panel.x - pw / 2, panel.y - ph / 2, pw, 1); }
  // Gold edge fingers finish the board.
  if (b > H - 26) for (let x = 6; x < W - 6; x += 9) { rect(g, '#b98a3e', x, H - 17, 6, 17); rect(g, '#f0cf8a', x, H - 17, 2, 17); }
}
function bake(index) {
  const tile = document.createElement('canvas'), top = index * TILE, height = Math.min(TILE, H - top);
  tile.width = W; tile.height = height;
  tile.style.cssText = `top:${top * PX}px;width:${W * PX}px;height:${height * PX}px`;
  const g = tile.getContext('2d'), image = g.createImageData(W, height), out = new Uint32Array(image.data.buffer);
  for (let j = 0; j < height; j++) for (let x = 0; x < W; x++) out[j * W + x] = soil(x, top + j);
  g.putImageData(image, 0, 0);
  g.translate(0, -top);
  fixtures(g, top - 2, top + height + 2);
  ground.append(tile);
  tiles[index] = tile;
}
function bakeNear() {
  const end = Math.ceil(H / TILE) - 1, first = Math.max(0, Math.floor((scrollY / PX - 40) / TILE)), last = Math.min(end, Math.floor(((scrollY + innerHeight) / PX + 40) / TILE));
  for (let i = first; i <= last; i++) if (!tiles[i]) bake(i);
  if (last < end && !tiles[last + 1]) bake(last + 1); // One ahead, so fast scrolling finds it ready.
}

/* ---------------------------------------------------------------- each frame */
let clock = 0, last = 0, paused = calm.matches, scheduled = false;

function draw(t, dt) {
  bakeNear();
  const top = clamp(Math.floor(scrollY / PX) - MARGIN, 0, Math.max(0, H - view.h));
  life.style.top = `${top * PX}px`;
  ctx.clearRect(0, 0, view.w, view.h);
  const e = (scrollY + innerHeight * .58) / PX; let goal = 0;
  if (scrollY + innerHeight > H * PX - 60) goal = total;
  else for (let i = 1; i < keys.length; i++) if (e >= keys[i - 1][0]) goal = mix(keys[i - 1][1], keys[i][1], clamp((e - keys[i - 1][0]) / Math.max(1, keys[i][0] - keys[i - 1][0]), 0, 1));
  head = dt ? head + (goal - head) * (1 - Math.exp(-dt * 6)) : goal;
  const seen = (y, r) => y > top - r && y < top + view.h + r, inside = (x, y, m = 1) => chips.some(c => Math.abs(x - c.x) <= c.s + m && Math.abs(y - c.y) <= c.s + m);

  // Processor: a field of ones and zeros, always running.
  if (seen(cpu.y, cpu.s + 60)) {
    const r = cpu.s - 12;
    for (let y = -r; y <= r - 4; y += 6) for (let x = -r; x <= r - 2; x += 4) {
      const n = noise(x / 13 + t * .5, y / 13 - t * .35, 95), d = Math.hypot(x, y) / r, wave = Math.max(0, 1 - Math.abs(d - (t * .55 % 1.7)) * 4), v = clamp(n * .75 + wave * .7, 0, 1);
      put(hash(x + 99, y + 99, Math.floor(t * 1.4 + hash(x, y, 3) * 9)) > .5 ? '1' : '0', cpu.x + x, cpu.y + y - top, 120 + v * 150, 50 + v * 185, 130 + v * 40, 70 + v * 185);
    }
    flush(); glow(cpu.x, cpu.y - top, cpu.s * 2.1, HOT, .42); glow(cpu.x, cpu.y - top, cpu.s * 1.2, GOLD, .35);
    for (let i = -cpu.s + 5, k = 0; i <= cpu.s - 5; i += 5, k++) { // sparks leaving on its own traces
      const p = (t * 46 + k * 37) % 190; if (cpu.x + cpu.s + p < W && p < 34 + Math.abs(i) * .7) rect(ctx, '#fff3cf', cpu.x + cpu.s + 4 + p, cpu.y + i - top, 4, 1);
      const q = (t * 40 + k * 53) % 150; if (q < 20 + Math.abs(i) * .7) rect(ctx, '#fff3cf', cpu.x + i, cpu.y - cpu.s - 6 - q - top, 1, 4);
    }
  }
  // The bus. Behind the charge: gold and running. Ahead: dim.
  let spark = null;
  bus.forEach((line, k) => {
    const scale = line.reach / total, reach = head * scale;
    for (let i = 0; i < line.length; i++) {
      const [x, y, s] = line[i]; if (s > reach) break; if (y < top || y >= top + view.h || inside(x, y)) continue;
      const pulse = ((s - t * 70 - k * 23) % 64 + 64) % 64;
      ctx.fillStyle = pulse > 58 ? '#fffbe6' : pulse > 48 ? '#ffdf94' : '#e0a040'; ctx.fillRect(x, y - top, 1, 1);
      if (k === (LINES - 1) / 2) { if (i % 12 === 0) glow(x, y - top, narrow ? 13 : 19, GOLD, .34); spark = [x, y]; }
      if (pulse > 60 && i % 3 === 0) glow(x, y - top, 7, GOLD, .5);
    }
  });
  const lead = bus[(LINES - 1) / 2];
  for (let i = 0; i < lead.length; i += 7) { // bits drifting beside it
    const [x, y, s] = lead[i]; if (!seen(y, 0) || inside(x, y)) continue;
    const on = s < head, side = i % 14 ? 1 : -1, off = side * (LINES * 1.5 + 5 + hash(i, 1, 97) * 8), n = lead[Math.min(lead.length - 1, i + 2)], flat = Math.abs(n[1] - y) < Math.abs(n[0] - x);
    const px = flat ? x : x + off, py = (flat ? y + off : y) + Math.sin(t * 1.3 + i) * 1.5;
    if (!clear(px, py, 1) || inside(px, py, 7) || Math.max(Math.abs(px - cpu.x), Math.abs(py - cpu.y)) < cpu.s + 7 || hash(i, Math.floor(t * .8 + i * .1), 98) < .3) continue;
    put(on ? '1' : '0', px - 1, py - 2 - top, on ? 255 : 120, on ? 190 : 90, on ? 110 : 150, on ? 220 : 120);
  }
  flush();
  if (spark && head < total - 2) { glow(spark[0], spark[1] - top, 30, '255,240,200', 1); rect(ctx, '#ffffff', spark[0] - 3, spark[1] - 3 - top, 7, 7); }
  for (const c of chips) {
    const lit = head > c.at; if (lit && !c.lit) c.woke = t; c.lit = lit; c.el.classList.toggle('on', lit);
    if (!lit || !seen(c.y, c.s + 50)) continue;
    const age = t - (c.woke ?? -9), up = age < .5 ? (Math.sin(age * 60) > 0 ? 1 : .3) : 1, { x, s } = c, y = c.y - top;
    ctx.fillStyle = '#ffe7ab'; for (let i = -s + 5; i <= s - 5; i += 5) { ctx.fillRect(x - s - 5, y + i, 5, 2); ctx.fillRect(x + s + 1, y + i, 5, 2); ctx.fillRect(x + i, y - s - 5, 2, 5); ctx.fillRect(x + i, y + s + 1, 2, 5); }
    if (narrow) rect(ctx, '#ffc25c', 12, y - 1, x - s - 17, 2);
    ctx.fillStyle = '#e0a040'; ctx.fillRect(x - s, y - s, s * 2 + 1, 1); ctx.fillRect(x - s, y + s, s * 2 + 1, 1); ctx.fillRect(x - s, y - s, 1, s * 2); ctx.fillRect(x + s, y - s, 1, s * 2);
    rect(ctx, '#7dffb0', x - s + 4, y - s + 4, 3, 3); glow(x - s + 5, y - s + 5, 9, '90,255,150', .9);
    glow(x, y, s * 2.1, GOLD, .5 * up); glow(x, y, s * 1.5, HOT, .3 * up);
    if (age < .9) glow(x, y, s * (1.5 + age * 3), '255,240,200', .9 - age);
  }
  // The light panel at the end.
  if (seen(panel.y, 60)) {
    const on = head > total - 6, shift = Math.floor(t * 13), x0 = panel.x - Math.floor(panel.cols * 1.5), y0 = panel.y - top - Math.floor(panel.rows * 1.5);
    for (let j = 0; j < panel.rows; j++) for (let i = 0; i < panel.cols; i++) {
      const lit = on && words.data[(j * 400 + (i + shift) % words.w) * 4 + 3] > 110;
      ctx.fillStyle = lit ? '#ffd98a' : '#241736'; ctx.fillRect(x0 + i * 3, y0 + j * 3, 2, 2);
    }
    if (on) glow(panel.x, panel.y - top, 105, GOLD, .55, 62);
  }
}

function tick(now) {
  scheduled = false;
  if (document.hidden) return;
  if (paused) { draw(clock, 0); return; }
  schedule();
  if (now - last < 30) return; // About 30 frames a second is plenty for pixels this size.
  const dt = Math.min(.08, (now - last) / 1000);
  last = now; clock += dt;
  draw(clock, dt);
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

// The traces are laid from the page, so they are laid again whenever the page changes shape.
let settling = 0;
new ResizeObserver(() => {
  clearTimeout(settling);
  settling = setTimeout(() => { survey(); markSection(); schedule(); }, 60);
}).observe(document.body);
document.documentElement.classList.add('live'); // Chips wait for the charge only when something will bring it.
survey();
markSection();
setPaused(paused);
document.fonts?.ready.then(() => { survey(); schedule(); }); // The sign is lettered in the page's own face.
}
