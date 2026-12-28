// The stage behind the page: a world painted in chunky pixels (one is PX screen pixels).
// Still ground is baked once into tiles as you reach it. One small canvas over it
// redraws everything that moves. A scene says what is drawn and hands itself to
// play(). The page itself is plain HTML and reads fine without any of this.
const PX = 3, TILE = 128, MARGIN = 80;
const $ = selector => document.querySelector(selector), $$ = selector => [...document.querySelectorAll(selector)];
const ground = $('#ground'), life = $('#life');
const ctx = life.getContext('2d');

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
  '.': '000000000000010', "'": '010010000000000', ':': '000010000010000', '-': '000000111000000', '~': '000001111100000',
  '+': '000010111010000', '*': '000101010101000', 'o': '000010101010000', '%': '101001010100101', '#': '101111101111101', '@': '111101101100111',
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

/* ---------------------------------------------------------------- where things are, in drawn pixels from the top left of the page */
let W = 0, H = 0, narrow = false, originX = 0, tiles = [], quiet = [];
let redraw = () => {}; // Asks for one more frame, even while motion is paused.
let pointer = null, taps = []; // The mouse, and recent clicks or touches.
const box = el => { const r = el.getBoundingClientRect(); return { x: (r.left - originX) / PX, y: (r.top + scrollY) / PX, w: r.width / PX, h: r.height / PX }; };
const mid = b => ({ x: Math.round(b.x + b.w / 2), y: Math.round(b.y + b.h / 2) });
const clear = (x, y, m = 4) => !quiet.some(q => x > q.x - m && x < q.x + q.w + m && y > q.y - m && y < q.y + q.h + m);
function measure() {
  narrow = innerWidth <= 960;
  originX = document.body.getBoundingClientRect().left;
  W = Math.ceil(document.body.clientWidth / PX); H = Math.ceil(document.body.getBoundingClientRect().height / PX);
  sizeLife(W, Math.min(H, Math.ceil(innerHeight / PX) + MARGIN * 2));
  tiles.forEach(tile => tile?.remove()); tiles = [];
  quiet = [...$$('[data-quiet], .card')].map(box);
}
// How far along the way the reader is: keys pair a height on the page with a distance.
function along(keys, end) {
  if (scrollY + innerHeight > H * PX - 60) return end;
  const y = (scrollY + innerHeight * .58) / PX;
  let at = 0;
  for (let i = 1; i < keys.length; i++) if (y >= keys[i - 1][0]) at = mix(keys[i - 1][1], keys[i][1], clamp((y - keys[i - 1][0]) / Math.max(1, keys[i][0] - keys[i - 1][0]), 0, 1));
  return at;
}

function play(scene) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), motionButton = $('#motion');
  let clock = 0, last = 0, paused = calm.matches, scheduled = false;

  function bake(index) {
    const tile = document.createElement('canvas'), top = index * TILE, height = Math.min(TILE, H - top);
    tile.width = W; tile.height = height;
    tile.style.cssText = `top:${top * PX}px;width:${W * PX}px;height:${height * PX}px`;
    const g = tile.getContext('2d'), image = g.createImageData(W, height), out = new Uint32Array(image.data.buffer);
    for (let j = 0; j < height; j++) for (let x = 0; x < W; x++) out[j * W + x] = scene.soil(x, top + j);
    g.putImageData(image, 0, 0);
    g.translate(0, -top);
    scene.fixtures(g, top - 2, top + height + 2);
    ground.append(tile);
    tiles[index] = tile;
  }
  function bakeNear() {
    const end = Math.ceil(H / TILE) - 1, first = Math.max(0, Math.floor((scrollY / PX - 40) / TILE)), last = Math.min(end, Math.floor(((scrollY + innerHeight) / PX + 40) / TILE));
    for (let i = first; i <= last; i++) if (!tiles[i]) bake(i);
    if (last < end && !tiles[last + 1]) bake(last + 1); // One ahead, so fast scrolling finds it ready.
  }
  function draw(dt) {
    bakeNear();
    const top = clamp(Math.floor(scrollY / PX) - MARGIN, 0, Math.max(0, H - view.h));
    life.style.top = `${top * PX}px`;
    ctx.clearRect(0, 0, view.w, view.h);
    taps = taps.filter(tap => clock - tap.t < 2);
    scene.draw(clock, dt, top);
  }
  function survey() { measure(); scene.survey(); markSection(); schedule(); }

  function tick(now) {
    scheduled = false;
    if (document.hidden) return;
    if (paused) { draw(0); return; }
    schedule();
    if (now - last < 30) return; // About 30 frames a second is plenty for pixels this size.
    const dt = Math.min(.08, (now - last) / 1000);
    last = now; clock += dt;
    draw(dt);
  }
  function schedule() { if (!scheduled) { scheduled = true; requestAnimationFrame(tick); } }
  redraw = schedule;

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

  const links = [...document.querySelectorAll('.bar nav a')], sections = links.map(link => $(link.hash)).filter(Boolean);
  function markSection() {
    if (!sections.length) return;
    let here = -1;
    sections.forEach((section, i) => { if (section.getBoundingClientRect().top < innerHeight * .4) here = i; });
    if (scrollY + innerHeight > document.documentElement.scrollHeight - 80) here = sections.length - 1;
    links.forEach((link, i) => i === here ? link.setAttribute('aria-current', 'location') : link.removeAttribute('aria-current'));
  }
  addEventListener('scroll', () => { markSection(); schedule(); }, { passive: true });
  addEventListener('visibilitychange', schedule);

  addEventListener('pointermove', event => { if (event.pointerType === 'mouse') pointer = { x: (event.clientX - originX) / PX, y: (event.clientY + scrollY) / PX }; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; });
  addEventListener('click', event => { if (!paused && event.detail) taps.push({ x: (event.clientX - originX) / PX, y: (event.clientY + scrollY) / PX, t: clock }); });

  // The world is laid out from the page, so it is laid out again whenever the page changes shape.
  let settling = 0;
  new ResizeObserver(() => { clearTimeout(settling); settling = setTimeout(survey, 60); }).observe(document.body);
  document.documentElement.classList.add('live'); // Stops wait to be lit only when something will light them.
  survey();
  setPaused(paused);
  document.fonts?.ready.then(survey);
}
