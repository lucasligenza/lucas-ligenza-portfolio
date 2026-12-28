// Small moving pictures about the work itself, one or two for each stop. A scene
// gives each one a space of w by h pixels, the time, and its own colors:
// hi and mid for what is running, low for what is not, alt for a second voice.
const dot = (g, c, x, y, w = 1, h = w) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
function line(g, c, x0, y0, x1, y1, step = 1) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  g.fillStyle = c;
  for (let i = 0; i <= n; i += step) g.fillRect(Math.round(mix(x0, x1, i / n)), Math.round(mix(y0, y1, i / n)), 1, 1);
}
const type = (g, c, text, x, y) => { g.fillStyle = c; [...text].forEach((ch, i) => { for (const [a, b] of GLYPHS[ch] || []) g.fillRect(Math.round(x) + i * 4 + a, Math.round(y) + b, 1, 1); }); };
const node = (g, c, x, y, r = 2) => { dot(g, c, x - r, y - r + 1, r * 2 + 1, r * 2 - 1); dot(g, c, x - r + 1, y - r, r * 2 - 1, r * 2 + 1); };

const MOTIFS = {
  // A lead agent hands work to the others, and they talk among themselves.
  agents(g, p, w, h, t) {
    const cx = w / 2, cy = h / 2, n = 6, r = Math.min(w, h) / 2 - 6;
    const at = i => { const a = i / n * Math.PI * 2 + t * .18; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    for (let i = 0; i < n; i++) {
      const [x, y] = at(i), [u, v] = at(i + 1), busy = hash(i, Math.floor(t * .7 + i * .37), 5) > .35, k = (t * .7 + i * .37) % 1, back = k > .5, e = back ? 2 - k * 2 : k * 2;
      line(g, p.low, x, y, u, v, 2); line(g, busy ? p.mid : p.low, cx, cy, x, y, busy ? 1 : 2);
      if (busy) { type(g, back ? p.alt : p.hi, back ? '1' : '0', mix(cx, x, e) - 1, mix(cy, y, e) - 2); }
    }
    for (let i = 0; i < n; i++) { const [x, y] = at(i), awake = hash(i, Math.floor(t * .7 + i * .37), 5) > .35; node(g, awake ? p.hi : p.mid, x, y, 2); if (awake) dot(g, p.back, x, y); }
    node(g, p.alt, cx, cy, 4); node(g, p.back, cx, cy, 2); dot(g, p.hi, cx, cy);
  },
  // A question goes along the shelf of documents; the ones that match light up.
  search(g, p, w, h, t) {
    const cols = Math.max(2, Math.floor((w - 6) / 11)), rows = Math.max(2, Math.floor((h - 12) / 14)), n = cols * rows, x0 = (w - cols * 11 + 2) / 2, round = Math.floor(t / 6), k = (t % 6) / 6, eye = k * 1.5 * n;
    for (let i = 0; i < n; i++) {
      const x = x0 + i % cols * 11, y = 4 + Math.floor(i / cols) * 14, hit = i < eye && hash(i, round, 8) > .68, now = Math.floor(eye) === i, c = hit ? p.hi : now ? p.alt : p.low;
      dot(g, c, x, y, 9, 11); dot(g, p.back, x + 1, y + 1, 7, 9);
      for (let j = 0; j < 3; j++) dot(g, hit ? p.mid : c, x + 2, y + 2 + j * 3, 2 + Math.floor(hash(i, j, 9) * 4), 1);
    }
    dot(g, p.low, 3, h - 5, w - 6, 2); dot(g, p.alt, 3, h - 5, Math.round((w - 6) * Math.min(1, k * 1.5)), 2);
  },
  // A model writing its answer, one character at a time.
  writing(g, p, w, h, t) {
    const cols = Math.floor((w - 6) / 4), rows = Math.floor((h - 6) / 7), typed = Math.floor(t * 9), top = Math.max(0, Math.floor(typed / cols) - rows + 1), set = '01001101+-*:.';
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const at = (top + j) * cols + i; if (at > typed) return;
      if (at === typed) { if (t * 3 % 2 < 1.4) dot(g, p.alt, 3 + i * 4, 3 + j * 7, 3, 5); return; }
      const v = hash(at, 4, 4); if (v < .16 || i > cols * (.55 + hash(top + j, 2, 2) * .5)) continue;
      type(g, j === rows - 1 ? p.hi : v > .8 ? p.alt : p.mid, set[Math.floor(v * set.length)], 3 + i * 4, 3 + j * 7);
    }
  },
  // A demo in progress: questions on one side, answers on the other.
  demo(g, p, w, h, t) {
    const n = Math.floor((h - 4) / 13), k = Math.floor(t * .9), top = Math.max(0, k % 40 - n + 1);
    for (let j = 0; j < n; j++) {
      const i = top + j; if (i > k % 40) break;
      const mine = i % 2, long = Math.round((w - 14) * (.55 + hash(i, 6, 6) * .45)), x = mine ? w - 4 - long : 4, y = 4 + j * 13, fresh = i === k % 40;
      dot(g, mine ? p.alt : p.mid, x, y, long, 10); dot(g, p.back, x + 1, y + 1, long - 2, 8); dot(g, mine ? p.alt : p.mid, mine ? x + long - 3 : x + 2, y + 10, 1, 2);
      if (fresh) for (let d = 0; d < 3; d++) dot(g, Math.floor(t * 5) % 3 === d ? p.hi : p.low, x + 4 + d * 4, y + 4, 2); else { dot(g, p.hi, x + 3, y + 3, long - 8, 1); dot(g, p.low, x + 3, y + 6, (long - 6) * .6, 1); }
    }
  },
  // Two waves and the sum of them, on a scope.
  waves(g, p, w, h, t) {
    for (let x = 3; x < w - 2; x += 6) dot(g, p.low, x, h / 2); for (let y = 3; y < h - 2; y += 6) dot(g, p.low, w / 2, y);
    const f = (x, i) => Math.sin(x * [.16, .29][i] + t * [1.6, -1.1][i]) * h * [.2, .13][i];
    let was = null;
    for (let x = 3; x < w - 3; x++) {
      if (x % 2) dot(g, p.low, x, h / 2 + f(x, 0)); else dot(g, p.alt, x, h / 2 + f(x, 1));
      const y = h / 2 + f(x, 0) + f(x, 1); line(g, x > w - 12 ? p.hi : p.mid, x - 1, was ?? y, x, y); was = y;
    }
  },
  // A binary tree being walked in order.
  tree(g, p, w, h, t) {
    const deep = w > 40 ? 4 : 3, order = [], spots = {};
    const place = (d, i) => spots[d + ':' + i] ||= [w * (i + .5) / 2 ** d, 6 + d * (h - 12) / (deep - 1)];
    (function walk(d, i) { if (d === deep) return; walk(d + 1, i * 2); order.push(d + ':' + i); walk(d + 1, i * 2 + 1); })(0, 0);
    const at = Math.floor(t * 3) % (order.length + 4), seen = new Set(order.slice(0, at + 1));
    for (let d = 1; d < deep; d++) for (let i = 0; i < 2 ** d; i++) { const [x, y] = place(d, i), [u, v] = place(d - 1, i >> 1); line(g, seen.has(d + ':' + i) && seen.has(d - 1 + ':' + (i >> 1)) ? p.mid : p.low, u, v, x, y); }
    for (const key of order) { const [x, y] = spots[key] || place(...key.split(':').map(Number)); node(g, key === order[at] ? p.alt : seen.has(key) ? p.hi : p.low, x, y, key === order[at] ? 2 : 1.5 | 0); }
  },
  // Nine teams, one light each, all busy at different moments.
  teams(g, p, w, h, t) {
    const s = Math.floor(Math.min(w, h) / 3) - 1, x0 = Math.round((w - s * 3) / 2), y0 = Math.round((h - s * 3) / 2);
    for (let i = 0; i < 9; i++) {
      const x = x0 + i % 3 * s, y = y0 + Math.floor(i / 3) * s, beat = Math.max(0, Math.sin(t * 1.7 - (i % 3 + Math.floor(i / 3)) * .9)), up = (t * .22 + hash(i, 1, 6)) % 1;
      dot(g, beat > .6 ? p.hi : beat > .15 ? p.mid : p.low, x + 1, y + 1, s - 2, s - 2); dot(g, p.back, x + 2, y + 2, s - 4, s - 4);
      node(g, beat > .6 ? p.hi : p.mid, x + s / 2, y + s / 2 - 2, 1); dot(g, i % 2 ? p.alt : p.mid, x + 3, y + s - 4, Math.round((s - 6) * up), 1);
    }
  },
  // A hackathon clock running down from 24 hours.
  clock(g, p, w, h, t) {
    const left = 86400 - Math.floor(t * 40) % 86400, two = n => String(n).padStart(2, '0'), rows = [two(Math.floor(left / 3600)), two(Math.floor(left / 60) % 60), two(left % 60)], z = Math.max(1, Math.min(3, Math.floor((h - 8) / 21)));
    rows.forEach((text, j) => [...text].forEach((ch, i) => { for (const [a, b] of GLYPHS[ch]) dot(g, j === 2 ? p.alt : p.hi, w / 2 - 3.5 * z + i * 4 * z + a * z, (h - 19 * z) / 2 + j * 7 * z + b * z, z); }));
  },
  // Registers: rows of bits, one row being written at a time.
  registers(g, p, w, h, t) {
    const cols = Math.min(16, Math.floor((w - 13) / 4)), rows = Math.floor((h - 4) / 7), at = Math.floor(t * 1.6), on = at % rows;
    for (let j = 0; j < rows; j++) {
      const written = Math.floor((at - j) / rows), hot = j === on;
      type(g, hot ? p.alt : p.low, String(j % 10), 3, 3 + j * 7); dot(g, p.low, 8, 3 + j * 7, 1, 5);
      for (let i = 0; i < cols; i++) type(g, hot && i / cols > t * 1.6 % 1 ? p.low : hot ? p.hi : p.mid, hash(i, j, 20 + written) > .5 ? '1' : '0', 11 + i * 4, 3 + j * 7);
    }
  },
  // A chip floor plan, block after block checked.
  blocks(g, p, w, h, t) {
    const plan = [[0, 0, .55, .4], [.55, 0, .45, .25], [.55, .25, .45, .35], [0, .4, .3, .6], [.3, .4, .25, .6], [.55, .6, .45, .4]], on = Math.floor(t * 1.2) % 8;
    plan.forEach(([x, y, u, v], i) => {
      const X = 3 + x * (w - 6), Y = 3 + y * (h - 6), U = Math.floor(u * (w - 6)) - 1, V = Math.floor(v * (h - 6)) - 1;
      dot(g, i === on ? p.alt : i < on ? p.hi : p.low, X, Y, U, V); dot(g, p.back, X + 1, Y + 1, U - 2, V - 2);
      for (let b = 3; b < V - 2; b += 3) for (let a = 3; a < U - 2; a += 3) if (hash(a, b + i * 40, 7) > .45) dot(g, i <= on ? p.mid : p.low, X + a, Y + b);
    });
  },
  // A small network, thinking from left to right.
  network(g, p, w, h, t) {
    const layers = w > 44 ? [4, 5, 5, 2] : [3, 4, 2], k = t * .9 % 1.5 * layers.length, at = (l, i) => [6 + l * (w - 12) / (layers.length - 1), h * (i + .5) / layers[l]], round = Math.floor(t * .9 / 1.5);
    for (let l = 1; l < layers.length; l++) for (let i = 0; i < layers[l]; i++) for (let j = 0; j < layers[l - 1]; j++) {
      const hot = hash(i * 9 + j, l, round) > .82 && k > l - .6, [a, b] = at(l - 1, j), [c, d] = at(l, i); line(g, hot ? p.mid : p.low, a, b, c, d, hot ? 1 : 4);
      const e = k - l + .6; if (hot && e > 0 && e < 1) dot(g, p.hi, mix(a, c, e) - 1, mix(b, d, e) - 1, 2);
    }
    layers.forEach((n, l) => { for (let i = 0; i < n; i++) { const [x, y] = at(l, i), v = k > l ? hash(i, l, round + 3) : 0; node(g, v > .55 ? p.hi : v > .2 ? p.alt : p.mid, x, y, 2); } });
  },
  // A blood drop filling, with a pulse beneath it.
  drop(g, p, w, h, t) {
    const cx = Math.round(w / 2), r = Math.min(w / 2 - 5, h * .23), cy = Math.round(h * .46), full = .5 + .5 * Math.sin(t * .5 - 1.2);
    for (let y = -Math.round(r * 1.9); y <= r; y++) {
      const half = Math.round(y < -r * .35 ? ((y + r * 1.9) / (r * 1.55)) ** 1.5 * r * .93 : Math.sqrt(Math.max(0, r * r - y * y)));
      const wave = Math.sin(t * 3 + y) * .6, wet = y > r - full * r * 2.5 + wave;
      dot(g, p.alt, cx - half, cy + y); dot(g, p.alt, cx + half, cy + y); if (half > 1) dot(g, wet ? p.alt : p.low, cx - half + 1, cy + y, half * 2 - 1, 1);
    }
    for (let j = 0; j < 4; j++) dot(g, p.hi, cx - Math.round(r * .5), cy + j - 1);
    let was = h - 9;
    for (let x = 3; x < w - 3; x++) { const q = ((x - t * 16) % 30 + 30) % 30, y = h - 9 + (q > 12 && q < 14 ? -7 : q >= 14 && q < 16 ? 4 : 0); line(g, p.mid, x, was, x + 1, y); was = y; }
  },
  // Gates: two signals become one, and the answer changes with them.
  gates(g, p, w, h, t) {
    const n = Math.floor(t * .8), a = n & 1, b = n >> 1 & 1, c = n >> 2 & 1, and = a & b, or = and | c, col = v => v ? p.hi : p.low, k = t * .8 % 1, y1 = h * .2, y2 = h * .44, y3 = h * .78, m = Math.round((y1 + y2) / 2), x1 = w * .36, x2 = w * .72, o = Math.round((m + y3) / 2);
    const wire = (v, ...pts) => { for (let i = 1; i < pts.length; i++) { line(g, col(v), ...pts[i - 1], ...pts[i]); } if (v) { const [q, r] = [pts[0], pts[1]]; dot(g, p.alt, mix(q[0], r[0], k) - 1, mix(q[1], r[1], k) - 1, 3); } };
    wire(a, [4, y1], [x1, y1]); wire(b, [4, y2], [x1, y2]); wire(c, [4, y3], [x2 - 4, y3], [x2 - 4, o + 4]); wire(and, [x1 + 10, m], [x2 - 4, m], [x2 - 4, o - 4]); wire(or, [x2 + 5, o], [w - 8, o]);
    const s = Math.round((y2 - y1) / 2) + 4;
    for (let j = -s; j <= s; j++) { const e = Math.round(Math.sqrt(1 - (j / s) ** 2) * 9); dot(g, col(and), x1, m + j, e + 1, 1); if (Math.abs(j) < s && e > 1) dot(g, p.back, x1 + 1, m + j, e - 1, 1); }
    for (let j = -8; j <= 8; j++) { const e = Math.round((1 - (j / 8) ** 2) * 9), q = Math.round((1 - (j / 8) ** 2) * 3); dot(g, col(or), x2 - 5 + q, o + j, Math.max(1, e - q + 3), 1); if (Math.abs(j) < 8 && e - q > 1) dot(g, p.back, x2 - 4 + q, o + j, e - q + 1, 1); }
    [[a, y1], [b, y2], [c, y3]].forEach(([v, y]) => { type(g, v ? p.alt : p.low, String(v), 3, y - 7); node(g, col(v), 4, y, 1); }); node(g, or ? p.alt : p.low, w - 7, o, 3);
  },
  // Four lamps and a digit, counting in binary.
  counter(g, p, w, h, t) {
    const n = Math.floor(t * 1.5) % 10, z = Math.min(Math.floor((w - 8) / 3), Math.floor((h - 18) / 5));
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) dot(g, p.low, w / 2 - z * 1.5 + x * z, 4 + y * z, z - 1);
    for (const [x, y] of GLYPHS[n]) dot(g, p.hi, w / 2 - z * 1.5 + x * z, 4 + y * z, z - 1);
    for (let i = 0; i < 4; i++) node(g, n >> (3 - i) & 1 ? p.alt : p.low, w * (i + .75) / 4.5, h - 7, 2);
  },
  // A story that forks at every page.
  story(g, p, w, h, t) {
    const round = Math.floor(t / 5), k = t % 5 / 4 * 4, deep = 4, at = (d, i) => [6 + d * (w - 12) / (deep - 1), h * (i + .5) / 2 ** d]; let pick = 0; const way = [0];
    for (let d = 1; d < deep; d++) way.push(pick = pick * 2 + (hash(round, d, 12) > .5 ? 1 : 0));
    for (let d = 1; d < deep; d++) for (let i = 0; i < 2 ** d; i++) {
      const [x, y] = at(d - 1, i >> 1), [u, v] = at(d, i), taken = way[d] === i && way[d - 1] === i >> 1, m = (x + u) / 2; const c = taken && k > d ? p.hi : p.low;
      line(g, c, x, y, m, y, taken ? 1 : 2); line(g, c, m, y, m, v, taken ? 1 : 2); line(g, c, m, v, u, v, taken ? 1 : 2);
    }
    for (let d = 0; d < deep; d++) for (let i = 0; i < 2 ** d; i++) { const [x, y] = at(d, i), on = way[d] === i && k > d; node(g, on ? (d === deep - 1 ? p.alt : p.hi) : p.low, x, y, on ? 3 : 1); }
  },
  // An open book, turning its own pages.
  book(g, p, w, h, t) {
    const cx = Math.round(w / 2), half = Math.min(cx - 4, 22), tall = Math.min(h - 22, Math.round(half * 1.25)), y0 = Math.round((h - tall) / 2) + 5, k = t * .45 % 1;
    for (const d of [-1, 1]) for (let x = 0; x < half; x++) { const y = y0 - Math.round(Math.sin(x / half * Math.PI) * 3); dot(g, p.mid, cx + d * x, y); dot(g, p.hi, cx + d * x, y + tall); if (x > 2 && x < half - 3) for (let j = 4; j < tall - 3; j += 4) if (hash(d * 7 + j, 3, 3) * 8 + half - 9 > x) dot(g, p.low, cx + d * x, y + j); }
    for (const x of [-half, 0, half]) dot(g, p.hi, cx + x, y0, 1, tall + 1);
    const turn = Math.cos(k * Math.PI), lift = Math.sin(k * Math.PI) * 7; line(g, p.hi, cx, y0, cx + turn * half, y0 - lift); line(g, p.hi, cx + turn * half, y0 - lift, cx + turn * half, y0 + tall - lift); line(g, p.hi, cx, y0 + tall, cx + turn * half, y0 + tall - lift);
    for (let i = 0; i < 5; i++) { const q = (t * .3 + i / 5) % 1; if (q < .85) type(g, i % 2 ? p.alt : p.hi, i % 2 ? '*' : '+', cx - 1 + Math.sin(i * 5 + q * 4) * half * .7, y0 - 6 - q * (y0 - 6)); }
  },
  // This page, very small, being read.
  page(g, p, w, h, t) {
    const y = Math.floor((1 - Math.cos(t * .4)) * 45); dot(g, p.low, 3, 3, w - 6, h - 6); dot(g, p.back, 4, 9, w - 8, h - 13); for (let i = 0; i < 3; i++) dot(g, i ? p.mid : p.alt, 5 + i * 3, 5, 2);
    g.save(); g.beginPath(); g.rect(4, 9, w - 8, h - 13); g.clip(); g.translate(0, -y);
    dot(g, p.hi, 7, 15, w * .3, 5); dot(g, p.mid, 7, 23, w * .4, 1); dot(g, p.mid, 7, 26, w * .34, 1); dot(g, p.alt, w * .64, 14, 9);
    for (let i = 0; i < 7; i++) { const a = i % 2 ? w * .54 : 8, b = i % 2 ? 12 : w * .66, yy = 36 + i * 17; dot(g, p.mid, a, yy, w * .32, 11); dot(g, p.back, a + 1, yy + 1, Math.round(w * .32) - 2, 9); dot(g, p.low, a + 3, yy + 3, w * .2, 1); dot(g, p.low, a + 3, yy + 6, w * .14, 1); dot(g, p.hi, b, yy + 2, 6); line(g, p.low, w / 2, yy, w / 2, yy + 17); }
    g.restore();
  },
  // Days of public commits, newest at the bottom right. Filled in by github.js.
  commits(g, p, w, h, t) {
    const S = Math.floor((h - 4) / 7), cols = 7, left = Math.round((w - cols * S) / 2), top = Math.round((h - 7 * S) / 2), wave = (t * 6) % (cols + 14);
    for (let x = 0; x < cols; x++) for (let y = 0; y < 7; y++) {
      const ago = (cols - 1 - x) * 7 + 6 - y, n = commits?.[ago] || 0, near = Math.abs(x + y * .4 - wave) < 1;
      dot(g, n > 5 || (n && near) ? p.hi : n ? p.mid : p.low, left + x * S, top + y * S, S - 1);
    }
    if (commits?.[0] && t % 1.4 < .7) dot(g, '#fffbe6', left + (cols - 1) * S, top + 6 * S, S - 1);
  },
  // A path feeling its way around stones to the far side.
  route(g, p, w, h, t) {
    const S = 5, cols = Math.floor((w - 4) / S), rows = Math.floor((h - 4) / S), round = Math.floor(t / 7), key = (x, y) => y * cols + x, stone = (x, y) => x > 1 && x < cols - 2 && hash(Math.floor(x / 2), Math.floor(y / 2) + round * 9, 31) > .66;
    const goal = [cols - 1, 1 + Math.floor(hash(round, 2, 32) * (rows - 2))], from = [0, 1 + Math.floor(hash(round, 1, 32) * (rows - 2))], came = new Map([[key(...from), null]]), order = [from]; let found = false;
    for (let i = 0; i < order.length && !found; i++) for (const [dx, dy] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) { const x = order[i][0] + dx, y = order[i][1] + dy; if (x < 0 || y < 0 || x >= cols || y >= rows || stone(x, y) || came.has(key(x, y))) continue; came.set(key(x, y), order[i]); order.push([x, y]); if (x === goal[0] && y === goal[1]) { found = true; break; } }
    const k = t % 7, eye = k / 3 * order.length; order.slice(0, eye).forEach(([x, y]) => dot(g, p.low, 3 + x * S, 3 + y * S, 2));
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (stone(x, y)) dot(g, p.mid, 2 + x * S, 2 + y * S, S - 1);
    if (found && k > 3) { const way = []; for (let at = goal; at; at = came.get(key(...at))) way.unshift(at); way.slice(0, (k - 3) * 18).forEach(([x, y], i, all) => { if (i) line(g, p.hi, 4 + all[i - 1][0] * S, 4 + all[i - 1][1] * S, 4 + x * S, 4 + y * S); }); }
    for (const [x, y] of [from, goal]) node(g, p.alt, 4 + x * S, 4 + y * S, 2);
  },
  // A brush going over pixels.
  pixels(g, p, w, h, t) {
    const cols = Math.floor((w - 6) / 5), rows = Math.floor((h - 6) / 5), n = cols * rows, k = Math.floor(t * 14) % (n * 2);
    for (let i = 0; i < n; i++) { const x = i % cols, y = Math.floor(i / cols), a = (x - cols / 2) / cols, b = (y - rows / 2) / rows, ring = Math.sin(Math.hypot(a, b) * 14 - Math.floor(k / n) * 2), on = k < n ? i < k : true; dot(g, k < n && i === k ? p.alt : !on ? p.low : ring > .3 ? p.hi : ring > -.4 ? p.mid : p.low, 4 + x * 5, 4 + y * 5, i === k ? 4 : 3); }
  }
};
// Which pictures belong to which stop: the main one first.
const STORIES = {
  ibm: ['agents', 'writing'], 'penn-state': ['tree', 'waves'], 'ibm-coop': ['search', 'demo'], hackpsu: ['teams', 'clock'],
  broadcom: ['registers', 'blocks'], 'nittany-ai': ['network', 'drop'], pondputer: ['gates', 'counter'], kinderverse: ['story', 'book'], portfolio: ['page', 'pixels']
};
