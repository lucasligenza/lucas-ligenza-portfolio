// Answers a visitor's question from what the site already says. Runs on Vercel, where
// ANTHROPIC_API_KEY is set. Without the key it says so, and the terminal's commands still work.
const Anthropic = require('@anthropic-ai/sdk');
const { briefing } = require('../src/briefing.cjs');

const MODEL = process.env.ASK_MODEL || 'claude-opus-5-6';
const LONGEST = 300, WINDOW = 10 * 60 * 1000, PER_VISITOR = 8, PER_DAY = 200;

// These counts live in one running copy of the function, so they slow abuse rather than cap cost.
// The hard limit is the monthly spend limit on the key itself.
function limiter(now = Date.now) {
  const visitors = new Map(); let day = '', today = 0;
  return who => {
    const at = now(), date = new Date(at).toISOString().slice(0, 10);
    if (date !== day) { day = date; today = 0; }
    for (const [key, times] of visitors) if (at - times.at(-1) > WINDOW) visitors.delete(key);
    const recent = (visitors.get(who) || []).filter(time => at - time < WINDOW);
    if (recent.length >= PER_VISITOR || today >= PER_DAY) return false;
    visitors.set(who, [...recent, at]); today += 1; return true;
  };
}

const text = value => typeof value === 'string' ? value.trim() : '';

function createHandler({ client, allow = limiter() } = {}) {
  return async function ask(request, response) {
    const send = (status, body) => { response.statusCode = status; response.setHeader('Content-Type', 'application/json'); response.setHeader('Cache-Control', 'no-store'); response.end(JSON.stringify(body)); };
    if (request.method !== 'POST') { response.setHeader('Allow', 'POST'); return send(405, { error: 'method' }); }
    let origin; try { origin = new URL(request.headers.origin).host; } catch { origin = ''; }
    if (origin !== request.headers.host) return send(403, { error: 'origin' });
    let body; try { body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body; } catch { body = null; }
    const question = text(body?.question), before = text(body?.before);
    if (!question || question.length > LONGEST || before.length > LONGEST) return send(400, { error: 'question' });
    if (!client && !process.env.ANTHROPIC_API_KEY) return send(503, { error: 'off' });
    if (!allow(String(request.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown')) return send(429, { error: 'busy' });
    try {
      client ||= new Anthropic({ timeout: 25000, maxRetries: 1 });
      const message = await client.beta.messages.create({
        model: MODEL, max_tokens: 1500, output_config: { effort: 'low' },
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
        system: [{ type: 'text', text: briefing(), cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: before ? `My last question was: ${before}\n\nMy question now: ${question}` : question }]
      });
      const answer = message.content.filter(block => block.type === 'text').map(block => block.text).join('').trim();
      if (message.stop_reason === 'refusal' || !answer) return send(200, { answer: 'I can’t help with that one. Try asking about Lucas’s work or projects.' });
      return send(200, { answer });
    } catch (error) {
      if (error instanceof Anthropic.RateLimitError) return send(429, { error: 'busy' });
      console.error('ask failed', error instanceof Anthropic.APIError ? error.status : error.name);
      return send(502, { error: 'failed' });
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports.limiter = limiter;
