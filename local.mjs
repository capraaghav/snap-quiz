// Runs the app on your own computer: node local.mjs
// Vercel does not need this file. It only answers the addresses below.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import quiz from './api/quiz.mjs';

const PORT = 3000;

createServer(async (req, res) => {
  if (req.url === '/') {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(await readFile(new URL('index.html', import.meta.url)));
  } else if (req.url === '/caveat-brush.woff2') {
    res.setHeader('content-type', 'font/woff2');
    res.end(await readFile(new URL('caveat-brush.woff2', import.meta.url)));
  } else if (req.url === '/api/quiz') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = req.method === 'POST' ? Buffer.concat(chunks) : undefined;
    const reply = await quiz.fetch(new Request(`http://localhost:${PORT}/api/quiz`, { method: req.method, body }));
    res.writeHead(reply.status, { 'content-type': 'application/json' });
    res.end(await reply.text());
  } else {
    res.writeHead(404).end();
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Open http://localhost:${PORT}`));
