// @vitest-environment node
import { request } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { collect, createStatusServer, listContainers, parseDockerPs, readPorts, render, summary } from './status-page.mjs';

const ports = readPorts();
const ok = { status: 200, json: { status: 'ok' } };
const ready = (checks) => ({ status: 200, json: { status: 'degraded', checks } });
const up = { status: 'up' };
const down = { status: 'down' };

async function states({ answers = {}, open = [], containers = [] } = {}) {
  const result = await collect({
    ports,
    http: async (url) => answers[url.replace('http://localhost:', '')] ?? null,
    tcp: async (port) => open.includes(port),
    docker: async () => containers,
  });
  return { ...result, byPort: result.rows.map((r) => r.state) };
}

const api = ports.LOCAL_DEVELOPMENT_API_HOST_PORT;
const database = ports.BASE_COMPOSE_POSTGRES_HOST_PORT_DEFAULT;
const redis = ports.BASE_COMPOSE_REDIS_HOST_PORT;

describe('the state of each part', () => {
  // Order: site, admin pages, backend, admin backend, database, media, Redis, NATS.
  it('is down when nothing runs, and off for the optional parts', async () => {
    const { rows, byPort } = await states();
    expect(byPort).toEqual(['down', 'down', 'down', 'down', 'down', 'off', 'down', 'off']);
    expect(summary(rows)).toBe('۶ سرویس قطع است');
  });

  it('believes the backend about the database and Redis', async () => {
    const { byPort } = await states({
      answers: { [`${api}/api/health`]: ok, [`${api}/api/ready`]: ready({ database: up, redis: down, nats: down }) },
      open: [database, redis],
    });
    expect(byPort.slice(2)).toEqual(['up', 'down', 'up', 'off', 'down', 'off']);
  });

  it('says all is connected when all is', async () => {
    const answers = { [`${ports.LOCAL_DEVELOPMENT_VITE_HOST_PORT}/`]: { status: 200 }, [`${ports.LOCAL_DEVELOPMENT_ADMIN_VITE_HOST_PORT}/`]: { status: 200 } };
    for (const port of [api, ports.LOCAL_DEVELOPMENT_ADMIN_HOST_PORT]) {
      answers[`${port}/api/health`] = ok;
      answers[`${port}/api/ready`] = ready({ database: up, redis: up, nats: down });
    }
    expect(summary((await states({ answers })).rows)).toBe('همهٔ بخش‌های اصلی وصل است');
  });

  it('takes the published port from Docker', async () => {
    const containers = parseDockerPs('neighborly_redis\trunning\t127.0.0.1:61000->6379/tcp\tredis\tversion04\nother_redis\trunning\t0.0.0.0:61001->6379/tcp\tredis\tother');
    const { rows } = await states({ containers, open: [61000, 61001] });
    expect(rows[6]).toMatchObject({ port: '61000', state: 'up' });
  });

  it('does not call a backend that is not ready connected', async () => {
    const { byPort } = await states({ answers: { [`${api}/api/health`]: ok, [`${api}/api/ready`]: { status: 503, json: { status: 'not_ready', checks: { database: down } } } } });
    expect(byPort[2]).toBe('down');
  });

  it('does not say connected when the backend is on but does not finish its check', async () => {
    const { rows } = await states({ answers: { [`${api}/api/health`]: ok }, open: [database] });
    expect(rows[2].state).toBe('down');
    expect(rows[4]).toMatchObject({ state: 'down', text: 'نامعلوم' });
  });

  it('does not take the answer of another program for our page', async () => {
    const { byPort } = await states({ answers: { [`${ports.LOCAL_DEVELOPMENT_VITE_HOST_PORT}/`]: { status: 404 } } });
    expect(byPort[0]).toBe('down');
  });

  it('sees a container without a published port, but not one of another copy', async () => {
    const line = (project) => parseDockerPs(`neighborly_nats\trunning\t4222/tcp\tnats\t${project}`);
    expect((await states({ containers: line('version04') })).byPort[7]).toBe('up');
    expect((await states({ containers: line('neighborly_site') })).byPort[7]).toBe('off');
  });

  it('believes the backend about a container without a published port', async () => {
    const containers = parseDockerPs('neighborly_nats\trunning\t4222/tcp\tnats\tversion04\nneighborly_media\trunning\t\tpostgres-media\tversion04');
    const answers = { [`${api}/api/health`]: ok };
    expect((await states({ containers, answers })).rows[7]).toMatchObject({ state: 'down', text: 'نامعلوم' });
    answers[`${api}/api/ready`] = ready({ database: up, redis: up, nats: down });
    const { rows } = await states({ containers, answers });
    expect(rows[7]).toMatchObject({ state: 'down', text: 'قطع' });
    expect(rows[5]).toMatchObject({ state: 'up', text: 'روشن' });
    expect(rows[5].note).toBeUndefined();
  });

  it('lists the other containers that stopped', async () => {
    const result = await states({ containers: parseDockerPs('neighborly_site-api-1\texited\t\tapi\tneighborly_site') });
    expect(render(result)).toContain('neighborly_site-api-1</bdi> — خاموش');
  });
});

describe('without Docker', () => {
  it.each(['ENOENT', 'stopped'])('still shows the page and the start command (%s)', async (code) => {
    const docker = () => listContainers((_c, _a, _o, done) => done(Object.assign(new Error(code), { code }), ''));
    const html = render(await collect({ ports, http: async () => null, tcp: async () => false, docker }));
    expect(html).toContain('sudo service docker start');
    expect(html).toContain('سایت مشتری');
  });
});

describe('the page', () => {
  it('escapes text', () => {
    const html = render({ rows: [], docker: true, others: [{ name: '<script>x</script>', running: true, ports: [] }] });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&#60;script&#62;');
  });

  let server;
  beforeAll(async () => {
    server = createStatusServer(async () => ({ rows: [], others: [], docker: true }));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  });
  afterAll(() => server.close());

  const ask = (host, method = 'GET') => new Promise((resolve, reject) => {
    const { port } = server.address();
    request({ host: '127.0.0.1', port, method, headers: { host: host.replace('PORT', port) } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject).end();
  });

  it.each(['localhost:PORT', '127.0.0.1:PORT'])('answers %s', async (host) => {
    expect(await ask(host)).toBe(200);
  });

  it.each(['evil.example:PORT', 'localhost', 'localhost:1', 'localhost.evil.example:PORT'])('rejects the host %s', async (host) => {
    expect(await ask(host)).toBe(403);
  });

  it('only reads', async () => {
    expect(await ask('localhost:PORT', 'POST')).toBe(405);
  });
});
