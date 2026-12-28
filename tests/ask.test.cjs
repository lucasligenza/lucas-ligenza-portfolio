const test = require('node:test');
const assert = require('node:assert/strict');
const { createHandler, limiter } = require('../api/ask.js');
const { briefing } = require('../src/briefing.cjs');

const reply = (text, stop_reason = 'end_turn') => ({ stop_reason, content: [{ type: 'thinking', thinking: '' }, { type: 'text', text }] });
async function post(handler, body, headers = {}, method = 'POST') {
  const response = { headers: {}, setHeader(name, value) { this.headers[name] = value; }, end(text) { this.body = JSON.parse(text); } };
  await handler({ method, body, headers: { host: 'site.test', origin: 'https://site.test', ...headers } }, response);
  return response;
}
const fake = answer => { const calls = []; return { calls, beta: { messages: { create: async request => { calls.push(request); if (answer instanceof Error) throw answer; return answer; } } } }; };

test('a question is answered from the briefing', async () => {
  const client = fake(reply('Lucas works at IBM.')), response = await post(createHandler({ client }), { question: ' Where? ', before: '' });
  assert.equal(response.statusCode, 200); assert.equal(response.body.answer, 'Lucas works at IBM.');
  assert.equal(client.calls[0].system[0].text, briefing()); assert.equal(client.calls[0].messages[0].content, 'Where?');
});
test('bad requests never reach the model', async () => {
  const client = fake(reply('no')), handler = createHandler({ client });
  assert.equal((await post(handler, { question: 'x' }, {}, 'GET')).statusCode, 405);
  assert.equal((await post(handler, { question: 'x' }, { origin: 'https://elsewhere.test' })).statusCode, 403);
  assert.equal((await post(handler, { question: 'x' }, { origin: undefined })).statusCode, 403);
  for (const body of [null, '{', {}, { question: 5 }, { question: 'x'.repeat(301) }, { question: 'x', before: 'x'.repeat(301) }]) assert.equal((await post(handler, body)).statusCode, 400);
  assert.equal(client.calls.length, 0);
});
test('failures and refusals get a plain answer', async () => {
  assert.match((await post(createHandler({ client: fake(reply('', 'refusal')) }), { question: 'x' })).body.answer, /can’t help/);
  const log = console.error; console.error = () => {};
  try { assert.equal((await post(createHandler({ client: fake(new Error('down')) }), { question: 'x' })).statusCode, 502); } finally { console.error = log; }
});
test('one visitor can only ask so much', () => {
  let now = 1e12; const allow = limiter(() => now);
  for (let i = 0; i < 8; i++) assert.ok(allow('a'));
  assert.ok(!allow('a')); assert.ok(allow('b')); now += 11 * 60 * 1000; assert.ok(allow('a'));
});
test('the briefing holds only what the site shows', () => {
  for (const word of ['OrbitCompute', 'LunarOS', 'ZeroLab', 'TrueRoute', 'GPA', '@']) assert.ok(!briefing().includes(word), word);
});
