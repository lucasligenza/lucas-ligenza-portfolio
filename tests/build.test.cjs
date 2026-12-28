const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { renderFacts, renderSite, renderPage } = require('../scripts/build.cjs');
const { experience, projects } = require('../src/content.cjs');

const { pages } = require('../src/pages.cjs');

const html = renderSite(), projectPages = pages.map(renderPage), factsPage = renderFacts(), all = [html, factsPage, ...projectPages];
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);

test('the build is deterministic and self-contained', () => {
  assert.equal(html, renderSite());
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+rel="stylesheet"|@import/);
  assert.doesNotMatch(html, /\{\{[A-Z]+\}\}|\/\* (?:STYLES|SCRIPT) \*\//);
});

test('every stop is in the page', () => {
  for (const item of experience) assert.ok(ids.includes(`stop-${item.id}`), item.id);
  for (const item of projects) assert.ok(ids.includes(`project-${item.id}`), item.id);
});

test('ids are unique and links within the page lead somewhere', () => {
  assert.equal(new Set(ids).size, ids.length);
  for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(target), target);
});

test('links shared from the first version of the site still land', () => {
  for (const id of ['about', 'projects', 'contact', 'project-kinderverse', 'project-registers', 'project-donors', 'project-portfolio']) {
    assert.ok(ids.includes(id), id);
  }
});

test('media used by the page exists', () => {
  for (const [, file] of all.join('').matchAll(/(?:src|poster)="(\/media\/[^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(__dirname, '../public', file)), file);
  }
});

test('nothing private or local is published', () => {
  for (const page of all) assert.doesNotMatch(page, /localhost|127\.0\.0\.1|C:\\Users\\|TODO|GPA|\(\d{3}\) ?\d{3}/);
});

test('links between pages lead somewhere', () => {
  for (const [, href] of all.join('').matchAll(/href="(\/[^"]*)"/g)) {
    const [file, id] = href.split('#'), page = pages.find(item => file === `/projects/${item.id}/`);
    if (file === '/facts/' || href.startsWith('//')) continue;
    if (file === '/' || page) { if (id) assert.ok(ids.includes(id), href); } else assert.ok(fs.existsSync(path.join(__dirname, '../public', file)), href);
  }
});

test('project pages are complete', () => {
  for (const page of projectPages) assert.doesNotMatch(page, /\{\{[A-Z]+\}\}|\/\* (?:STYLES|SCRIPT) \*\//);
});

test('the playable circuit follows the truth tables', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/play.js'), 'utf8').split('const bench')[0];
  const solve = new Function(`${source}; return solve;`)();
  for (const [f, g, table] of [['AND', 'OR', '01010111'], ['XOR', 'NAND', '11101011'], ['OR', 'AND', '00010101']]) {
    const rows = [...Array(8).keys()].map(n => solve({ inputs: [n >> 2 & 1, n >> 1 & 1, n & 1], gates: [f, g] })[1]).join('');
    assert.equal(rows, table, `${f} then ${g}`);
  }
});

test('the recruiter view is small, complete and has no script', () => {
  const { experience, projects } = require('../src/content.cjs');
  assert.ok(Buffer.byteLength(factsPage) < 20000);
  assert.doesNotMatch(factsPage, /<script|\{\{/);
  for (const item of experience) assert.ok(factsPage.includes(item.role.replaceAll('&', '&amp;')), item.role);
  for (const item of projects.filter(entry => !entry.live)) assert.ok(factsPage.includes(item.name), item.name);
});

test('every small puzzle can be solved, and none starts solved', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/puzzle.js'), 'utf8').split('\n(() => {')[0];
  const { STONES, PONDS, passes } = new Function(`${source}; return { STONES, PONDS, passes };`)();
  const names = Object.keys(STONES), sets = names.flatMap(f => names.flatMap(g => names.map(h => [f, g, h])));
  PONDS.forEach((pond, i) => {
    assert.ok(sets.some(set => passes(set, i).every(Boolean)), pond.goal);
    assert.ok(!passes(['OR', 'AND', 'AND'], i).every(Boolean), pond.goal);
  });
});
