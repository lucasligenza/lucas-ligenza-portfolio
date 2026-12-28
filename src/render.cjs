// Turns content.cjs into the HTML of the two paths.
const icons = require('./icons.cjs');

const escape = text => String(text).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function icon(name) {
  const { palette, rows } = icons[name] || (() => { throw new Error(`Unknown icon: ${name}`); })();
  const width = Math.max(...rows.map(row => row.length));
  const paths = {};
  rows.forEach((row, y) => [...row].forEach((mark, x) => {
    if (mark === '.') return;
    if (!palette[mark]) throw new Error(`Icon ${name} uses "${mark}", which has no color.`);
    paths[palette[mark]] = (paths[palette[mark]] || '') + `M${x} ${y}h1v1h-1z`;
  }));
  const body = Object.entries(paths).map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('');
  return `<svg class="icon" viewBox="0 0 ${width} ${rows.length}" style="--w:${width}" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;
}

const external = link => `<a href="${escape(link.href)}" target="_blank" rel="noopener noreferrer">${escape(link.label)}</a>`;
const list = (items, name) => `<ul class="${name}">${items.map(item => `<li>${escape(item)}</li>`).join('')}</ul>`;
const paragraphs = text => text.map(line => `<p>${escape(line)}</p>`).join('');
const time = ([iso, label]) => iso ? `<time datetime="${iso}">${escape(label)}</time>` : escape(label);

const stop = (item, inside, id) => `<li class="stop" id="${id}">
<div class="mark-spot">${icon(item.icon)}</div>
<article class="card">${item.anchor ? `<span id="${item.anchor}"></span>` : ''}${inside}</article>
</li>`;

function experienceStop(item) {
  const dates = item.from ? `${time(item.from)} to ${time(item.to)}` : time(item.to);
  return stop(item, `<p class="when">${dates}</p><h3>${escape(item.place)}</h3><p class="sub">${escape(item.role)}</p>
${paragraphs(item.text)}${item.points ? list(item.points, 'points') : ''}${list(item.tags, 'tags')}`, `stop-${item.id}`);
}

function projectStop(item) {
  const media = item.image
    ? `<img src="${item.image.src}" width="${item.image.width}" height="${item.image.height}" alt="${escape(item.image.alt)}" loading="lazy">`
    : item.video
      ? `<video controls playsinline preload="none" poster="${item.video.poster}" aria-label="${escape(item.video.label)}"><source src="${item.video.src}" type="video/mp4"><a href="${item.video.src}">Download the walkthrough</a></video>`
      : '';
  const status = item.status ? ` <span class="status ${item.status}">[${item.status}]</span>` : '';
  return stop(item, `<p class="when">${escape(item.kind)}${status}</p><h3>${escape(item.name)}</h3>
${media}${paragraphs(item.text)}${item.more ? `<details><summary>How it works</summary>${list(item.more, 'points')}</details>` : ''}${list(item.tags, 'tags')}
${item.links ? `<p class="links">${item.links.map(external).join('')}</p>` : ''}`, `project-${item.id}`);
}

const interest = item => `<li class="card">${icon(item.icon)}<h3>${escape(item.name)}</h3><p>${escape(item.text)}</p></li>`;

module.exports = { icon, experienceStop, projectStop, interest };
