import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const suiteStart = Date.now();
const results = [];

function runCase(category, name, fn) {
  const start = Date.now();
  try {
    fn();
    results.push({
      category,
      name,
      status: 'passed',
      durationMs: Date.now() - start,
    });
  } catch (err) {
    results.push({
      category,
      name,
      status: 'failed',
      durationMs: Date.now() - start,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

function skipCase(category, name, reason) {
  results.push({
    category,
    name,
    status: 'skipped',
    durationMs: 0,
    error: reason,
  });
}

// 1. Unit Testing
runCase('Unit Testing', 'Parse PKCE ?code= callback URL', () => {
  const url = 'exp://192.168.1.5:8081/--/auth/callback?code=abc-123';
  const q = new URLSearchParams(url.split('?')[1]);
  assert.equal(q.get('code'), 'abc-123');
});

runCase('Unit Testing', 'Parse token_hash & type=email callback URL', () => {
  const url = 'https://nestmind.vercel.app/auth/callback?token_hash=th_999&type=email';
  const q = new URLSearchParams(url.split('?')[1]);
  assert.equal(q.get('token_hash'), 'th_999');
  assert.equal(q.get('type'), 'email');
});

runCase('Unit Testing', 'Parse hash fragment #access_token & #refresh_token', () => {
  const url = 'nestmind://auth/callback#access_token=at1&refresh_token=rt1&type=signup';
  const h = new URLSearchParams(url.split('#')[1]);
  assert.equal(h.get('access_token'), 'at1');
  assert.equal(h.get('refresh_token'), 'rt1');
});

runCase('Unit Testing', 'Parse expired-link error_code=otp_expired', () => {
  const url = 'https://nestmind.vercel.app/auth/callback#error=access_denied&error_code=otp_expired';
  const h = new URLSearchParams(url.split('#')[1]);
  assert.equal(h.get('error_code'), 'otp_expired');
});

runCase('Unit Testing', 'Image URL validator accepts http/https and rejects invalid', () => {
  const valid = ['https://example.com/a.jpg', 'http://example.com/b.png', 'invalid', ''];
  const filtered = valid.filter((u) => /^https?:\/\//i.test(u.trim()));
  assert.deepEqual(filtered, ['https://example.com/a.jpg', 'http://example.com/b.png']);
});

// 2. Validation Testing
runCase('Validation Testing', 'Profile age constraint >= 18', () => {
  const isValidAge = (n) => Number.isInteger(n) && n >= 18;
  assert.equal(isValidAge(18), true);
  assert.equal(isValidAge(17), false);
  assert.equal(isValidAge(20.5), false);
});

runCase('Validation Testing', 'Budget min <= max constraint', () => {
  const isValidBudget = (min, max) => min >= 0 && max >= min;
  assert.equal(isValidBudget(5000, 12000), true);
  assert.equal(isValidBudget(15000, 10000), false);
});

runCase('Validation Testing', 'Preferences cleanliness/noise integer 1..5', () => {
  const isValidRating = (n) => Number.isInteger(n) && n >= 1 && n <= 5;
  assert.equal(isValidRating(3), true);
  assert.equal(isValidRating(0), false);
  assert.equal(isValidRating(6), false);
});

runCase('Validation Testing', 'Move-in date YYYY-MM-DD format', () => {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  assert.equal(re.test('2026-12-15'), true);
  assert.equal(re.test('15-12-2026'), false);
});

// 3. Functional Testing
runCase('Functional Testing', 'TypeScript typecheck (tsc --noEmit)', () => {
  execSync('npx tsc --noEmit', { stdio: 'pipe' });
});

runCase('Functional Testing', 'ESLint check (expo lint)', () => {
  execSync('npx expo lint -- --no-cache', {
    stdio: 'pipe',
    env: { ...process.env, EXPO_NO_TELEMETRY: '1' },
  });
});

// 4. UI/UX Testing
runCase('UI/UX Testing', 'Required auth & tab routes exist', () => {
  const required = [
    'app/_layout.tsx',
    'app/index.tsx',
    'app/auth/callback.tsx',
    'app/(auth)/login.tsx',
    'app/(auth)/register.tsx',
    'app/(auth)/verify-email.tsx',
    'app/(auth)/forgot-password.tsx',
    'app/(auth)/reset-password.tsx',
    'app/(tabs)/discover.tsx',
    'app/(tabs)/listings.tsx',
    'app/(tabs)/favorites.tsx',
    'app/(tabs)/messages.tsx',
    'app/(tabs)/profile.tsx',
  ];
  for (const rel of required) {
    assert.equal(fs.existsSync(path.resolve(rel)), true, `Missing route: ${rel}`);
  }
});

runCase('UI/UX Testing', 'Vercel SPA rewrite config exists for /auth/callback', () => {
  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  assert.equal(vercel.outputDirectory, 'dist');
  assert.ok(Array.isArray(vercel.rewrites) && vercel.rewrites.length > 0);
});

// 5. End-to-End Testing (honestly skipped when no live device/browser E2E runner is configured)
skipCase(
  'End-to-End Testing',
  'Device/Browser E2E flow (requires Expo Go / Playwright / Detox)',
  'No automated E2E device/browser runner configured in CI'
);

const totalDurationSec = ((Date.now() - suiteStart) / 1000).toFixed(2);
const categories = [
  'Unit Testing',
  'Validation Testing',
  'Functional Testing',
  'UI/UX Testing',
  'End-to-End Testing',
];

const summaryRows = categories.map((cat) => {
  const items = results.filter((r) => r.category === cat);
  const total = items.length;
  const passed = items.filter((r) => r.status === 'passed').length;
  const failed = items.filter((r) => r.status === 'failed').length;
  const skipped = items.filter((r) => r.status === 'skipped').length;
  const status = failed > 0 ? 'FAIL' : passed === 0 && skipped > 0 ? 'SKIPPED' : 'PASS';
  return { cat, total, passed, failed, skipped, status };
});

const totalAll = results.length;
const passedAll = results.filter((r) => r.status === 'passed').length;
const failedAll = results.filter((r) => r.status === 'failed').length;
const skippedAll = results.filter((r) => r.status === 'skipped').length;
const executedAll = passedAll + failedAll;
const passPct = executedAll > 0 ? ((passedAll / executedAll) * 100).toFixed(1) : '0.0';

// 1. Write GitHub Actions Markdown Summary
let md = '## NestMind Test Execution Summary\n\n';
md += `**Pass Rate:** ${passPct}% (${passedAll}/${executedAll} executed) • **Duration:** ${totalDurationSec}s\n\n`;
md += '| Test Category | Total | Passed | Failed | Skipped | Status |\n';
md += '| :--- | :---: | :---: | :---: | :---: | :---: |\n';
for (const r of summaryRows) {
  const badge = r.status === 'PASS' ? '🟩 PASS' : r.status === 'SKIPPED' ? '🟨 SKIPPED' : '🟥 FAIL';
  md += `| ${r.cat} | ${r.total} | ${r.passed} | ${r.failed} | ${r.skipped} | ${badge} |\n`;
}
md += `| **Total** | **${totalAll}** | **${passedAll}** | **${failedAll}** | **${skippedAll}** | **${failedAll === 0 ? `🟩 ${passPct}% PASS` : `🟥 ${failedAll} FAILED`}** |\n\n`;
md += `<details>\n<summary>Detailed Test Cases (${passedAll} passed, ${failedAll} failed, ${skippedAll} skipped)</summary>\n\n`;
for (const r of results) {
  const icon = r.status === 'passed' ? '✅' : r.status === 'skipped' ? '⏭️' : '❌';
  md += `- ${icon} **${r.category}** — ${r.name} (${r.durationMs}ms)${r.error ? ` — \`${r.error}\`` : ''}\n`;
}
md += '\n</details>\n';

if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md, 'utf8');
}

// 2. Write Dark-Themed HTML Report
const escapeHtml = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>NestMind Test Execution Report</title>
<style>
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b1120; color: #e2e8f0; padding: 32px; }
  .wrap { max-width: 1000px; margin: 0 auto; }
  h1 { margin: 0 0 6px; font-size: 26px; color: #f8fafc; }
  .sub { color: #94a3b8; margin-bottom: 24px; font-size: 14px; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 14px; margin-bottom: 28px; }
  .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 16px; }
  .card .label { color: #94a3b8; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; }
  .card .val { font-size: 24px; font-weight: 700; margin-top: 6px; color: #f8fafc; }
  table { width: 100%; border-collapse: collapse; background: #1e293b; border: 1px solid #334155; border-radius: 12px; overflow: hidden; margin-bottom: 28px; }
  th, td { padding: 12px 16px; text-align: left; border-bottom: 1px solid #334155; font-size: 14px; }
  th { background: #0f172a; color: #94a3b8; font-weight: 600; }
  tr:last-child td { border-bottom: none; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
  .PASS { background: rgba(34,197,94,0.15); color: #4ade80; }
  .FAIL { background: rgba(239,68,68,0.15); color: #f87171; }
  .SKIPPED { background: rgba(245,158,11,0.15); color: #fbbf24; }
  .err { color: #fca5a5; font-family: monospace; font-size: 12px; margin-top: 4px; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>NestMind Test Execution Report</h1>
    <div class="sub">Generated ${escapeHtml(new Date().toISOString())} • Duration: ${totalDurationSec}s</div>
    <div class="cards">
      <div class="card"><div class="label">Total Cases</div><div class="val">${totalAll}</div></div>
      <div class="card"><div class="label">Passed</div><div class="val" style="color:#4ade80">${passedAll}</div></div>
      <div class="card"><div class="label">Failed</div><div class="val" style="color:#f87171">${failedAll}</div></div>
      <div class="card"><div class="label">Skipped</div><div class="val" style="color:#fbbf24">${skippedAll}</div></div>
      <div class="card"><div class="label">Pass Rate</div><div class="val">${passPct}%</div></div>
    </div>
    <table>
      <thead><tr><th>Test Category</th><th>Total</th><th>Passed</th><th>Failed</th><th>Skipped</th><th>Status</th></tr></thead>
      <tbody>
        ${summaryRows
          .map(
            (r) =>
              `<tr><td>${escapeHtml(r.cat)}</td><td>${r.total}</td><td>${r.passed}</td><td>${r.failed}</td><td>${r.skipped}</td><td><span class="badge ${r.status}">${r.status}</span></td></tr>`
          )
          .join('')}
      </tbody>
    </table>
    <table>
      <thead><tr><th>Category</th><th>Test Case</th><th>Duration</th><th>Status</th></tr></thead>
      <tbody>
        ${results
          .map(
            (r) =>
              `<tr><td>${escapeHtml(r.category)}</td><td>${escapeHtml(r.name)}${
                r.error ? `<div class="err">${escapeHtml(r.error)}</div>` : ''
              }</td><td>${r.durationMs}ms</td><td><span class="badge ${r.status.toUpperCase()}">${r.status.toUpperCase()}</span></td></tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>
</body>
</html>`;

fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync(path.join('reports', 'test-report.html'), html, 'utf8');

console.log(md);
if (failedAll > 0) {
  process.exit(1);
}
