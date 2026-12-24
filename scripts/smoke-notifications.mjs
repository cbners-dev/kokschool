#!/usr/bin/env node
/**
 * Browser smoke test for the notification bell.
 *
 * Signs in as a student, parent and teacher and checks that the derived feed
 * surfaces new assignments, quizzes, results and marking queues, that the
 * unread count is right, and that read receipts survive a reload.
 *
 * Usage: node scripts/smoke-notifications.mjs [baseUrl]
 *        npm run smoke:notifications
 */
import { spawn } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { existsSync } from 'node:fs';

const base = (process.argv[2] ?? 'http://127.0.0.1:5173').replace(/\/$/, '');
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

const port = 9224;
const profile = await mkdtemp(join(tmpdir(), 'kok-notify-'));
const child = spawn(
  chrome,
  [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    '--window-size=1440,1000',
    'about:blank',
  ],
  { stdio: 'ignore' },
);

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
  await waitFor(`document.querySelector('button[aria-haspopup="dialog"]')`, 20000);
}

const bellLabel = () =>
  evaluate(`document.querySelector('button[aria-haspopup="dialog"]')?.getAttribute('aria-label') ?? ''`);
const unreadCount = async () => {
  const label = await bellLabel();
  const match = label.match(/(\d+) unread/);
  return match ? Number(match[1]) : 0;
};

async function openBell() {
  await evaluate(`document.querySelector('button[aria-haspopup="dialog"]')?.click(); true`);
  await waitFor(`document.querySelector('[role="dialog"][aria-label="Notifications"]')`);
  return evaluate(`document.querySelector('[role="dialog"][aria-label="Notifications"]').innerText`);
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
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      consoleErrors.push(message.params.args?.map((arg) => arg.value ?? arg.description ?? '').join(' '));
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');

  /* -------------------------------- student ------------------------------- */
  await setViewport(1440, 1000);
  await login('student@kingofkings.sch.ng');

  const studentUnread = await unreadCount();
  check('student sees unread notifications', studentUnread > 0, `${studentUnread} unread`);

  const studentPanel = await openBell();
  check('feed includes a new assignment', /assignment/i.test(studentPanel));
  check('feed includes the open quiz', /quiz/i.test(studentPanel));
  check('feed includes the published result', /result is ready/i.test(studentPanel));
  check('feed includes school notices', /notice|announcement|school/i.test(studentPanel));

  await evaluate(`(() => {
    const nav = document.querySelector('nav[aria-label="Portal navigation"]');
    if (nav?.querySelector('a[href="/portal/assignments"]')) return true;
    const group = [...(nav?.querySelectorAll('button') ?? [])].find(
      (button) => button.textContent.trim().toLowerCase() === 'daily learning',
    );
    group?.click();
    return true;
  })()`);
  await waitFor(`document.querySelector('nav[aria-label="Portal navigation"] a[href="/portal/assignments"]')`);
  const sidebarBadges = await evaluate(`document.querySelector('nav[aria-label="Portal navigation"] a[href="/portal/assignments"]').innerText.trim()`);
  check('sidebar shows an assignment badge', /\d/.test(sidebarBadges), sidebarBadges.replace(/\s+/g, ' '));

  await evaluate(`[...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Mark all read')?.click(); true`);
  await waitFor(`document.querySelector('button[aria-haspopup="dialog"]')?.getAttribute('aria-label') === 'Notifications'`, 10000);
  const afterMark = await evaluate(`document.querySelector('[role="dialog"][aria-label="Notifications"]').innerText`);
  check('mark all read clears the badge', true);
  check('panel confirms everything is read', /all caught up/i.test(afterMark));

  const storage = await evaluate(`localStorage.getItem('kok.notifications.read.v1') ?? ''`);
  check('read receipts are stored on the device', storage.length > 2, `${storage.length} bytes`);

  await navigate(`${base}/portal`);
  await waitFor(`document.querySelector('button[aria-haspopup="dialog"]')`);
  check('read state survives a reload', (await unreadCount()) === 0);

  /* -------------------------------- parent -------------------------------- */
  await login('parent@kingofkings.sch.ng');
  const parentPanel = await openBell();
  check('parent gets a result alert for current-division child', (parentPanel.match(/result is ready/gi) ?? []).length >= 1);
  check('parent feed stays free of learning assignments', !/assignment/i.test(parentPanel));

  // A parent with children in both schools switches the viewing division to
  // see the other child's result alert.
  await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); true`);
  await waitFor(`!document.querySelector('[role="dialog"][aria-label="Notifications"]')`);
  await evaluate(`(() => {
    const buttons = [...document.querySelectorAll('[aria-label="View division"] button')];
    const secondary = buttons.find((button) => button.textContent.trim() === 'Secondary');
    secondary?.click();
    return Boolean(secondary);
  })()`);
  await sleep(300);
  const secondaryPanel = await openBell();
  check(
    'parent sees result alert after switching division',
    /result is ready/i.test(secondaryPanel) && parentPanel !== secondaryPanel,
  );

  /* -------------------------------- teacher ------------------------------- */
  await login('teacher@kingofkings.sch.ng');
  const teacherPanel = await openBell();
  check('teacher sees pending marking work', /awaiting marking/i.test(teacherPanel));
  check('teacher feed does not leak family results', !/result is ready/i.test(teacherPanel));

  /* --------------------------------- mobile ------------------------------- */
  await setViewport(390, 844);
  await login('student@kingofkings.sch.ng');
  const mobile = await evaluate(`({
    overflow: document.body.scrollWidth - window.innerWidth,
    bell: Boolean(document.querySelector('button[aria-haspopup="dialog"]')),
  })`);
  check('mobile keeps the notification bell', mobile.bell);
  check('mobile has no horizontal overflow', mobile.overflow <= 0, `overflow ${mobile.overflow}px`);

  const relevantErrors = consoleErrors.filter((line) => !/favicon|manifest|Failed to load resource/i.test(line));
  check('no console errors on the notification screens', relevantErrors.length === 0, relevantErrors.slice(0, 2).join(' | '));
} catch (error) {
  check('notification smoke test completed', false, error instanceof Error ? error.message : String(error));
} finally {
  ws?.close();
  child.kill();
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
process.exit(failed.length ? 1 : 0);
