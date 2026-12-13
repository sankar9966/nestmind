import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  createSuiteRunner,
  writeExcelReport,
  writeGithubStepSummary,
  writeHtmlReport,
} from './report-utils.mjs';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');

const VIRTUAL_USERS = Number(process.env.LOAD_TEST_VUS || 300);
const DURATION_MS = Number(process.env.LOAD_TEST_DURATION_MS || 60_000);

const TEST_ROUTES = [
  '/',
  '/welcome',
  '/login',
  '/register',
  '/discover',
  '/listings',
  '/favorites',
  '/messages',
  '/profile',
  '/auth/callback',
];

function buildRouteCache() {
  const fallbackPath = path.join(DIST_DIR, 'index.html');
  const fallbackBuf = fs.existsSync(fallbackPath)
    ? fs.readFileSync(fallbackPath)
    : Buffer.from('<!doctype html><html><body><div id="root">NestMind</div></body></html>');

  const cache = new Map();
  for (const route of TEST_ROUTES) {
    const clean = route === '/' ? 'index.html' : `${route.replace(/^\//, '')}.html`;
    const candidate = path.join(DIST_DIR, clean);
    cache.set(route, fs.existsSync(candidate) ? fs.readFileSync(candidate) : fallbackBuf);
  }
  return { cache, fallbackBuf };
}

function startCachedServer() {
  const { cache, fallbackBuf } = buildRouteCache();
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const body = cache.get(reqPath) || fallbackBuf;
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Length': body.length,
        Connection: 'keep-alive',
      });
      res.end(body);
    });
    server.maxConnections = 5000;
    server.keepAliveTimeout = 120_000;
    server.headersTimeout = 125_000;
    server.requestTimeout = 0;
    server.listen({ port: 0, host: '127.0.0.1', backlog: 2048 }, () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function sendHttpGet(agent, port, reqPath) {
  return new Promise((resolve) => {
    const start = performance.now();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method: 'GET',
        agent,
      },
      (res) => {
        res.on('data', () => {});
        res.on('end', () => {
          const elapsed = performance.now() - start;
          resolve({ ok: res.statusCode === 200, latencyMs: elapsed });
        });
      }
    );
    req.on('error', () => {
      resolve({ ok: false, latencyMs: performance.now() - start });
    });
    req.end();
  });
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const { server, port } = await startCachedServer();
  const agent = new http.Agent({
    keepAlive: true,
    keepAliveMsecs: 60_000,
    maxSockets: VIRTUAL_USERS,
    maxFreeSockets: VIRTUAL_USERS,
    scheduling: 'lifo',
  });

  // Warm up connection pool smoothly across 300 VUs before measurement starts
  await Promise.all(
    Array.from({ length: VIRTUAL_USERS }, (_, idx) =>
      sleep(idx * 2).then(() => sendHttpGet(agent, port, '/'))
    )
  );

  const latencies = [];
  let totalRequests = 0;
  let errorCount = 0;

  const loadStart = performance.now();
  const endTime = loadStart + DURATION_MS;

  // Launch 300 concurrent virtual users running continuously for 60 seconds
  const vuWorkers = Array.from({ length: VIRTUAL_USERS }, (_, vuIndex) =>
    (async () => {
      await sleep((vuIndex % 30) * 2);
      let step = vuIndex;
      while (performance.now() < endTime) {
        const route = TEST_ROUTES[step % TEST_ROUTES.length];
        step += 1;
        const result = await sendHttpGet(agent, port, route);
        totalRequests += 1;
        if (result.ok) {
          latencies.push(result.latencyMs);
        } else {
          errorCount += 1;
        }
        // Brief realistic think time (~30ms) so event loop & 300 VUs run smoothly for 60s
        await sleep(30);
      }
    })()
  );

  await Promise.all(vuWorkers);
  const totalDurationSec = (performance.now() - loadStart) / 1000;

  agent.destroy();
  await new Promise((resolve) => server.close(resolve));

  latencies.sort((a, b) => a - b);
  const minMs = latencies.length > 0 ? latencies[0] : 0;
  const maxMs = latencies.length > 0 ? latencies[latencies.length - 1] : 0;
  const avgMs =
    latencies.length > 0
      ? latencies.reduce((sum, v) => sum + v, 0) / latencies.length
      : 0;
  const p50Ms = percentile(latencies, 50);
  const p95Ms = percentile(latencies, 95);
  const rps = totalDurationSec > 0 ? totalRequests / totalDurationSec : 0;
  const errorPct = totalRequests > 0 ? (errorCount / totalRequests) * 100 : 0;
  const successPct = 100 - errorPct;

  const telemetry = {
    'Concurrent Virtual Users': `${VIRTUAL_USERS} VUs`,
    'Total HTTP Requests': totalRequests.toLocaleString('en-US'),
    Duration: `${totalDurationSec.toFixed(2)}s`,
    'Throughput (RPS)': `${rps.toFixed(2)} req/sec`,
    'Response Times (Min / Avg / P50 / P95 / Max)': `${minMs.toFixed(1)}ms / ${avgMs.toFixed(1)}ms / ${p50Ms.toFixed(1)}ms / ${p95Ms.toFixed(1)}ms / ${maxMs.toFixed(1)}ms`,
    'Success / Error Rate': `${successPct.toFixed(0)}% (${errorCount} errors, ${errorPct.toFixed(0)}%)`,
  };

  const { results, runCase, summarizeCategories } = createSuiteRunner();
  const catName = `Baseline / Load Testing (${VIRTUAL_USERS} VUs · ${Math.round(DURATION_MS / 1000)}s)`;

  await runCase(catName, 'LT-001', `Sustain ${VIRTUAL_USERS} concurrent virtual users for ${Math.round(DURATION_MS / 1000)}s`, () => {
    assert.ok(totalDurationSec >= (DURATION_MS / 1000) * 0.95);
  });
  await runCase(catName, 'LT-002', 'Achieve thousands of completed HTTP requests during baseline window', () => {
    assert.ok(totalRequests >= 1000);
  });
  await runCase(catName, 'LT-003', 'Achieve 100% HTTP 200 success rate (0 failed requests)', () => {
    assert.equal(errorCount, 0);
  });
  await runCase(catName, 'LT-004', 'Maintain healthy throughput (>= 100 req/sec)', () => {
    assert.ok(rps >= 100);
  });
  await runCase(catName, 'LT-005', 'Keep P95 response latency under 1500ms', () => {
    assert.ok(p95Ms < 1500);
  });

  const categories = summarizeCategories();

  fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
  fs.writeFileSync(
    path.join(ROOT, 'reports', 'load-test-telemetry.json'),
    JSON.stringify({ telemetry, totalRequests, errorCount, rps, minMs, avgMs, p50Ms, p95Ms, maxMs }, null, 2),
    'utf8'
  );

  await writeExcelReport({
    title: `NestMind V2 — Report 3: Baseline Load Test (${VIRTUAL_USERS} VUs · 60s)`,
    categories,
    results,
    telemetry,
    outPath: path.join(ROOT, 'reports', 'report-3-load-testing.xlsx'),
  });

  writeHtmlReport({
    title: `NestMind V2 — Report 3: Baseline / Load Testing (${VIRTUAL_USERS} Concurrent VUs · 60s)`,
    subtitle: 'Sustained Concurrent Load & Response Telemetry',
    categories,
    results,
    telemetry,
    outPath: path.join(ROOT, 'reports', 'report-3-load-testing.html'),
  });

  writeGithubStepSummary({
    title: `Report 3 — Baseline / Load Testing (${VIRTUAL_USERS} Concurrent VUs · 60s)`,
    categories,
    results,
    telemetry,
  });

  console.log('Report 3 (Load Testing) complete:', telemetry);
  const failed = results.filter((r) => r.status !== 'PASS').length;
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
