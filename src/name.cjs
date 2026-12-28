// The name as pixel lettering: two-pixel strokes nine pixels tall, lantern gold
// with a lighter top edge and a dark drop shadow, like Pondputer's logo.
const GLYPHS = {
  L: ['##....', '##....', '##....', '##....', '##....', '##....', '##....', '##....', '######'],
  U: ['##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  C: ['.#####.', '##...##', '##.....', '##.....', '##.....', '##.....', '##.....', '##...##', '.#####.'],
  A: ['..###..', '.##.##.', '##...##', '##...##', '#######', '##...##', '##...##', '##...##', '##...##'],
  S: ['.#####.', '##...##', '##.....', '##.....', '.#####.', '.....##', '.....##', '##...##', '.#####.'],
  I: ['######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..', '######'],
  G: ['.#####.', '##...##', '##.....', '##.....', '##.####', '##...##', '##...##', '##...##', '.#####.'],
  E: ['######', '##....', '##....', '##....', '#####.', '##....', '##....', '##....', '######'],
  N: ['##...##', '###..##', '####.##', '##.####', '##..###', '##...##', '##...##', '##...##', '##...##'],
  Z: ['#######', '.....##', '....##.', '....##.', '...##..', '..##...', '..##...', '##.....', '#######']
};
const COLOR = { shadow: '#5a3418', top: '#ffe0a8', middle: '#f0b060', low: '#b8732f' };

function nameSvg(words = ['LUCAS', 'LIGENZA']) {
  const runs = { shadow: '', top: '', middle: '', low: '' };
  let width = 0;
  words.forEach((word, line) => {
    const top = line * 12;
    let left = 0;
    for (const letter of word) {
      const rows = GLYPHS[letter];
      rows.forEach((row, y) => [...row].forEach((mark, x) => {
        if (mark !== '#') return;
        const px = left + x, py = top + y;
        runs.shadow += `M${px + 1} ${py + 1}h1v1h-1z`;
        const tone = rows[y - 1]?.[x] !== '#' ? 'top' : y >= 6 ? 'low' : 'middle';
        runs[tone] += `M${px} ${py}h1v1h-1z`;
      }));
      left += rows[0].length + 2;
    }
    width = Math.max(width, left - 1);
  });
  const height = words.length * 12 - 2;
  const paths = Object.entries(runs).map(([tone, d]) => `<path fill="${COLOR[tone]}" d="${d}"/>`).join('');
  return `<svg class="name" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges" aria-hidden="true">${paths}</svg>`;
}

module.exports = { nameSvg };
