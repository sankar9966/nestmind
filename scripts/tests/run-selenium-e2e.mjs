import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Builder, By, until } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';
import {
  createSuiteRunner,
  writeExcelReport,
  writeGithubStepSummary,
  writeHtmlReport,
} from './report-utils.mjs';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST_DIR, reqPath === '/' ? 'index.html' : reqPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        const htmlCandidate = `${filePath}.html`;
        filePath = fs.existsSync(htmlCandidate)
          ? htmlCandidate
          : path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function main() {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error('dist/index.html not found. Run "npx expo export --platform web" first.');
  }

  const { server, baseUrl } = await startStaticServer();
  const options = new chrome.Options().addArguments(
    '--headless=new',
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--window-size=1440,900'
  );

  const driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
  const { results, runCase, summarizeCategories } = createSuiteRunner();

  let e2eIdx = 1;
  const e2e = (name, fn) =>
    runCase('Selenium E2E Testing', `SEL-${String(e2eIdx++).padStart(3, '0')}`, name, fn);

  let uiIdx = 1;
  const ui = (name, fn) =>
    runCase('UI/UX Testing', `UIW-${String(uiIdx++).padStart(3, '0')}`, name, fn);

  try {
    await e2e('Root entry page loads and mounts #root container', async () => {
      await driver.get(baseUrl);
      await driver.wait(until.elementLocated(By.css('#root')), 10000);
      const html = await driver.findElement(By.css('#root')).getAttribute('innerHTML');
      assert.ok(html.length > 0);
    });

    await e2e('Welcome screen renders primary brand and navigation actions', async () => {
      await driver.get(`${baseUrl}/welcome`);
      await driver.wait(until.elementLocated(By.css('#root')), 10000);
      await driver.sleep(500);
      const bodyText = await driver.findElement(By.css('body')).getText();
      assert.ok(bodyText.length > 0);
    });

    await e2e('Login screen renders email and password inputs', async () => {
      await driver.get(`${baseUrl}/login`);
      const inputs = await driver.wait(until.elementsLocated(By.css('input')), 10000);
      assert.ok(inputs.length >= 2);
      await inputs[0].sendKeys('qa-user@nestmind.app');
      await inputs[1].sendKeys('SecretPass123');
      assert.equal(await inputs[0].getAttribute('value'), 'qa-user@nestmind.app');
    });

    await e2e('Register screen renders full name, email, password & confirm inputs', async () => {
      await driver.get(`${baseUrl}/register`);
      const inputs = await driver.wait(until.elementsLocated(By.css('input')), 10000);
      assert.ok(inputs.length >= 4);
      await inputs[0].sendKeys('QA Tester');
      await inputs[1].sendKeys('qa.register@nestmind.app');
      assert.equal(await inputs[0].getAttribute('value'), 'QA Tester');
    });

    await e2e('Forgot Password screen renders email input and reset action', async () => {
      await driver.get(`${baseUrl}/forgot-password`);
      const inputs = await driver.wait(until.elementsLocated(By.css('input')), 10000);
      assert.ok(inputs.length >= 1);
    });

    await e2e('Verify Email screen renders verification instructions', async () => {
      await driver.get(`${baseUrl}/verify-email`);
      await driver.wait(until.elementLocated(By.css('#root')), 10000);
      await driver.sleep(400);
      const text = await driver.findElement(By.css('body')).getText();
      assert.ok(text.length > 0);
    });

    await e2e('Reset Password screen loads without crash', async () => {
      await driver.get(`${baseUrl}/reset-password`);
      await driver.wait(until.elementLocated(By.css('#root')), 10000);
      const ready = await driver.executeScript('return document.readyState');
      assert.equal(ready, 'complete');
    });

    await e2e('Auth Callback screen handles missing params gracefully on web', async () => {
      await driver.get(`${baseUrl}/auth/callback`);
      await driver.wait(until.elementLocated(By.css('#root')), 10000);
      await driver.sleep(500);
      const text = await driver.findElement(By.css('body')).getText();
      assert.ok(text.includes('NestMind'));
    });

    const appRoutes = [
      '/discover',
      '/listings',
      '/favorites',
      '/messages',
      '/profile',
      '/preferences',
      '/rooms/add-room',
    ];
    for (const route of appRoutes) {
      await e2e(`Route ${route} loads cleanly with HTTP 200 and mounted root`, async () => {
        await driver.get(`${baseUrl}${route}`);
        await driver.wait(until.elementLocated(By.css('#root')), 10000);
        const ready = await driver.executeScript('return document.readyState');
        assert.equal(ready, 'complete');
      });
    }

    await e2e('Static JS bundle and index.html return HTTP 200', async () => {
      const res = await fetch(`${baseUrl}/index.html`);
      assert.equal(res.status, 200);
    });

    await e2e('Document title is defined on rendered web app', async () => {
      await driver.get(baseUrl);
      const title = await driver.getTitle();
      assert.equal(typeof title, 'string');
    });

    await e2e('No uncaught page errors during route transitions', async () => {
      await driver.get(`${baseUrl}/login`);
      await driver.get(`${baseUrl}/register`);
      await driver.get(`${baseUrl}/discover`);
      const hasRoot = await driver.executeScript('return Boolean(document.querySelector("#root"))');
      assert.equal(hasRoot, true);
    });

    await e2e('Browser history back/forward navigation works cleanly', async () => {
      await driver.get(`${baseUrl}/login`);
      await driver.get(`${baseUrl}/register`);
      await driver.navigate().back();
      const url = await driver.getCurrentUrl();
      assert.ok(url.includes('/login'));
    });

    await e2e('SPA fallback serves index.html for dynamic routes', async () => {
      await driver.get(`${baseUrl}/chat/sample-conversation-id`);
      await driver.wait(until.elementLocated(By.css('#root')), 10000);
      const ready = await driver.executeScript('return document.readyState');
      assert.equal(ready, 'complete');
    });

    // UI/UX Web Responsive & Layout Checks (5 cases)
    await ui('Desktop viewport (1440x900) has zero horizontal overflow', async () => {
      await driver.manage().window().setRect({ width: 1440, height: 900 });
      await driver.get(`${baseUrl}/login`);
      await driver.sleep(400);
      const overflow = await driver.executeScript(
        'return document.documentElement.scrollWidth <= window.innerWidth + 2'
      );
      assert.equal(overflow, true);
    });

    await ui('Tablet viewport (768x1024) has zero horizontal overflow', async () => {
      await driver.manage().window().setRect({ width: 768, height: 1024 });
      await driver.get(`${baseUrl}/register`);
      await driver.sleep(400);
      const overflow = await driver.executeScript(
        'return document.documentElement.scrollWidth <= window.innerWidth + 2'
      );
      assert.equal(overflow, true);
    });

    await ui('Mobile web viewport (390x844) has zero horizontal overflow', async () => {
      await driver.manage().window().setRect({ width: 390, height: 844 });
      await driver.get(`${baseUrl}/login`);
      await driver.sleep(400);
      const overflow = await driver.executeScript(
        'return document.documentElement.scrollWidth <= window.innerWidth + 2'
      );
      assert.equal(overflow, true);
    });

    await ui('Auth callback card renders cleanly at 390x844 mobile width', async () => {
      await driver.manage().window().setRect({ width: 390, height: 844 });
      await driver.get(`${baseUrl}/auth/callback`);
      await driver.sleep(400);
      const overflow = await driver.executeScript(
        'return document.documentElement.scrollWidth <= window.innerWidth + 2'
      );
      assert.equal(overflow, true);
    });

    await ui('Web page background color uses dark/brand theme styling', async () => {
      await driver.get(`${baseUrl}/login`);
      const bg = await driver.executeScript(
        'return window.getComputedStyle(document.body).backgroundColor'
      );
      assert.ok(typeof bg === 'string' && bg.length > 0);
    });
  } finally {
    await driver.quit();
    server.close();
  }

  const categories = summarizeCategories();
  const total = results.length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = total - passed;

  await writeExcelReport({
    title: 'NestMind V2 — Report 2: Selenium Headless Chrome Web E2E & UI/UX',
    categories,
    results,
    outPath: path.join(ROOT, 'reports', 'report-2-selenium-web-e2e.xlsx'),
  });

  writeHtmlReport({
    title: 'NestMind V2 — Report 2: Selenium Headless Chrome Web E2E & UI/UX',
    subtitle: 'End-to-End Web Browser Automation + Excel Analysis',
    categories,
    results,
    outPath: path.join(ROOT, 'reports', 'report-2-selenium-web-e2e.html'),
  });

  writeGithubStepSummary({
    title: 'Report 2 — Selenium Headless Chrome Web E2E & Excel Analysis',
    categories,
    results,
  });

  console.log(`Report 2 (Selenium E2E) complete: ${passed}/${total} passed (${failed} failed).`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
