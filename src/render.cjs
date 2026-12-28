// Turns content.cjs into the HTML of the stops.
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

const external = link => link.href.startsWith('/') ? `<a href="${link.href}">${escape(link.label)}</a>` : `<a href="${escape(link.href)}" target="_blank" rel="noopener noreferrer">${escape(link.label)}</a>`;
const list = (items, name) => `<ul class="${name}">${items.map(item => `<li>${escape(item)}</li>`).join('')}</ul>`;
const paragraphs = text => text.map(line => `<p>${escape(line)}</p>`).join('');
const time = ([iso, label]) => iso ? `<time datetime="${iso}">${escape(label)}</time>` : escape(label);

const GATE = `<div class="gate" data-quiet role="group" aria-label="A circuit to play with">
<p>Your turn: flip a switch or tap a gate to swap it.</p>
${['A', 'B', 'C'].map((name, i) => `<button type="button" data-in="${i}" aria-pressed="false">${name} <b>0</b></button>`).join('')}${['First', 'Second'].map((name, i) => `<button type="button" data-gate="${i}"><span class="sr">${name} gate: </span><b>AND</b></button>`).join('')}
<span class="lamp" aria-hidden="true"></span><output class="sr"></output>
</div>`;

const stop = (item, inside, id) => `<li${item.show ? ` data-show="${item.show}"` : ''} class="stop${item.play ? ' playable' : ''}" id="${id}">
<div class="mark-spot">${item.show ? '' : item.logo ? `<img class="icon" src="${item.logo}" width="132" height="132" alt="">` : icon(item.icon)}</div>
<article class="card">${item.anchor ? `<span id="${item.anchor}"></span>` : ''}${inside}</article>${item.play ? GATE : ''}
</li>`;

function experienceStop(item) {
  const dates = item.from ? `${time(item.from)} to ${time(item.to)}` : time(item.to);
  return stop(item, `<p class="when">${dates}</p><h3>${escape(item.place)}</h3><p class="sub">${escape(item.role)}</p>
${paragraphs(item.text)}${item.points ? list(item.points, 'points') : ''}${item.tags ? list(item.tags, 'tags') : ''}`, `stop-${item.id}`);
}

function projectStop(item) {
  const media = item.image
    ? `<img src="${item.image.src}" width="${item.image.width}" height="${item.image.height}" alt="${escape(item.image.alt)}" loading="lazy">`
    : '';
  const status = item.status ? ` <span class="status ${item.status}">[${item.status}]</span>` : '';
  return stop(item, `<p class="when">${escape(item.kind)}${status}</p><h3>${escape(item.name)}</h3>
${media}${paragraphs(item.text)}${item.live ? '<p id="commits" aria-live="polite"></p>' : ''}${item.more ? list(item.more, 'points') : ''}${item.tags ? list(item.tags, 'tags') : ''}
${item.links ? `<p class="links">${item.links.map(external).join('')}</p>` : ''}`, `project-${item.id}`);
}

const toolCard = group => `<li class="card tool"><h3>${escape(group.name)}</h3>${list(group.items, 'kit')}</li>`;

// The recruiter view: the same content with nothing around it.
const plainJob = item => `<article><div class="top"><h3>${escape(item.place)}</h3><span class="when">${item.from ? `${time(item.from)} to ${time(item.to)}` : time(item.to)}</span></div><p>${escape(item.role)}</p>${item.text.length || item.points ? `<ul>${[...item.text, ...(item.points || [])].map(line => `<li>${escape(line)}</li>`).join('')}</ul>` : ''}</article>`;
const plainProject = item => item.live ? '' : `<article><div class="top"><h3>${escape(item.name)}</h3><span class="when">${escape(item.kind)}</span></div>${paragraphs(item.text)}${item.more ? list(item.more, 'points') : ''}${item.links ? `<p class="contact">${item.links.map(external).join('')}</p>` : ''}</article>`;
const plainSkills = group => `<p><strong>${escape(group.name)}:</strong> ${escape(group.items.join(', '))}</p>`;

// A project page: a logo chip, then a chip for each part of the story.
const part = (item, i) => `<li class="stop" id="part-${i + 1}" data-show="${item.show}">
<div class="mark-spot"></div>
<article class="card"><h2>${escape(item.title)}</h2>${paragraphs(item.text)}${item.points ? list(item.points, 'points') : ''}${item.video ? `<video src="${item.video.src}" poster="${item.video.poster}" width="${item.video.width}" height="${item.video.height}" controls muted loop playsinline preload="metadata" aria-label="${escape(item.video.alt)}"></video>` : ''}${item.story ? tale(item.story) : ''}${item.puzzle ? PUZZLE : ''}</article>
</li>`;
const PUZZLE = `<div class="pond" role="group" aria-label="A small Pondputer puzzle">
<p class="goal"></p>
<div class="water"><canvas aria-hidden="true"></canvas>
${['A', 'B', 'C'].map((name, i) => `<button type="button" data-in="${i}" aria-pressed="false">${name} <b>0</b></button>`).join('')}${['Top', 'Bottom', 'Last'].map((name, i) => `<button type="button" data-stone="${i}"><span class="sr">${name} stone: </span><b>AND</b></button>`).join('')}<span class="lantern" aria-hidden="true"></span></div>
<ol class="cases" aria-label="The eight cases">${[...Array(8).keys()].map(n => `<li>${n.toString(2).padStart(3, '0')}<span class="sr">not tested</span></li>`).join('')}</ol>
<div class="actions"><button type="button" class="button main test">Test</button><button type="button" class="button next" hidden>Next puzzle</button></div>
<output></output>
</div>`;
// A story that forks, made of ordinary disclosure widgets so it works anywhere.
const tale = node => `<div class="tale"><p>${escape(node.text)}</p>${(node.choices || []).map(choice => `<details name="${choice.group}"><summary>${escape(choice.label)}</summary>${tale(choice)}</details>`).join('')}</div>`;
const facts = items => `<dl class="facts">${items.map(([n, label]) => `<div><dt>${escape(label)}</dt><dd>${escape(n)}</dd></div>`).join('')}</dl>`;

module.exports = { plainJob, plainProject, plainSkills, part, facts, external, list, escape, toolCard, icon, experienceStop, projectStop };
