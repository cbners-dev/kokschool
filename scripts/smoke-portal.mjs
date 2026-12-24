#!/usr/bin/env node
/**
 * Browser smoke test for the fee category screen against the live portal.
 *
 * Launches local Chrome headless, signs in as the demo admin and registrar,
 * checks the page renders, that role gating holds and that the layout does not
 * overflow at mobile widths. Screenshots are written to the temp directory.
 *
 * Usage: node scripts/smoke-portal.mjs [baseUrl]
 */
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { existsSync } from 'node:fs';

const base = (process.argv[2] ?? 'https://kokschool.vercel.app').replace(/\/$/, '');
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const chrome = chromeCandidates.find((candidate) => existsSync(candidate));
if (!chrome) {
  console.error('Chrome not found. Set CHROME_PATH.');
  process.exit(1);
}

const port = 9223;
const profile = await mkdtemp(join(tmpdir(), 'kok-smoke-'));
const shots = 'C:\\Users\\US\\AppData\\Local\\Temp\\opencode';
const child = spawn(chrome, [
  '--headless=new',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-gpu',
  '--hide-scrollbars',
  '--window-size=1440,1000',
  'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForDevtools() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('Chrome DevTools endpoint did not start');
}

let ws;
let nextId = 0;
const pending = new Map();
const consoleErrors = [];
const exceptions = [];

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? 'evaluate failed');
  }
  return result.result?.value;
}

async function waitFor(expression, timeout = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await sleep(300);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}

async function navigate(url) {
  await send('Page.navigate', { url });
  await waitFor(`document.readyState === 'complete'`, 25000);
}

async function setViewport(width, height = 900) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 600,
  });
}

async function screenshot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(join(shots, name), Buffer.from(data, 'base64'));
  console.log('screenshot', join(shots, name));
}

async function login(email) {
  await navigate(`${base}/portal/login`);
  await evaluate(`localStorage.clear(); sessionStorage.clear(); true`);
  await navigate(`${base}/portal/login`);
  await waitFor(`document.querySelector('input[type=email]')`);

  await evaluate(`(() => {
    const setValue = (el, value) => {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      descriptor.set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    setValue(document.querySelector('input[type=email]'), ${JSON.stringify(email)});
    setValue(document.querySelector('input[type=password]'), 'kok1234');
    document.querySelector('form').requestSubmit();
    return true;
  })()`);

  await waitFor(
    `location.pathname.startsWith('/portal') && !location.pathname.startsWith('/portal/login')`,
    30000,
  );
  await waitFor(`document.body.innerText.includes('Dashboard') || document.body.innerText.length > 0`, 15000);
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

try {
  await waitForDevtools();
  const targetRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
  const target = await targetRes.json();
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });

  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result ?? {});
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') {
      exceptions.push(message.params.exceptionDetails?.exception?.description ?? 'exception');
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      consoleErrors.push(message.params.args?.map((arg) => arg.value ?? arg.description ?? '').join(' '));
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');

  /* ---------------------------- admin, desktop --------------------------- */
  await setViewport(1440, 1000);
  await login('admin@kingofkings.sch.ng');
  await navigate(`${base}/portal/fee-categories`);
  await waitFor(`document.body.innerText.includes('Fee categories')`);
  await waitFor(`document.body.innerText.includes('Tuition Fee')`);

  const admin = await evaluate(`(() => {
    const text = document.body.innerText;
    const rows = [...document.querySelectorAll('tbody tr')];
    const body = document.body;
    const navLink = [...document.querySelectorAll('a')].some((a) => a.textContent.trim().startsWith('Fee Categories'));
    return {
      rows: rows.length,
      hasTuition: text.includes('Tuition Fee'),
      hasExam: text.includes('Exam Fee'),
      hasLevy: text.includes('Development Levy'),
      hasNew: text.includes('New category'),
      navLink,
      overflow: body.scrollWidth - window.innerWidth,
      amountCells: rows.map((row) => row.children[3]?.textContent?.trim()).filter(Boolean),
    };
  })()`);
  check('admin sees the active-division fee schedule', admin.rows >= 5, `${admin.rows} rows`);
  check('seeded categories render', admin.hasTuition && admin.hasExam && admin.hasLevy);
  check('admin can add categories', admin.hasNew);
  check('sidebar exposes Fee Categories', admin.navLink);
  check('desktop has no horizontal overflow', admin.overflow <= 0, `overflow ${admin.overflow}px`);
  await screenshot('fee-categories-admin-desktop.png');

  /* ----------------------- add and delete from the UI --------------------- */
  await evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'New category')?.click(); true`);
  await waitFor(`document.querySelector('[role="dialog"] form')`);
  await evaluate(`(() => {
    const setValue = (el, value) => {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      descriptor.set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const form = document.querySelector('[role="dialog"] form');
    setValue(form.querySelector('input[placeholder="e.g. Tuition Fee"]'), 'Smoke Test Fee');
    setValue(form.querySelector('input[type="number"]'), '12500');
    form.requestSubmit();
    return true;
  })()`);
  await waitFor(`document.body.innerText.includes('Smoke Test Fee')`, 15000);
  check('admin can add a category from the screen', true);
  await sleep(1500);

  await navigate(`${base}/portal/fee-categories`);
  await waitFor(`document.body.innerText.includes('Smoke Test Fee')`, 15000);
  const persistedAdd = await evaluate(`document.body.innerText.includes('Smoke Test Fee')`);
  check('new category persists after reload', persistedAdd);

  await evaluate(`[...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '').startsWith('Delete Smoke Test Fee'))?.click(); true`);
  await waitFor(`[...document.querySelectorAll('[role="dialog"] button')].some((b) => b.textContent.trim() === 'Delete category')`);
  await evaluate(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Delete category')?.click(); true`);
  await waitFor(`!document.body.innerText.includes('Smoke Test Fee')`, 15000);
  await sleep(1500);

  await navigate(`${base}/portal/fee-categories`);
  await waitFor(`document.body.innerText.includes('Tuition Fee')`, 15000);
  const persistedDelete = await evaluate(`!document.body.innerText.includes('Smoke Test Fee')`);
  check('deleted category stays gone after reload', persistedDelete);

  /* ---------------------------- admin, mobile ---------------------------- */
  await setViewport(390, 844);
  await sleep(500);
  const mobile390 = await evaluate(`({
    overflow: document.body.scrollWidth - window.innerWidth,
    menu: [...document.querySelectorAll('button')].some((b) => (b.getAttribute('aria-label') ?? '').toLowerCase().includes('menu')),
    heading: document.body.innerText.includes('Fee categories'),
  })`);
  check('390px has no horizontal overflow', mobile390.overflow <= 0, `overflow ${mobile390.overflow}px`);
  check('390px keeps the page heading', mobile390.heading);
  await screenshot('fee-categories-admin-390.png');

  await setViewport(320, 720);
  await sleep(500);
  const mobile320 = await evaluate(`document.body.scrollWidth - window.innerWidth`);
  check('320px has no horizontal overflow', mobile320 <= 0, `overflow ${mobile320}px`);
  await screenshot('fee-categories-admin-320.png');

  /* ------------------------- registrar, view only ------------------------ */
  await setViewport(1440, 1000);
  await login('registrar@kingofkings.sch.ng');
  await navigate(`${base}/portal/fee-categories`);
  await waitFor(`document.body.innerText.includes('Fee categories')`);
  await waitFor(`document.body.innerText.includes('Tuition Fee')`);

  const registrar = await evaluate(`(() => {
    const text = document.body.innerText;
    return {
      rows: document.querySelectorAll('tbody tr').length,
      viewOnly: text.includes('View only'),
      hasNew: text.includes('New category'),
      hasEdit: [...document.querySelectorAll('button')].some((b) => (b.getAttribute('aria-label') ?? '').startsWith('Edit ')),
    };
  })()`);
  check('registrar can view the active-division schedule', registrar.rows >= 5, `${registrar.rows} rows`);
  check('registrar is marked view only', registrar.viewOnly);
  check('registrar cannot add categories', !registrar.hasNew);
  check('registrar cannot edit categories', !registrar.hasEdit);
  await screenshot('fee-categories-registrar-desktop.png');

  /* ------------------- layout regression sweep, other pages -------------- */
  await login('admin@kingofkings.sch.ng');
  const routes = ['/portal', '/portal/fees', '/portal/website', '/portal/team'];
  for (const route of routes) {
    await setViewport(1440, 1000);
    await navigate(`${base}${route}`);
    await waitFor(`document.readyState === 'complete'`);
    await sleep(400);
    const desktop = await evaluate(`({
      overflow: document.body.scrollWidth - window.innerWidth,
      sidebarVisible: (() => {
        const aside = document.querySelector('aside');
        if (!aside) return false;
        return getComputedStyle(aside).display !== 'none';
      })(),
    })`);
    check(`${route} desktop has no overflow`, desktop.overflow <= 0, `overflow ${desktop.overflow}px`);
    check(`${route} shows the desktop sidebar`, desktop.sidebarVisible);

    await setViewport(390, 844);
    await sleep(400);
    const mobile = await evaluate(`(() => {
      const aside = document.querySelector('aside');
      const tabBar = document.querySelector('nav[aria-label="Primary mobile navigation"]');
      return {
        overflow: document.body.scrollWidth - window.innerWidth,
        sidebarHidden: !aside || getComputedStyle(aside).display === 'none',
        tabBar: Boolean(tabBar) && getComputedStyle(tabBar).display !== 'none',
      };
    })()`);
    check(`${route} 390px has no overflow`, mobile.overflow <= 0, `overflow ${mobile.overflow}px`);
    check(`${route} 390px uses the mobile tab bar`, mobile.sidebarHidden && mobile.tabBar);
  }

  check('no uncaught page exceptions', exceptions.length === 0, exceptions.join(' | '));
  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
} catch (error) {
  check('smoke run completed', false, error instanceof Error ? error.message : String(error));
} finally {
  try {
    ws?.close();
  } catch {}
  child.kill();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length) process.exitCode = 1;
}
