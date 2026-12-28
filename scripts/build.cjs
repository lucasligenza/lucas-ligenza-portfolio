const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { experience, projects, toolkit } = require('../src/content.cjs');
const { plainJob, plainProject, plainSkills, experienceStop, projectStop, toolCard, part, facts, list, escape, icon } = require('../src/render.cjs');
const { pages } = require('../src/pages.cjs');
const { nameSvg } = require('../src/name.cjs');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, 'src', file), 'utf8');

const FONTS = [
  ['Pixelify Sans', 400, 'pixelify-sans-latin-400-normal.woff2'],
  ['Pixelify Sans', 600, 'pixelify-sans-latin-600-normal.woff2'],
  ['IBM Plex Sans', 400, 'ibm-plex-sans-latin-400-normal.woff2'],
  ['IBM Plex Sans', 600, 'ibm-plex-sans-latin-600-normal.woff2']
];

// Replace literally: content and source code may include dollar signs.
function insert(source, marker, value) {
  if (!source.includes(marker)) throw new Error(`Missing build marker: ${marker}`);
  return source.replace(marker, () => value);
}

// Fonts travel inside the page, so it needs no other request to look right.
const fontFaces = () => FONTS.map(([family, weight, file]) => {
  const data = fs.readFileSync(path.join(root, 'src/fonts', file)).toString('base64');
  return `@font-face{font-family:'${family}';font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${data}) format('woff2')}`;
}).join('\n');

// Where the terminal can go.
const places = [
  { id: 'experience', label: 'my experience', names: ['experience', 'work', 'jobs'] }, { id: 'projects', label: 'the projects', names: ['projects', 'project'] },
  { id: 'toolkit', label: 'the skills', names: ['skills', 'tools', 'toolkit'] }, { id: 'contact', label: 'the contact sign', names: ['contact', 'email', 'linkedin'] }, { id: 'top', label: 'the top', names: ['top', 'home', 'start'] },
  ...experience.map(item => ({ id: `stop-${item.id}`, label: item.place, names: [item.place.toLowerCase(), item.id, item.id.replaceAll('-', ' ')] })),
  ...projects.filter(item => !item.live).map(item => ({ id: `project-${item.id}`, label: item.name, names: [item.id, item.name.toLowerCase()], ...(pages.some(page => page.id === item.id) && { page: `/projects/${item.id}/` }) }))
];

const boardScript = () => {
  const script = `{\n'use strict';\nconst PLACES = ${JSON.stringify(places)};\n${read('stage.js')}\n${read('github.js')}\n${read('motifs.js')}\n${read('sound.js')}\n${read('play.js')}\n${read('board.js')}\n${read('puzzle.js')}\n${read('terminal.js')}}`;
  new vm.Script(script, { filename: 'site.js' });
  return script;
};
const styles = () => `${fontFaces()}\n${read('style.css')}`;

function renderSite() {
  let html = read('index.html');
  for (const [marker, value] of [
    ['/* STYLES */', styles()],
    ['{{NAME}}', nameSvg()],
    ['{{EXPERIENCE}}', experience.map(experienceStop).join('\n')],
    ['{{PROJECTS}}', projects.map(projectStop).join('\n')],
    ['{{TOOLKIT}}', toolkit.map(toolCard).join('\n')],
    ['/* SCRIPT */', boardScript()]
  ]) html = insert(html, marker, value);
  return html;
}

function renderPage(page) {
  const button = (link, main) => `<a class="button${main ? ' main' : ''}" href="${link.href}"${link.href.startsWith('/') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${escape(link.label)}</a>`;
  let html = read('page.html');
  for (const [marker, value] of [
    ['/* STYLES */', styles()], ['/* SCRIPT */', boardScript()],
    ['{{KIND}}', escape(page.kind)], ['{{FACTS}}', facts(page.facts)], ['{{TAGS}}', list(page.tags, 'tags')], ['{{LINKS}}', page.links.map(link => button(link, true)).join('')],
    ['{{LOGO}}', page.logo ? `<img class="icon" src="${page.logo}" width="180" height="180" alt="">` : icon(page.icon)],
    ['{{PARTS}}', page.parts.map(part).join('\n')], ['{{NEXT}}', `Next: ${escape(page.next.label)}`], ['{{SIGN}}', page.next.sign],
    ['{{NEXTLINKS}}', button({ label: `See ${page.next.label}`, href: page.next.href }, true) + button({ label: 'All projects', href: '/#projects' })]
  ]) html = insert(html, marker, value);
  return html.replaceAll('{{PLAIN}}', () => escape(page.name)).replaceAll('{{INTRO}}', () => escape(page.intro)).replaceAll('{{ID}}', () => page.id);
}

function renderFacts() {
  const [, email] = read('index.html').match(/mailto:([^"?]+)/);
  let html = read('facts.html').replaceAll('{{EMAIL}}', () => email);
  for (const [marker, value] of [['{{EXPERIENCE}}', experience.map(plainJob)], ['{{PROJECTS}}', projects.map(plainProject)], ['{{TOOLKIT}}', toolkit.map(plainSkills)]]) html = insert(html, marker, value.join('\n'));
  return html;
}

function build() {
  const html = renderSite();
  const output = path.join(root, 'dist');
  fs.rmSync(output, { recursive: true, force: true });
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, 'index.html'), html);
  fs.mkdirSync(path.join(output, 'facts'));
  fs.writeFileSync(path.join(output, 'facts/index.html'), renderFacts());
  for (const page of pages) {
    fs.mkdirSync(path.join(output, 'projects', page.id), { recursive: true });
    fs.writeFileSync(path.join(output, 'projects', page.id, 'index.html'), renderPage(page));
  }
  // Static files (favicon, crawler directives, project media) are served beside the page.
  fs.cpSync(path.join(root, 'public'), output, { recursive: true });
  console.log(`Built dist/index.html (${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB).`);
}

if (require.main === module) build();
module.exports = { renderFacts, renderSite, renderPage, build };
