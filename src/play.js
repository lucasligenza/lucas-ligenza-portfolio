// The playable circuit beside Pondputer: three switches, two gates and a lamp.
// The switches are ordinary buttons. The board draws the wires between them.
const GATES = { AND: (a, b) => a & b, OR: (a, b) => a | b, XOR: (a, b) => a ^ b, NAND: (a, b) => 1 - (a & b) };
const solve = ({ inputs: [a, b, c], gates: [f, g] }) => { const first = GATES[f](a, b); return [first, GATES[g](first, c)]; };
const bench = (() => {
  const el = $('.gate'); if (!el) return null;
  const state = { inputs: [1, 0, 0], gates: ['AND', 'OR'] }, switches = [...el.querySelectorAll('[data-in]')], swaps = [...el.querySelectorAll('[data-gate]')], says = el.querySelector('output');
  let changed = -9, out = [0, 0];
  function show(heard = true) {
    const before = out[1]; out = solve(state); if (heard) sound.lamp(out[1] && !before);
    switches.forEach((button, i) => { const on = state.inputs[i]; button.setAttribute('aria-pressed', String(Boolean(on))); button.querySelector('b').textContent = on; });
    swaps.forEach((button, i) => { button.querySelector('b').textContent = state.gates[i]; });
    says.textContent = out[1] ? 'The lamp is on.' : 'The lamp is off.';
    changed = performance.now(); redraw();
  }
  switches.forEach((button, i) => button.addEventListener('click', () => { state.inputs[i] = 1 - state.inputs[i]; show(); }));
  swaps.forEach((button, i) => button.addEventListener('click', () => { const names = Object.keys(GATES); state.gates[i] = names[(names.indexOf(state.gates[i]) + 1) % names.length]; show(); }));
  show(false);
  let at, pins, lamp;
  return {
    survey() { at = box(el); pins = [...switches, ...swaps].map(box); const spot = box(el.querySelector('.lamp')); lamp = mid(spot); return at; },
    draw(g, p, top, t, lit) {
      const [A, B, C, one, two] = pins, y = b => Math.round(b.y + b.h / 2 - top), right = b => Math.round(b.x + b.w), left = b => Math.round(b.x), [a, b, c] = state.inputs, [m, z] = out;
      rect(g, lit ? '#a87a35' : '#3b2c57', at.x, at.y - top, at.w, at.h); rect(g, '#0c0815', at.x + 1, at.y - top + 1, at.w - 2, at.h - 2);
      const wire = (on, ...pts) => {
        const color = !lit ? p.low : on ? p.hi : p.low; let long = 0; const legs = [];
        for (let i = 1; i < pts.length; i++) { const [q, r] = [pts[i - 1], pts[i]]; for (const o of [0, 1]) line(g, color, q[0] + (q[0] === r[0] ? o : 0), q[1] + (q[0] === r[0] ? 0 : o), r[0] + (q[0] === r[0] ? o : 0), r[1] + (q[0] === r[0] ? 0 : o)); legs.push([q, r, long]); long += Math.abs(r[0] - q[0]) + Math.abs(r[1] - q[1]); }
        if (on && lit) for (let k = 0; k < long; k += 16) { const s = (k + t * 34) % long, [q, r, from] = legs.findLast(leg => leg[2] <= s), n = Math.max(1, Math.abs(r[0] - q[0]) + Math.abs(r[1] - q[1])), u = (s - from) / n; type(g, p.alt, '1', mix(q[0], r[0], u) - 1, mix(q[1], r[1], u) - 6); dot(g, '#fffbe6', mix(q[0], r[0], u) - 1, mix(q[1], r[1], u), 3, 2); }
      };
      const x1 = Math.round((right(A) + left(one)) / 2), x2 = Math.round((right(one) + left(two)) / 2);
      wire(a, [right(A), y(A)], [x1, y(A)], [x1, y(one) - 4], [left(one), y(one) - 4]); wire(b, [right(B), y(B)], [x1 - 4, y(B)], [x1 - 4, y(one) + 4], [left(one), y(one) + 4]);
      wire(m, [right(one), y(one)], [x2, y(one)], [x2, y(two) - 4], [left(two), y(two) - 4]); wire(c, [right(C), y(C)], [x2 - 4, y(C)], [x2 - 4, y(two) + 4], [left(two), y(two) + 4]);
      wire(z, [right(two), y(two)], [lamp.x - 7, y(two)]);
      const L = lamp.y - top, on = z && lit, fresh = clamp(1 - (performance.now() - changed) / 500, 0, 1);
      rect(g, '#8f8aa0', lamp.x - 3, L + 6, 7, 5); rect(g, '#5b5668', lamp.x - 3, L + 8, 7, 1); disc(g, lamp.x, L, 7, on ? '#ffd98a' : '#2a2140'); disc(g, lamp.x, L, 4, on ? '#fffbe6' : '#1b1430');
      if (on) { glow(lamp.x, L, 34 + fresh * 26, '255,196,92', .8); for (let i = 0; i < 8; i++) { const q = i / 8 * Math.PI * 2 + t * .3; line(g, '#ffd98a', lamp.x + Math.cos(q) * 10, L + Math.sin(q) * 10, lamp.x + Math.cos(q) * 13, L + Math.sin(q) * 13); } }
    }
  };
})();
