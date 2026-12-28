// A read-only page that shows which part of Neighborly runs on which port: npm run status
// It never reads .env files and never shows env values or connection strings.
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { pathToFileURL } from 'node:url';

export function readPorts(text = readFileSync(new URL('../config/ports.env', import.meta.url), 'utf8')) {
  return Object.fromEntries([...text.matchAll(/^([A-Z0-9_]+)=(\d+)\s*$/gm)].map(([, k, v]) => [k, Number(v)]));
}

// The parts that may run in Docker: the Compose service name and the registered local ports.
const STORES = [
  { id: 'database', service: 'postgres', name: 'پایگاه دادهٔ اصلی', what: 'کاربرها، سفارش‌ها و رزروها', keys: ['BASE_COMPOSE_POSTGRES_HOST_PORT_DEFAULT', 'DEVELOPMENT_POSTGRES_HOST_PORT'] },
  // Optional: an upload still works without it (routes/upload.ts) and no screen reads /api/media.
  { id: 'media', service: 'postgres-media', name: 'پایگاه دادهٔ عکس‌ها', what: 'فهرست فایل‌های بارگذاری‌شده', keys: ['BASE_COMPOSE_POSTGRES_MEDIA_HOST_PORT', 'DEVELOPMENT_POSTGRES_MEDIA_HOST_PORT'], offNote: 'برنامه و بارگذاری عکس بدون آن کار می‌کنند.' },
  { id: 'redis', service: 'redis', name: 'حافظهٔ سریع (Redis)', what: 'نگه داشتن موقت اطلاعات و وقت‌ها', keys: ['BASE_COMPOSE_REDIS_HOST_PORT', 'DEVELOPMENT_REDIS_HOST_PORT'] },
  // Optional: publish() in lib/bus.ts ignores its absence, but some notices are only made from its messages.
  { id: 'nats', service: 'nats', name: 'پیام‌رسان (NATS)', what: 'خبر دادن بین بخش‌های برنامه', keys: ['BASE_COMPOSE_NATS_CONTAINER_PORT'], offNote: 'برنامه بدون آن کار می‌کند، ولی بعضی اعلان‌های داخل برنامه ساخته نمی‌شوند.' },
];

const OURS = /neighborly|version0\d/i;

export function parseDockerPs(output) {
  return output.split('\n').filter(Boolean).map((line) => {
    const [name, state, published = '', service = '', project = ''] = line.split('\t');
    const ports = [...new Set([...published.matchAll(/:(\d+)->\d+\/tcp/g)].map((m) => Number(m[1])))];
    return { name, running: state === 'running', ports, service, project };
  }).filter((c) => OURS.test(`${c.project} ${c.name}`));
}

/** The project's containers, or null when Docker is missing, stopped or does not answer. */
export function listContainers(run = execFile) {
  const format = ['{{.Names}}', '{{.State}}', '{{.Ports}}', '{{.Label "com.docker.compose.service"}}', '{{.Label "com.docker.compose.project"}}'].join('\t');
  return new Promise((resolve) => {
    run('docker', ['ps', '-a', '--format', format], { timeout: 2000, killSignal: 'SIGKILL' }, (error, stdout) => {
      resolve(error ? null : parseDockerPs(String(stdout)));
    });
  });
}

// /api/ready asks four parts one after the other and gives each up to 2 s.
const READY_TIMEOUT = 9000;

async function get(url, timeout = 1800) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout), redirect: 'manual' });
    const body = await response.text();
    let json = null;
    try { json = JSON.parse(body); } catch { /* a web page */ }
    return { status: response.status, json };
  } catch {
    return null;
  }
}

function isOpen(port) {
  return new Promise((resolve) => {
    const socket = connect({ host: 'localhost', port, autoSelectFamily: true });
    const done = (open) => { socket.destroy(); resolve(open); };
    socket.setTimeout(1000, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

const row = (name, what, port, state, text, extra = {}) => ({ name, what, port, state, text, ...extra });

function pageRow(name, what, port, answer) {
  const up = answer !== null && answer.status < 400;
  return row(name, what, port, up ? 'up' : 'down', up ? 'وصل' : 'قطع', up ? { link: `http://localhost:${port}` } : {});
}

function backendRow(name, what, port, health, ready) {
  if (health?.json?.status !== 'ok') return row(name, what, port, 'down', 'قطع');
  // "degraded" means that only a part that is not required is missing.
  if (!['ready', 'degraded'].includes(ready?.json?.status)) return row(name, what, port, 'down', 'قطع', { note: 'روشن است، ولی آمادهٔ کار نیست.' });
  return row(name, what, port, 'up', 'وصل');
}

// Separate copies of the app with databases of their own.
const OTHER_COPIES = ['neighborly_site', 'neighborly_staging'];

/** `checks` is what the backend's /api/ready says about its parts, or null when it did not answer. */
function storeRow(store, ports, containers, open, checks, backendOn) {
  const check = checks?.[store.id];
  const own = (containers ?? []).filter((c) => c.running && c.service === store.service && !OTHER_COPIES.includes(c.project));
  const published = own.flatMap((c) => c.ports);
  const registered = store.keys.map((key) => ports[key]);
  const listening = [...new Set([...published, ...registered])].filter((port) => open.has(port));
  const connected = check?.status === 'up';
  const port = listening.join('، ') || (connected ? '—' : String(registered[0]));
  const make = (state, text, note) => row(store.name, store.what, port, state, text, note ? { note } : {});

  if (connected) return make('up', 'وصل');
  const running = listening.length > 0 || own.length > 0;
  if (running && !backendOn) return make('up', 'روشن', 'بک‌اند خاموش است، پس اتصال برنامه معلوم نیست.');
  if (running && !checks) return make('down', 'نامعلوم', 'روشن است، ولی بک‌اند جواب نداد که به آن وصل است یا نه.');
  if (running && check) return make('down', 'قطع', 'روشن است، ولی برنامه به آن وصل نیست. بک‌اند را دوباره روشن کنید.');
  if (running) return make('up', 'روشن');
  if (store.offNote) return make('off', 'خاموش و فعلاً لازم نیست', store.offNote);
  return make('down', 'قطع');
}

export async function collect({ ports = readPorts(), http = get, tcp = isOpen, docker = listContainers } = {}) {
  const site = ports.LOCAL_DEVELOPMENT_VITE_HOST_PORT;
  const adminPages = ports.LOCAL_DEVELOPMENT_ADMIN_VITE_HOST_PORT;
  const api = ports.LOCAL_DEVELOPMENT_API_HOST_PORT;
  const adminApi = ports.LOCAL_DEVELOPMENT_ADMIN_HOST_PORT;
  const local = (port, path = '/', timeout) => http(`http://localhost:${port}${path}`, timeout);

  const probes = docker().then(async (containers) => {
    const candidates = new Set([
      ...STORES.flatMap((s) => s.keys.map((key) => ports[key])),
      ...(containers ?? []).flatMap((c) => c.ports),
    ]);
    const results = await Promise.all([...candidates].map(async (port) => [port, await tcp(port)]));
    return { containers, open: new Set(results.filter(([, open]) => open).map(([port]) => port)) };
  });

  const [siteAnswer, adminAnswer, health, ready, adminHealth, adminReady, { containers, open }] = await Promise.all([
    local(site), local(adminPages), local(api, '/api/health'), local(api, '/api/ready', READY_TIMEOUT),
    local(adminApi, '/api/health'), local(adminApi, '/api/ready', READY_TIMEOUT), probes,
  ]);

  const backendOn = health?.json?.status === 'ok';
  const checks = (backendOn && ready?.json?.checks) || null;
  const rows = [
    pageRow('سایت مشتری', 'صفحه‌ای که مشتری می‌بیند', site, siteAnswer),
    pageRow('صفحه‌های مدیر', 'پنل مدیریت', adminPages, adminAnswer),
    backendRow('بک‌اند', 'موتور اصلی برنامه', api, health, ready),
    backendRow('بک‌اند مدیر', 'موتور پنل مدیریت', adminApi, adminHealth, adminReady),
    ...STORES.map((store) => storeRow(store, ports, containers, open, checks, backendOn)),
  ];
  const services = new Set(STORES.map((s) => s.service));
  const others = (containers ?? []).filter((c) => !services.has(c.service) || OTHER_COPIES.includes(c.project));
  return { rows, others, docker: containers !== null };
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const faNumber = (n) => n.toLocaleString('fa-IR');

export function summary(rows) {
  const down = rows.filter((r) => r.state === 'down').length;
  return down ? `${faNumber(down)} سرویس قطع است` : 'همهٔ بخش‌های اصلی وصل است';
}

export function render({ rows, others, docker }, now = new Date()) {
  const e = escapeHtml;
  const card = (r) => `<li class="${e(r.state)}">
<div class="top"><h2>${e(r.name)}</h2><span class="state">${e(r.text)}</span></div>
<p>${e(r.what)} · پورت <bdi>${e(r.port)}</bdi></p>${r.note ? `<p>${e(r.note)}</p>` : ''}${r.link ? `<a href="${e(r.link)}" target="_blank" rel="noopener">باز کردن صفحه</a>` : ''}
</li>`;
  const other = (c) => `<li><bdi>${e(c.name)}</bdi> — ${c.running ? 'روشن' : 'خاموش'}${c.ports.length ? ` — پورت <bdi>${e(c.ports.join(', '))}</bdi>` : ''}</li>`;
  return `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="10">
<title>وضعیت Neighborly</title>
<style>
:root{color-scheme:light dark;--bg:#f4f6fb;--card:#fff;--line:#d9deea;--text:#141826;--muted:#545b73;--up:#067a55;--down:#c62832;--off:#6b7085;--blue:#2b6eff}
@media (prefers-color-scheme:dark){:root{--bg:#0d0f1a;--card:#1e2235;--line:#2a2f4a;--text:#f1f3fb;--muted:#aab0c8;--up:#0fc98a;--down:#ff6b73;--off:#9aa0b8}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:18px/1.7 system-ui,"Segoe UI",Tahoma,sans-serif}
main{max-width:1000px;margin:auto;padding:16px}
h1{font-size:28px;margin:8px 0 0;border-inline-start:6px solid var(--blue);padding-inline-start:12px}
h2{font-size:21px;margin:0}p{margin:4px 0;color:var(--muted)}a{color:var(--blue);font-weight:700;display:inline-block;padding:6px 0}
ul{list-style:none;padding:0;display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))}
li{background:var(--card);border:1px solid var(--line);border-inline-start:8px solid var(--c,var(--line));border-radius:12px;padding:12px 16px}
.up{--c:var(--up)}.down{--c:var(--down)}.off{--c:var(--off)}
.top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px}
.state{color:var(--c);font-weight:700}.state::before{content:"● "}
.warn{background:var(--card);border:2px solid var(--down);border-radius:12px;padding:12px 16px;margin-top:12px}
code{display:inline-block;direction:ltr;user-select:all}
.small{font-size:16px}
</style></head><body><main>
<h1>${e(summary(rows))}</h1>
<p>آخرین بررسی: ${e(now.toLocaleTimeString('fa-IR'))} — هر ۱۰ ثانیه خودش تازه می‌شود.</p>
${docker ? '' : '<div class="warn">داکر جواب نمی‌دهد (شاید خاموش است). برای روشن کردن، در Ubuntu بنویسید: <code>sudo service docker start</code></div>'}
<ul>${rows.map(card).join('')}</ul>
${others.length ? `<h2>ظرف‌های دیگر پروژه در داکر</h2><ul class="small">${others.map(other).join('')}</ul>` : ''}
</main></body></html>`;
}

export function createStatusServer(load = collect) {
  return createServer(async (req, res) => {
    const reply = (status, body, type = 'text/plain') => {
      res.writeHead(status, {
        'content-type': `${type}; charset=utf-8`,
        'cache-control': 'no-store',
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
        'x-content-type-options': 'nosniff',
      });
      res.end(body);
    };
    // Another website must not read this page through a name that points at this computer.
    const port = req.socket.localPort;
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) return reply(403, 'Forbidden');
    if (req.method !== 'GET') return reply(405, 'Method not allowed');
    if (req.url !== '/') return reply(404, 'Not found');
    try {
      reply(200, render(await load()), 'text/html');
    } catch (error) {
      console.error(error.message);
      reply(500, 'Status check failed');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = readPorts().LOCAL_DEVELOPMENT_STATUS_PAGE_HOST_PORT;
  createStatusServer()
    .on('error', (error) => {
      console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. The page may already be open: http://localhost:${port}` : error.message);
      process.exit(1);
    })
    .listen(port, '127.0.0.1', () => console.log(`Status page: http://localhost:${port}`));
}
