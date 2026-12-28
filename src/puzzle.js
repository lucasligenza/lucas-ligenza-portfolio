// A small Pondputer on its project page: three inputs, three stones, one lantern.
const STONES = { AND: (a, b) => a & b, OR: (a, b) => a | b, NAND: (a, b) => 1 - (a & b), XOR: (a, b) => a ^ b };
const PONDS = [
  { goal: 'Light the lantern only when A, B and C are all on.', want: (a, b, c) => a & b & c },
  { goal: 'Light it when B is on together with A, C or both.', want: (a, b, c) => b & (a | c) },
  { goal: 'Light it unless A, B and C all match.', want: (a, b, c) => Number(!(a === b && b === c)) }
];
const CASES = [...Array(8).keys()].map(n => [n >> 2 & 1, n >> 1 & 1, n & 1]);
const flow = ([a, b, c], [f, g, h]) => { const one = STONES[f](a, b), two = STONES[g](b, c); return [one, two, STONES[h](one, two)]; };
const passes = (stones, pond) => CASES.map(inputs => flow(inputs, stones)[2] === PONDS[pond].want(...inputs));
(() => {
  const el = $('.pond'); if (!el) return;
  const canvas = el.querySelector('canvas'), g = canvas.getContext('2d'), says = el.querySelector('output'), test = el.querySelector('.test'), next = el.querySelector('.next'), marks = [...el.querySelectorAll('.cases li')];
  const switches = [...el.querySelectorAll('[data-in]')], stones = [...el.querySelectorAll('[data-stone]')], lantern = el.querySelector('.lantern');
  const still = () => $('#motion').getAttribute('aria-pressed') === 'true';
  let pond = 0, inputs, placed, run = 0, seen = false, clock = 0, last = 0, drawing = false;
  function show() {
    switches.forEach((button, i) => { button.setAttribute('aria-pressed', String(Boolean(inputs[i]))); button.querySelector('b').textContent = inputs[i]; });
    stones.forEach((button, i) => { button.querySelector('b').textContent = placed[i]; });
    if (!drawing) paint();
  }
  function reset() { run += 1; marks.forEach(mark => { mark.className = ''; mark.querySelector('.sr').textContent = 'not tested'; }); test.disabled = false; next.hidden = true; says.textContent = ''; }
  function start() { reset(); inputs = [1, 0, 0]; placed = ['OR', 'AND', 'AND']; el.querySelector('.goal').textContent = `Puzzle ${pond + 1} of ${PONDS.length}. ${PONDS[pond].goal}`; show(); }
  switches.forEach((button, i) => button.addEventListener('click', () => { reset(); inputs[i] = 1 - inputs[i]; sound.tick(); show(); }));
  stones.forEach((button, i) => button.addEventListener('click', () => { reset(); const names = Object.keys(STONES); placed[i] = names[(names.indexOf(placed[i]) + 1) % names.length]; sound.tick(); show(); }));
  next.addEventListener('click', () => { pond = (pond + 1) % PONDS.length; start(); stones[0].focus(); });
  test.addEventListener('click', async () => {
    reset(); const mine = run, results = passes(placed, pond); test.disabled = true; says.textContent = 'Testing all eight cases.';
    for (let i = 0; i < 8; i++) {
      inputs = [...CASES[i]]; show(); if (!still()) await new Promise(done => setTimeout(done, 380)); if (mine !== run) return;
      marks[i].className = results[i] ? 'good' : 'bad'; marks[i].querySelector('.sr').textContent = results[i] ? 'right' : 'wrong'; sound.tick();
    }
    test.disabled = false; const wrong = results.filter(right => !right).length;
    if (wrong) { says.textContent = `${wrong} of 8 cases ${wrong === 1 ? 'is' : 'are'} wrong. Swap a stone and test again.`; return; }
    sound.sign(); next.hidden = false; next.textContent = pond === PONDS.length - 1 ? 'Start again' : 'Next puzzle';
    says.textContent = pond === PONDS.length - 1 ? 'All three solved. The full game has 51 levels.' : 'Every case is right.';
  });
  function paint() {
    const area = canvas.getBoundingClientRect(), W = Math.round(area.width / PX), H = Math.round(area.height / PX); if (!W) return;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const spot = item => { const r = item.getBoundingClientRect(); return { l: Math.round((r.left - area.left) / PX), r: Math.round((r.right - area.left) / PX), y: Math.round((r.top + r.height / 2 - area.top) / PX) }; };
    rect(g, '#0b1c2c', 0, 0, W, H);
    for (let y = 0; y < H; y += 2) for (let x = y % 4; x < W; x += 4) { const v = noise(x / 16 + clock * .15, y / 9, 41); if (v > .66) dot(g, v > .76 ? '#1d4a63' : '#143449', x, y, 2, 1); }
    const [A, B, C] = switches.map(spot), [S, T, U] = stones.map(spot), L = spot(lantern), lx = Math.round((L.l + L.r) / 2), [one, two, out] = flow(inputs, placed);
    const x1 = Math.round((B.r + S.l) / 2), x2 = Math.round((S.r + U.l) / 2);
    const channels = [
      [inputs[0], [A.r, A.y], [x1, A.y], [x1, S.y - 4], [S.l, S.y - 4]], [inputs[1], [B.r, B.y], [x1, B.y], [x1, S.y + 4], [S.l, S.y + 4]],
      [inputs[1], [B.r, B.y], [x1, B.y], [x1, T.y - 4], [T.l, T.y - 4]], [inputs[2], [C.r, C.y], [x1, C.y], [x1, T.y + 4], [T.l, T.y + 4]],
      [one, [S.r, S.y], [x2, S.y], [x2, U.y - 4], [U.l, U.y - 4]], [two, [T.r, T.y], [x2, T.y], [x2, U.y + 4], [U.l, U.y + 4]], [out, [U.r, U.y], [lx, U.y]]
    ];
    const legs = points => { let long = 0; return points.slice(1).map((r, i) => { const q = points[i], leg = [q, r, long, Math.abs(r[0] - q[0]) + Math.abs(r[1] - q[1])]; long += leg[3]; return leg; }); };
    for (const [grow, dry, wet] of [[3, '#07121c', '#07121c'], [2, '#1a4459', '#2f86a3']]) for (const lit of [0, 1]) for (const [on, ...points] of channels) if (Number(on) === lit) for (const [q, r] of legs(points)) rect(g, on ? wet : dry, Math.min(q[0], r[0]) - grow + 1, Math.min(q[1], r[1]) - grow + 1, Math.abs(r[0] - q[0]) + grow * 2 - 1, Math.abs(r[1] - q[1]) + grow * 2 - 1);
    // Koi swim wherever the water carries a 1.
    for (const [on, ...points] of channels) if (on) {
      const path = legs(points), long = path.at(-1)[2] + path.at(-1)[3];
      for (let k = 5; k < long; k += 13) {
        const s = (k + clock * 15) % long, [q, r, from, n] = path.findLast(leg => leg[2] <= s && leg[3]) || path[0], u = (s - from) / (n || 1), x = Math.round(mix(q[0], r[0], u)), y = Math.round(mix(q[1], r[1], u)), dx = Math.sign(r[0] - q[0]), dy = Math.sign(r[1] - q[1]), wag = Math.sin(clock * 9 + k) > 0 ? 1 : -1;
        dot(g, '#fff3dc', x + dx, y + dy, 1); dot(g, '#ff8a3c', x, y, 1); dot(g, '#fff3dc', x - dx, y - dy, 1); dot(g, '#ff8a3c', x - dx * 2, y - dy * 2, 1); dot(g, '#ffb27a', x - dx * 3 + (dy ? wag : 0), y - dy * 3 + (dx ? wag : 0), 1);
      }
    }
    rect(g, '#3a4652', lx - 4, U.y + 6, 9, 3); rect(g, '#4d5b68', lx - 5, U.y - 8, 11, 2); rect(g, '#4d5b68', lx - 3, U.y - 10, 7, 2);
    rect(g, out ? '#ffd98a' : '#1b2935', lx - 4, U.y - 6, 9, 12); rect(g, out ? '#fffbe6' : '#111d28', lx - 2, U.y - 4, 5, 8);
    if (out) { const f = g.createRadialGradient(lx, U.y, 2, lx, U.y, 26); f.addColorStop(0, 'rgba(255,196,92,.5)'); f.addColorStop(1, 'rgba(255,196,92,0)'); g.fillStyle = f; g.fillRect(lx - 26, U.y - 26, 52, 52); }
  }
  function swim(now) {
    if (!seen) { drawing = false; return; }
    requestAnimationFrame(swim); if (now - last < 32) return;
    if (!still()) clock += Math.min(.1, (now - last) / 1000); last = now; paint();
  }
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; if (seen && !drawing) { drawing = true; requestAnimationFrame(swim); } }).observe(canvas);
  start();
})();
