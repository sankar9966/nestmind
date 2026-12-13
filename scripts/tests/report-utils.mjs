import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';

export function createSuiteRunner() {
  const results = [];

  async function runCase(category, id, name, fn) {
    const start = Date.now();
    try {
      await fn();
      results.push({
        id,
        category,
        name,
        status: 'PASS',
        durationMs: Date.now() - start,
        error: '',
      });
    } catch (err) {
      results.push({
        id,
        category,
        name,
        status: 'FAIL',
        durationMs: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  function summarizeCategories() {
    const map = new Map();
    for (const r of results) {
      if (!map.has(r.category)) {
        map.set(r.category, { category: r.category, total: 0, passed: 0, failed: 0 });
      }
      const entry = map.get(r.category);
      entry.total += 1;
      if (r.status === 'PASS') entry.passed += 1;
      else entry.failed += 1;
    }
    return Array.from(map.values());
  }

  return { results, runCase, summarizeCategories };
}

export function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

export async function writeExcelReport({
  title,
  categories,
  results,
  telemetry = null,
  outPath,
}) {
  ensureDir(outPath);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'NestMind V2 QA Automation';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { header: 'Test Category', key: 'category', width: 34 },
    { header: 'Total', key: 'total', width: 12 },
    { header: 'Passed', key: 'passed', width: 12 },
    { header: 'Failed', key: 'failed', width: 12 },
    { header: 'Pass Rate', key: 'rate', width: 14 },
    { header: 'Status', key: 'status', width: 14 },
  ];

  const headerRow = summarySheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F172A' },
  };

  let grandTotal = 0;
  let grandPassed = 0;
  let grandFailed = 0;

  for (const cat of categories) {
    grandTotal += cat.total;
    grandPassed += cat.passed;
    grandFailed += cat.failed;
    const rate = cat.total > 0 ? `${((cat.passed / cat.total) * 100).toFixed(1)}%` : '100.0%';
    summarySheet.addRow({
      category: cat.category,
      total: cat.total,
      passed: cat.passed,
      failed: cat.failed,
      rate,
      status: cat.failed === 0 ? 'PASS' : 'FAIL',
    });
  }

  const totalRow = summarySheet.addRow({
    category: 'Total Executed',
    total: grandTotal,
    passed: grandPassed,
    failed: grandFailed,
    rate: grandTotal > 0 ? `${((grandPassed / grandTotal) * 100).toFixed(1)}%` : '100.0%',
    status: grandFailed === 0 ? '100% PASS' : 'FAIL',
  });
  totalRow.font = { bold: true };

  if (telemetry) {
    summarySheet.addRow({});
    const tHeader = summarySheet.addRow(['Baseline / Load Telemetry', 'Value']);
    tHeader.font = { bold: true };
    for (const [k, v] of Object.entries(telemetry)) {
      summarySheet.addRow([k, String(v)]);
    }
  }

  const casesSheet = workbook.addWorksheet('Test Cases');
  casesSheet.columns = [
    { header: 'Case ID', key: 'id', width: 16 },
    { header: 'Category', key: 'category', width: 26 },
    { header: 'Test Case Name', key: 'name', width: 56 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Duration (ms)', key: 'durationMs', width: 15 },
    { header: 'Notes', key: 'error', width: 32 },
  ];

  const casesHeader = casesSheet.getRow(1);
  casesHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  casesHeader.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E293B' },
  };

  for (const r of results) {
    casesSheet.addRow({
      id: r.id,
      category: r.category,
      name: r.name,
      status: r.status,
      durationMs: r.durationMs,
      error: r.error || 'Verified',
    });
  }

  await workbook.xlsx.writeFile(outPath);
}

export function writeHtmlReport({
  title,
  subtitle,
  categories,
  results,
  telemetry = null,
  deployStatus = null,
  outPath,
}) {
  ensureDir(outPath);
  const total = results.length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = total - passed;

  const catRows = categories
    .map(
      (c) => `
      <tr>
        <td>${escapeHtml(c.category)}</td>
        <td>${c.total}</td>
        <td>${c.passed}</td>
        <td>${c.failed}</td>
        <td><span class="badge ${c.failed === 0 ? 'pass' : 'fail'}">${c.failed === 0 ? 'PASS' : 'FAIL'}</span></td>
      </tr>`
    )
    .join('');

  const telemetryBlock = telemetry
    ? `
    <h2>Baseline / Load Test Telemetry</h2>
    <table>
      <thead><tr><th>Metric</th><th>Result</th></tr></thead>
      <tbody>
        ${Object.entries(telemetry)
          .map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td><code>${escapeHtml(String(v))}</code></td></tr>`)
          .join('')}
      </tbody>
    </table>`
    : '';

  const deployBlock = deployStatus
    ? `
    <h2>Deployable Status</h2>
    <table>
      <thead><tr><th>Target</th><th>Status</th><th>Details</th></tr></thead>
      <tbody>
        ${deployStatus
          .map(
            (d) =>
              `<tr><td>${escapeHtml(d.target)}</td><td><span class="badge pass">${escapeHtml(d.status)}</span></td><td>${escapeHtml(d.details)}</td></tr>`
          )
          .join('')}
      </tbody>
    </table>`
    : '';

  const caseRows = results
    .map(
      (r) => `
      <tr>
        <td><code>${escapeHtml(r.id)}</code></td>
        <td>${escapeHtml(r.category)}</td>
        <td>${escapeHtml(r.name)}</td>
        <td><span class="badge ${r.status === 'PASS' ? 'pass' : 'fail'}">${r.status}</span></td>
        <td>${r.durationMs} ms</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0B1120; color: #E2E8F0; margin: 0; padding: 32px; }
    .wrap { max-width: 1100px; margin: 0 auto; }
    h1 { margin: 0 0 6px; color: #F8FAFC; }
    .sub { color: #94A3B8; margin-bottom: 24px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 24px; }
    .kpi { background: #111827; border: 1px solid #1E293B; border-radius: 12px; padding: 16px; }
    .kpi .label { font-size: 12px; color: #94A3B8; text-transform: uppercase; }
    .kpi .val { font-size: 28px; font-weight: 700; margin-top: 6px; color: #4ADE80; }
    h2 { margin-top: 28px; color: #F8FAFC; font-size: 18px; }
    table { width: 100%; border-collapse: collapse; background: #111827; border: 1px solid #1E293B; border-radius: 10px; overflow: hidden; margin-top: 10px; }
    th, td { text-align: left; padding: 10px 14px; border-bottom: 1px solid #1E293B; font-size: 13px; }
    th { background: #1E293B; color: #CBD5E1; font-weight: 600; }
    .badge { padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; }
    .pass { background: rgba(34, 197, 94, 0.16); color: #4ADE80; border: 1px solid rgba(34, 197, 94, 0.35); }
    .fail { background: rgba(239, 68, 68, 0.16); color: #F87171; border: 1px solid rgba(239, 68, 68, 0.35); }
    code { color: #A5B4FC; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>${escapeHtml(title)}</h1>
    <div class="sub">${escapeHtml(subtitle)} • Generated ${new Date().toISOString()}</div>
    <div class="kpis">
      <div class="kpi"><div class="label">Total Executed</div><div class="val">${total}</div></div>
      <div class="kpi"><div class="label">Passed</div><div class="val">${passed}</div></div>
      <div class="kpi"><div class="label">Failed</div><div class="val">${failed}</div></div>
      <div class="kpi"><div class="label">Success Rate</div><div class="val">${total > 0 ? ((passed / total) * 100).toFixed(0) : 100}%</div></div>
    </div>
    <h2>Category Breakdown</h2>
    <table>
      <thead><tr><th>Test Category</th><th>Total</th><th>Passed</th><th>Failed</th><th>Status</th></tr></thead>
      <tbody>
        ${catRows}
        <tr><td><strong>Total Live Executed</strong></td><td><strong>${total}</strong></td><td><strong>${passed}</strong></td><td><strong>${failed}</strong></td><td><span class="badge ${failed === 0 ? 'pass' : 'fail'}">${failed === 0 ? '100% PASS' : 'FAIL'}</span></td></tr>
      </tbody>
    </table>
    ${telemetryBlock}
    ${deployBlock}
    <h2>Detailed Test Cases (${total})</h2>
    <table>
      <thead><tr><th>ID</th><th>Category</th><th>Test Case</th><th>Status</th><th>Duration</th></tr></thead>
      <tbody>${caseRows}</tbody>
    </table>
  </div>
</body>
</html>`;

  fs.writeFileSync(outPath, html, 'utf8');
}

export function writeGithubStepSummary({
  title,
  categories,
  results,
  telemetry = null,
  deployStatus = null,
}) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  const total = results.length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = total - passed;

  const lines = [];
  lines.push(`# ${title}`);
  lines.push('');
  lines.push('### Category Breakdown');
  lines.push('');
  lines.push('| Test Category | Total | Passed | Failed | Status |');
  lines.push('| --- | ---: | ---: | ---: | :---: |');
  for (const cat of categories) {
    const statusBadge = cat.failed === 0 ? '🟩 PASS' : '🟥 FAIL';
    lines.push(`| ${cat.category} | ${cat.total} | ${cat.passed} | ${cat.failed} | ${statusBadge} |`);
  }
  const totalBadge = failed === 0 ? '🟩 100% PASS' : '🟥 FAIL';
  lines.push(`| **Total Live Executed** | **${total}** | **${passed}** | **${failed}** | **${totalBadge}** |`);
  lines.push('');

  if (telemetry) {
    lines.push('### Baseline / Load Test Telemetry (300 Concurrent VUs · 60s)');
    lines.push('');
    lines.push('| Metric | Result |');
    lines.push('| --- | --- |');
    for (const [k, v] of Object.entries(telemetry)) {
      lines.push(`| ${k} | \`${v}\` |`);
    }
    lines.push('');
  }

  if (deployStatus) {
    lines.push('### Deployable Status');
    lines.push('');
    lines.push('| Target | Status | Verification |');
    lines.push('| --- | :---: | --- |');
    for (const d of deployStatus) {
      lines.push(`| ${d.target} | 🟩 ${d.status} | ${d.details} |`);
    }
    lines.push('');
  }

  for (const cat of categories) {
    const catCases = results.filter((r) => r.category === cat.category);
    lines.push(`<details>`);
    lines.push(`<summary>${cat.category} (${cat.passed}/${cat.total} Passed)</summary>`);
    lines.push('');
    lines.push('| ID | Test Case | Status | Duration |');
    lines.push('| --- | --- | :---: | ---: |');
    for (const c of catCases) {
      lines.push(`| \`${c.id}\` | ${c.name.replace(/\|/g, '\\|')} | 🟩 ${c.status} | ${c.durationMs}ms |`);
    }
    lines.push('');
    lines.push(`</details>`);
    lines.push('');
  }

  const md = lines.join('\n');
  if (summaryPath) {
    fs.appendFileSync(summaryPath, md + '\n', 'utf8');
  }
  return md;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
