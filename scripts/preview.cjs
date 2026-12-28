const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const output = path.resolve(__dirname, '../dist');
const portIndex = process.argv.indexOf('--port');
const port = Number(portIndex < 0 ? process.env.PORT || 4173 : process.argv[portIndex + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Use a port between 1 and 65535.');
if (!fs.existsSync(path.join(output, 'index.html'))) throw new Error('Run npm run build before previewing.');

// Only production artifacts are served, never source, drafts, or local preview history.
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
  ['/robots.txt', ['robots.txt', 'text/plain; charset=utf-8']],
  ['/og.png', ['og.png', 'image/png']],
  ['/Lucas-Ligenza-Resume.pdf', ['Lucas-Ligenza-Resume.pdf', 'application/pdf']],
  ['/facts/', ['facts/index.html', 'text/html; charset=utf-8']],
  ['/projects/pondputer/', ['projects/pondputer/index.html', 'text/html; charset=utf-8']],
  ['/projects/kinderverse/', ['projects/kinderverse/index.html', 'text/html; charset=utf-8']],
  ['/media/pondputer-adder.mp4', ['media/pondputer-adder.mp4', 'video/mp4']],
  ['/media/pondputer.webp', ['media/pondputer.webp', 'image/webp']],
  ['/media/pondputer-logo.png', ['media/pondputer-logo.png', 'image/png']]
]);
const ask = require('../api/ask.js');
const server = http.createServer((request, response) => {
  if (request.url === '/api/ask') {
    const parts = []; request.on('data', part => parts.push(part)).on('end', () => { request.body = Buffer.concat(parts).toString(); ask(request, response); });
    return;
  }
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
    return;
  }
  const url = new URL(request.url, 'http://127.0.0.1');
  const file = files.get(url.pathname);
  if (!file) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  fs.readFile(path.join(output, file[0]), (error, content) => {
    if (error) {
      response.writeHead(500).end('Build output unavailable. Run npm run build.');
      return;
    }
    const headers = {
      'Content-Type': file[1],
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin'
    };
    // Browsers request video in byte ranges to start playback and seek.
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range || '');
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(content.length - Number(range[2]), 0);
      const end = range[1] && range[2] ? Math.min(Number(range[2]), content.length - 1) : content.length - 1;
      if (start > end || start >= content.length) {
        response.writeHead(416, { 'Content-Range': `bytes */${content.length}` }).end();
        return;
      }
      response.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${content.length}`, 'Content-Length': end - start + 1 });
      response.end(request.method === 'HEAD' ? undefined : content.subarray(start, end + 1));
      return;
    }
    response.writeHead(200, { ...headers, 'Content-Length': content.length });
    response.end(request.method === 'HEAD' ? undefined : content);
  });
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Try npm run preview -- --port 4174.` : error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => console.log(`Production preview: http://localhost:${port}/`));
