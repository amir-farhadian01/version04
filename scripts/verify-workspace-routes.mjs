#!/usr/bin/env node
/**
 * scripts/verify-workspace-routes.mjs — LIVE-WORKSPACE-ROUTES-001
 *
 * Explicit opt-in LOCAL black-box regression for the workspace router mounts.
 * Disabled unless RUN001_VERIFY_ROUTES=1 (or --enable) is set.
 *
 *   RUN001_VERIFY_ROUTES=1 node scripts/verify-workspace-routes.mjs
 *   Optional overrides: RUN001_API_BASE=http://127.0.0.1:8080
 *                       RUN001_FIXTURES=/tmp/run001-fixtures.json
 *
 * Guarantees:
 * - Targets ONLY an explicit loopback URL (127.0.0.1/localhost, http) — refuses anything else.
 * - Reads ONLY the manager-created synthetic fixture file (/tmp/run001-fixtures.json);
 *   never reads .env or any real account data.
 * - Logs provider/customer in memory only; never prints tokens, passwords, or bodies.
 * - Payment coverage is GET /finance/stripe-status only; never calls stripe-connect
 *   or any external service.
 * - Exit 0 = all expectations met; exit 1 = mismatch; exit 2 = usage/config refusal.
 */
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const argValue = (name) => {
  const hit = args.find((a) => a.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : undefined;
};

if (process.env.RUN001_VERIFY_ROUTES !== '1' && !args.includes('--enable')) {
  console.error('verify-workspace-routes: opt-in required. Run with RUN001_VERIFY_ROUTES=1 (or --enable).');
  process.exit(2);
}

// Explicit loopback URL only — reject non-loopback hosts and non-http schemes.
const base = argValue('--base') ?? process.env.RUN001_API_BASE ?? 'http://127.0.0.1:8080';
const baseUrl = new URL(base);
const loopbackHosts = new Set(['127.0.0.1', 'localhost', '[::1]']);
if (baseUrl.protocol !== 'http:' || !loopbackHosts.has(baseUrl.hostname)) {
  console.error(`verify-workspace-routes: refusing non-loopback base URL: ${baseUrl.origin}`);
  process.exit(2);
}

// Manager-created synthetic fixture only.
const fixturesPath = argValue('--fixtures') ?? process.env.RUN001_FIXTURES ?? '/tmp/run001-fixtures.json';
let fixture;
try {
  fixture = JSON.parse(readFileSync(fixturesPath, 'utf8'));
} catch {
  console.error(`verify-workspace-routes: cannot read synthetic fixture at ${fixturesPath}`);
  process.exit(2);
}
const { password, workspaceId, users } = fixture ?? {};
const providerEmail = users?.provider?.email;
const customerEmail = users?.customer?.email;
if (typeof password !== 'string' || typeof workspaceId !== 'string' || !providerEmail || !customerEmail) {
  console.error('verify-workspace-routes: fixture missing workspaceId / password / provider / customer.');
  process.exit(2);
}

const routes = [
  `/workspace/${workspaceId}/finance/stripe-status`, // payment: GET status only
  `/workspace/${workspaceId}/finance/summary`,
  `/workspace/${workspaceId}/crm/customers`,
  `/workspace/${workspaceId}/invoices`,
  `/workspace/social/posts?workspaceId=${workspaceId}`,
];

async function login(role, email) {
  const res = await fetch(`${baseUrl.origin}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login: email, password }),
  });
  if (res.status !== 200) throw new Error(`fixture login ${role} failed with status ${res.status}`);
  const body = await res.json();
  const token = body?.accessToken;
  if (typeof token !== 'string') throw new Error(`fixture login ${role} returned no access token`);
  return token;
}

async function probe(token, route) {
  const res = await fetch(`${baseUrl.origin}/api${route}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.status;
}

const results = [];
for (const [role, email, acceptable] of [
  ['provider', providerEmail, (s) => s === 200],
  ['customer', customerEmail, (s) => s === 401 || s === 403], // membership denial contract
]) {
  const token = await login(role, email);
  for (const route of routes) {
    const status = await probe(token, route);
    const pass = acceptable(status);
    results.push({ role, route, status, pass });
    console.log(`${pass ? 'PASS' : 'FAIL'} ${role} GET ${route} -> ${status}`);
  }
}

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed (base ${baseUrl.origin}, synthetic fixture only).`);
if (failed.length > 0) {
  console.error(`verify-workspace-routes: ${failed.length} check(s) failed.`);
  process.exit(1);
}
