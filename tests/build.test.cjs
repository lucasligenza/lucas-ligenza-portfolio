const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { renderSite } = require('../scripts/build.cjs');
const { experience, projects } = require('../src/content.cjs');

const html = renderSite();
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);

test('the build is deterministic and self-contained', () => {
  assert.equal(html, renderSite());
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+rel="stylesheet"|@import/);
  assert.doesNotMatch(html, /\{\{[A-Z]+\}\}|\/\* (?:STYLES|POND) \*\//);
});

test('every stop on both paths is in the page', () => {
  for (const item of experience) assert.ok(ids.includes(`stop-${item.id}`), item.id);
  for (const item of projects) assert.ok(ids.includes(`project-${item.id}`), item.id);
});

test('ids are unique and links within the page lead somewhere', () => {
  assert.equal(new Set(ids).size, ids.length);
  for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(target), target);
});

test('links shared from the first version of the site still land', () => {
  for (const id of ['about', 'projects', 'beyond-work', 'contact', 'project-lunaros', 'project-cache', 'project-kinderverse', 'project-registers', 'project-donors', 'project-portfolio']) {
    assert.ok(ids.includes(id), id);
  }
});

test('media used by the page exists', () => {
  for (const [, file] of html.matchAll(/(?:src|poster)="(\/media\/[^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(__dirname, '../public', file)), file);
  }
});

test('nothing private or local is published', () => {
  assert.doesNotMatch(html, /localhost|127\.0\.0\.1|C:\\Users\\|TODO|GPA|\(\d{3}\) ?\d{3}/);
});
