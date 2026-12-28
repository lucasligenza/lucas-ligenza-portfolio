// A circuit board. The charge leaves the processor, runs down the bus and wakes a
// chip at every stop. Beside each chip is a little hardware about the work itself.
const GOLD = '255,196,92', HOT = '255,120,205';
const BOARD = ['#150a24', '#1b0e2e', '#221239'].map(c => pack(rgb(c)));
let cpu, chips = [], bus = [], keys = [], total = 1, head = 0, wires = [], parts = [], panel, words, LINES, sticks = [], extras = [], core, gate = null;
const LIVE = { hi: '#ffe7ab', mid: '#c98f38', low: '#5a3f7c', alt: '#ff9ad6', back: '#0c0815' }, IDLE = { hi: '#4a3868', mid: '#3a2b54', low: '#281c3d', alt: '#4a3868', back: '#0c0815' };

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
  const hero = box($('#top')); LINES = narrow ? 3 : 5;
  const nameTop = box($('.name, .title')).y, S = narrow ? clamp((nameTop - 52) / 2, 14, 34) : Math.min(58, W * .13);
  cpu = { x: Math.round(W * (narrow ? .5 : .76)), y: Math.round(narrow ? 31 + S : hero.h * .47), s: Math.round(S) };
  core = $('.core'); if (core) cpu = { ...mid(box(core)), s: narrow ? 34 : 58 }; // A project page has its logo in the middle.
  chips = $$('.stop').map(el => ({ el, ...mid(box(el.querySelector('.mark-spot'))), show: el.dataset.show, s: el.dataset.show ? (narrow ? 26 : 40) : narrow ? 22 : 34, card: box(el.querySelector('.card')) }));
  sticks = $$('.tool').map(el => { const b = box(el); return { el, ...mid(b), b }; });
  gate = bench ? { ...bench.survey(), c: chips.find(c => c.el.contains($('.gate'))) } : null;
  const kit = $('#toolkit') && box($('#toolkit')), lane = Math.round(narrow ? 11 : W / 2);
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
      for (const c of chips) { const top = Math.min(c.y - c.s, c.card.y); over(c.x, Math.max((y + top) / 2, top - 13)); y = Math.max(c.y + c.s, c.card.y + c.card.h, gate?.c === c ? gate.y + gate.h : 0); } // Across between two stops, clear of both cards.
      if (kit) over(lane, kit.y - 30);
      over(panel.x, panel.y - 62);
    }
    route.push([panel.x + o, panel.y - 27]);
    bus.push(raster(route));
  }
  const lead = bus[(LINES - 1) / 2]; total = lead.reach;
  const sAt = c => { let best = 0, d = 1e9; for (const [x, y, s] of lead) { const e = Math.abs(y - c.y) + (narrow ? 0 : Math.abs(x - c.x)); if (e < d) { d = e; best = s; } } return best; };
  chips.forEach(c => { c.at = sAt(c) - (narrow ? 0 : c.s); });
  sticks.forEach(k => { let d = 1e9; for (const [x, y, s] of lead) if (Math.abs(x - lane) < 3 && Math.abs(y - k.y) < d) { d = Math.abs(y - k.y); k.at = s; } });
  const rows = narrow ? sticks : sticks.filter((k, i) => i % 2 === 0);
  keys = [[cpu.y, 0], [hero.h * .75, 30], ...chips.map(c => [c.y + 6, c.at + 12]), ...rows.map(k => [k.y + 6, k.at + 12]), [panel.y - 20, total]];
  for (const k of sticks) { const left = k.x > lane; k.from = left ? lane + LINES * 1.5 : lane - LINES * 1.5; k.to = left ? k.b.x - 2 : k.b.x + k.b.w + 2; }
  // Beside each chip, as much hardware as there is room for.
  extras = [];
  chips.forEach(c => {
    const { card } = c, [main, side] = STORIES[c.el.id.replace(/^(stop|project)-/, '')] || []; if (!main) return;
    const edge = c.s + 7, add = (name, dir, room, max) => { const gap = narrow ? 9 : 13, w = Math.min(max, Math.floor(room - (narrow ? 9 : 20))); if (w < (narrow ? 28 : 30)) return; const h = narrow ? 44 : Math.min(66, w + 12); extras.push({ name, c, dir, w, h, x: Math.round(dir > 0 ? c.x + edge + gap : c.x - edge - gap - w), y: Math.round(c.y - h / 2) }); };
    if (narrow) add(main, 1, W - 6 - c.x - edge, 64);
    else { const right = card.x > c.x, inner = (right ? card.x - c.x : c.x - card.x - card.w) - edge - 2, outer = (right ? c.x : W - c.x) - edge; add(main, right ? 1 : -1, inner, 66); add(side, right ? -1 : 1, outer, 46); }
  });
  // Dim routing under everything, with vias at the ends.
  wires = []; parts = [];
  for (let gy = 0; gy < H; gy += 44) for (let gx = -20; gx < W; gx += 74) {
    const r = i => hash(gx, gy, 100 + i), n = 2 + Math.floor(r(0) * 5), x = gx + r(1) * 50, y = gy + r(2) * 30, dir = r(3) > .5 ? 1 : -1, a = 14 + r(4) * 50, b = 20 + r(5) * 80;
    for (let k = 0; k < n; k++) wires.push({ y0: y - 40, y1: y + a + 110, px: raster(r(6) > .4 ? [[x + k * 3, y], [x + k * 3, y + a - dir * k * 3], [x + dir * b + k * 3, y + a - dir * k * 3], [x + dir * b + k * 3, y + a + 30 + r(7) * 40]] : [[x, y + k * 3], [x + a - k * 3, y + k * 3], [x + a - k * 3, y + 50 + k], [x + a + b, y + 50 + k * 3]]) });
    const px = Math.round(gx + r(8) * 60), py = Math.round(gy + r(9) * 34);
    const free = clear(px, py, 22) && clear(px + 24, py + 12, 14) && Math.hypot(px - cpu.x, py - cpu.y) > cpu.s * 1.9 && !chips.some(c => Math.hypot(px - c.x, py - c.y) < 66) && Math.hypot(px - panel.x, (py - panel.y) * 1.6) > 95 && !bus.some(l => l.some(([x, y], i) => i % 6 === 0 && Math.abs(x - px - 6) < 26 && Math.abs(y - py) < 18));
    if (free && r(10) > .55) parts.push({ x: px, y: py, kind: Math.floor(r(11) * 4), n: 1 + Math.floor(r(12) * 89) });
  }
  for (const w of wires) w.px = w.px.filter(([x, y]) => clear(x, y, 6) && !chips.some(c => Math.abs(x - c.x) < c.s + 7 && Math.abs(y - c.y) < c.s + 7) && !extras.some(m => x > m.x - 5 && x < m.x + m.w + 5 && y > m.y - 5 && y < m.y + m.h + 5)); // Nothing runs under words.
  wires = wires.filter(w => w.px.length > 8);
  // Words for the light panel, drawn once with the page's own pixel face.
  const c = document.createElement('canvas'); c.width = 400; c.height = 15;
  const g = c.getContext('2d', { willReadFrequently: true }); g.font = "600 15px 'Pixelify Sans'"; g.fillStyle = '#fff'; g.textBaseline = 'middle';
  const text = $('#sign').dataset.text || 'LET’S BUILD SOMETHING'; g.fillText(text, 0, 8);
  words = { data: g.getImageData(0, 0, 400, 15).data, w: Math.ceil(g.measureText(text).width) + 14 };
}

/* ---------------------------------------------------------------- the still board */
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
    g.fillStyle = '#34205280'; for (const [x, y] of w.px) if (y >= a && y < b) g.fillRect(x, y, 1, 1);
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
    if (c.show) { const r = c.s - 6; g.save(); g.translate(c.x - r, c.y - r); MOTIFS[c.show](g, IDLE, r * 2, r * 2, 2.2); g.restore(); }
  }
  for (const m of extras) if (m.y + m.h + 12 > a && m.y - 12 < b) {
    const { x, y, w, h, c, dir } = m;
    for (const j of [-10, 0, 10]) { const p = c.x + dir * (c.s + 6), q = dir > 0 ? x : x + w; rect(g, '#6b4a20', Math.min(p, q), c.y + j, Math.abs(q - p), 1); }
    for (let i = 5; i < w - 4; i += 6) { rect(g, '#8a6330', x + i, y - 3, 2, 3); rect(g, '#8a6330', x + i, y + h, 2, 3); }
    rect(g, '#07030d', x + 2, y + 3, w, h); rect(g, '#3b2c57', x, y, w, h); rect(g, '#0c0815', x + 1, y + 1, w - 2, h - 2);
    g.save(); g.translate(x, y); MOTIFS[m.name](g, IDLE, w, h, 2.2); g.restore();
  }
  for (const k of sticks) if (k.y + 12 > a && k.y - 12 < b) for (const j of [-6, 0, 6]) rect(g, '#6b4a20', Math.min(k.from, k.to), k.y + j, Math.abs(k.to - k.from), 1);
  const pw = panel.cols * 3 + 9, ph = panel.rows * 3 + 9;
  if (panel.y - 40 < b && panel.y + 40 > a) { rect(g, '#07030d', panel.x - pw / 2 + 3, panel.y - ph / 2 + 4, pw, ph); rect(g, '#0c0815', panel.x - pw / 2, panel.y - ph / 2, pw, ph); rect(g, '#544673', panel.x - pw / 2, panel.y - ph / 2, pw, 1); }
  // Gold edge fingers finish the board.
  if (b > H - 26) for (let x = 6; x < W - 6; x += 9) { rect(g, '#b98a3e', x, H - 17, 6, 17); rect(g, '#f0cf8a', x, H - 17, 2, 17); }
}

/* ---------------------------------------------------------------- each frame */
function draw(t, dt, top) {
  const goal = along(keys, total);
  head = dt ? head + (goal - head) * (1 - Math.exp(-dt * 6)) : goal;
  const seen = (y, r) => y > top - r && y < top + view.h + r, inside = (x, y, m = 1) => chips.some(c => Math.abs(x - c.x) <= c.s + m && Math.abs(y - c.y) <= c.s + m);

  // The dim wiring is never quite still: a few signals wander it, and it lights around the
  // mouse and in rings spreading from a click. The processor sends a ring of its own.
  const rings = taps.map(tap => ({ ...tap, r: (t - tap.t) * 130, a: 1 - (t - tap.t) / 2, reach: 260 })), beat = t < 3 ? t - .4 : t % 9;
  if (dt && beat > 0 && beat < 2.6) rings.push({ x: cpu.x, y: cpu.y, r: cpu.s + beat * 90, a: .85 - beat / 3 });
  wires.forEach((w, k) => {
    if (w.y1 < top || w.y0 > top + view.h) return;
    const near = [...(pointer ? [{ ...pointer, r: 0 }] : []), ...rings];
    if (near.length) for (const [x, y] of w.px) {
      let v = 0; for (const n of near) { const d = Math.hypot(x - n.x, y - n.y); v = Math.max(v, n.r ? n.a * (1 - Math.abs(d - n.r) / 16) : .9 - d / 46); }
      if (v > .08) { ctx.globalAlpha = v; ctx.fillStyle = v > .6 ? '#ffe7ab' : '#e0a040'; ctx.fillRect(x, y - top, 1, 1); }
    }
    if (k % 4 === 0 && dt) { const n = Math.floor((t * 34 + hash(k, 2, 60) * 400) % 400); for (let i = 0; i < 6; i++) { const p = w.px[n - i]; if (p) { ctx.globalAlpha = .8 - i * .12; ctx.fillStyle = k % 8 ? '#ff9ad6' : '#ffd98a'; ctx.fillRect(p[0], p[1] - top, 1, 1); } } }
  });
  ctx.globalAlpha = 1;
  for (const r of rings) for (let i = 0; i < 26; i++) { // ones and zeros ride the ring outward
    const a = i / 26 * Math.PI * 2 + r.x, x = r.x + Math.cos(a) * r.r, y = r.y + Math.sin(a) * r.r;
    if (clear(x, y, 2) && !inside(x, y, 3)) put(i % 2 ? '1' : '0', x, y - top, 255, 220, 150, r.a * 230);
  }
  flush();

  // Processor: a field of ones and zeros, always running.
  if (seen(cpu.y, cpu.s + 60)) {
    const r = cpu.s - 12;
    for (let y = -r; y <= r - 4; y += 6) for (let x = -r; x <= r - 2; x += 4) {
      if (core && Math.max(Math.abs(x + 1), Math.abs(y + 2)) < (narrow ? 17 : 34)) continue;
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
  for (const k of sticks) {
    const lit = head > k.at; if (lit && !k.lit) { k.woke = t; sound.tick(); } k.lit = lit; k.el.classList.toggle('on', lit); if (!lit || !seen(k.y, 12)) continue;
    const go = clamp((t - k.woke) * 3, 0, 1); for (const j of [-6, 0, 6]) { const x = mix(k.from, k.to, go); rect(ctx, '#e0a040', Math.min(k.from, x), k.y + j - top, Math.abs(x - k.from), 1); const p = mix(k.from, k.to, (t * 1.5 + j * .05 + 1) % 1); if (go === 1) rect(ctx, '#fffbe6', p - 1, k.y + j - top, 3, 1); }
    glow((k.from + k.to) / 2, k.y - top, 16, GOLD, .5);
  }
  for (const c of chips) {
    const lit = head > c.at; if (lit && !c.lit) { c.woke = t; sound.chip(chips.indexOf(c)); } c.lit = lit; c.el.classList.toggle('on', lit);
    if (!lit || !seen(c.y, c.s + 50)) continue;
    const age = t - (c.woke ?? -9), up = age < .5 ? (Math.sin(age * 60) > 0 ? 1 : .3) : 1, { x, s } = c, y = c.y - top;
    ctx.fillStyle = '#ffe7ab'; for (let i = -s + 5; i <= s - 5; i += 5) { ctx.fillRect(x - s - 5, y + i, 5, 2); ctx.fillRect(x + s + 1, y + i, 5, 2); ctx.fillRect(x + i, y - s - 5, 2, 5); ctx.fillRect(x + i, y + s + 1, 2, 5); }
    if (narrow) rect(ctx, '#ffc25c', 12, y - 1, x - s - 17, 2);
    ctx.fillStyle = '#e0a040'; ctx.fillRect(x - s, y - s, s * 2 + 1, 1); ctx.fillRect(x - s, y + s, s * 2 + 1, 1); ctx.fillRect(x - s, y - s, 1, s * 2); ctx.fillRect(x + s, y - s, 1, s * 2);
    rect(ctx, '#7dffb0', x - s + 4, y - s + 4, 3, 3); glow(x - s + 5, y - s + 5, 9, '90,255,150', .9);
    if (c.show && (age > .35 || !dt)) { const r = s - 6; c.clock = (c.clock ?? s + c.at % 7) + dt * (1 + (c.hot || 0) * 1.6); rect(ctx, '#0c0815', x - r, y - r, r * 2, r * 2); ctx.save(); ctx.beginPath(); ctx.rect(x - r, y - r, r * 2, r * 2); ctx.clip(); ctx.translate(x - r, y - r); MOTIFS[c.show](ctx, LIVE, r * 2, r * 2, c.clock); ctx.restore(); }
    glow(x, y, s * 2.1, GOLD, .5 * up); glow(x, y, s * 1.5, HOT, .3 * up);
    if (age < .9) glow(x, y, s * (1.5 + age * 3), '255,240,200', .9 - age);
    c.hot = mix(c.hot || 0, c.el.matches(':hover, :focus-within') ? 1 : 0, .15); if (c.hot > .05) glow(x, y, s * 2.4, '255,240,200', c.hot * .5);
  }
  // The hardware beside each chip wakes a moment after it.
  for (const m of extras) {
    const { c, x, w, h, dir } = m, y = m.y - top, age = t - (c.woke ?? -9) - .35; if (!c.lit || !seen(m.y, h + 20) || (dt && age < 0)) continue;
    m.clock = (m.clock ?? hash(c.at | 0, w, 3) * 9) + dt * (1 + (c.hot || 0) * 1.6);
    for (const j of [-10, 0, 10]) { const p = c.x + dir * (c.s + 6), q = dir > 0 ? x : x + w; rect(ctx, '#e0a040', Math.min(p, q), c.y + j - top, Math.abs(q - p), 1); rect(ctx, '#fffbe6', mix(p, q, (t * 1.6 + j * .07 + 1) % 1) - 1, c.y + j - top, 3, 1); }
    ctx.fillStyle = '#e0b45e'; for (let i = 5; i < w - 4; i += 6) { ctx.fillRect(x + i, y - 3, 2, 3); ctx.fillRect(x + i, y + h, 2, 3); }
    rect(ctx, '#a87a35', x, y, w, h); rect(ctx, '#0c0815', x + 1, y + 1, w - 2, h - 2);
    ctx.save(); ctx.beginPath(); ctx.rect(x + 1, y + 1, w - 2, h - 2); ctx.clip(); ctx.translate(x, y); MOTIFS[m.name](ctx, LIVE, w, h, m.clock); ctx.restore();
    glow(x + w / 2, y + h / 2, w * .95, HOT, .22 + (c.hot || 0) * .25, h * .9); glow(x + w / 2, y + h / 2, w * .6, GOLD, .18);
  }
  if (gate && seen(gate.y + gate.h / 2, gate.h)) bench.draw(ctx, LIVE, top, t, gate.c?.lit);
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

play({ survey, soil, fixtures, draw });
