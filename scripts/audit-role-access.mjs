#!/usr/bin/env node
/**
 * Role separation audit against a running deployment.
 *
 * Signs in as each demo role, then compares what the browser actually shows
 * (sidebar links, dashboard copy and route access) with the shared access
 * matrix in `src/lib/access.ts`. That file is the same source of truth the
 * navigation and the `<RequireRole>` route guards use, so this audit fails if
 * the two ever drift apart.
 *
 * Usage: node scripts/audit-role-access.mjs [baseUrl]
 *        npm run audit:roles -- http://127.0.0.1:5173
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const base = (process.argv[2] ?? 'https://kokschool.vercel.app').replace(/\/$/, '');
const chrome = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean).find((candidate) => existsSync(candidate));
if (!chrome) {
  console.error('Chrome not found. Set CHROME_PATH.');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Expected access, loaded from the app's own TypeScript source. The project
// supports Node 20, which cannot import .ts directly, so transpile first.
// ---------------------------------------------------------------------------
async function loadAccess() {
  const source = await readFile(new URL('../src/lib/access.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const dir = await mkdtemp(join(tmpdir(), 'kok-access-'));
  const file = join(dir, 'access.mjs');
  await writeFile(file, outputText);
  return import(pathToFileURL(file).href);
}

/** Portal route for every feature in the matrix (mirrors src/App.tsx). */
const FEATURE_ROUTES = {
  dashboard: '/portal',
  admissions: '/portal/admissions',
  students: '/portal/students',
  fees: '/portal/fees',
  'fee-categories': '/portal/fee-categories',
  'payment-settings': '/portal/payment-settings',
  library: '/portal/library',
  lms: '/portal/lms',
  timetable: '/portal/timetable',
  results: '/portal/results',
  attendance: '/portal/attendance',
  announcements: '/portal/announcements',
  messages: '/portal/messages',
  team: '/portal/team',
  website: '/portal/website',
  profile: '/portal/profile',
  assignments: '/portal/assignments',
  quizzes: '/portal/quiz',
  achievements: '/portal/achievements',
  reading: '/portal/reading',
  tutor: '/portal/tutor',
  competitions: '/portal/competitions',
  kingdom: '/portal/kingdom-builders',
  progress: '/portal/progress',
};

/** High-signal copy that must not leak when the role cannot open a section. */
const FEATURE_COPY = {
  fees: ['TOTAL BILLED', 'OUTSTANDING', 'FEES COLLECTED', 'Fee collection', 'Record a payment', 'Pay fees'],
  website: ['Website Content', 'Website content'],
  team: ['Team & Roles'],
  messages: ['Enquiries'],
  admissions: ['Review admissions', 'OPEN APPLICATIONS'],
  'fee-categories': ['Fee Categories'],
  'payment-settings': ['Payment Settings', 'Payment settings'],
  results: ['Report cards', 'Report card'],
  attendance: ['Mark attendance', 'ATTENDANCE RATE'],
  quizzes: ['Weekly Quiz', 'QUIZZES OPEN'],
  assignments: ['AWAITING MARKING', 'Set assignments'],
  library: ['Library resources', 'LIBRARY TITLES'],
  tutor: ['AI Tutor', 'Ask the tutor'],
  achievements: ['Points & Rewards', 'POINTS AWARDED'],
  competitions: ['Competitions'],
  kingdom: ['Kingdom Builders'],
  reading: ['Reading Club', 'READING COMPLETIONS'],
  lms: ['Learning (LMS)'],
  timetable: ['Timetable'],
  progress: ['Progress Tracker'],
  students: ['Student directory'],
  announcements: ['Announcements', 'ANNOUNCEMENTS'],
};

const accounts = [
  { role: 'ADMIN', email: 'admin@kingofkings.sch.ng' },
  { role: 'ADMIN_PRIMARY', email: 'primaryadmin@kingofkings.sch.ng' },
  { role: 'ADMIN_SECONDARY', email: 'secondaryadmin@kingofkings.sch.ng' },
  { role: 'REGISTRAR', email: 'registrar@kingofkings.sch.ng' },
  { role: 'ACCOUNTANT', email: 'accountant@kingofkings.sch.ng' },
  { role: 'TEACHER', email: 'teacher@kingofkings.sch.ng' },
  { role: 'TEACHER', email: 'primaryteacher1@kingofkings.sch.ng' },
  { role: 'LIBRARIAN', email: 'librarian@kingofkings.sch.ng' },
  { role: 'PARENT', email: 'parent@kingofkings.sch.ng' },
  { role: 'STUDENT', email: 'student@kingofkings.sch.ng' },
];

const port = 9224;
const profile = await mkdtemp(join(tmpdir(), 'kok-audit-'));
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

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'evaluate failed');
  return result.result?.value;
}

async function waitFor(expression, timeout = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}

async function navigate(url) {
  await send('Page.navigate', { url });
  await waitFor(`document.readyState === 'complete'`, 30000);
}

async function login(email) {
  await navigate(`${base}/portal/login`);
  await evaluate(`(() => { try { localStorage.clear(); sessionStorage.clear(); } catch {} return true; })()`);
  await navigate(`${base}/portal/login`);
  await waitFor(`document.querySelector('input[type=email]')`, 30000);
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
  await waitFor(`location.pathname.startsWith('/portal') && !location.pathname.startsWith('/portal/login')`, 30000);
  await waitFor(`document.querySelector('aside') && (document.querySelector('main')?.innerText ?? '').trim().length > 0`, 30000);
  await sleep(800);
}

async function expandAllGroups() {
  // Sidebar groups are collapsible and may be collapsed on fresh load.
  // Expand them so the audit can read every nav link.
  for (let i = 0; i < 12; i += 1) {
    const clicked = await evaluate(`(() => {
      const btn = [...document.querySelectorAll('aside nav button[aria-expanded="false"]')][0];
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    if (!clicked) break;
    await sleep(120);
  }
}

async function snapshot() {
  await expandAllGroups();
  return evaluate(`(() => {
    const links = [...document.querySelectorAll('aside a[href^="/portal"]')].map((a) => ({
      text: a.textContent.trim(),
      href: a.getAttribute('href') || '',
    })).filter((link) => link.text);
    // de-dupe by href (dashboard can appear in multiple places defensively)
    const seen = new Set();
    const unique = links.filter((l) => (seen.has(l.href) ? false : (seen.add(l.href), true)));
    const main = document.querySelector('main')?.innerText ?? '';
    return { links: unique, main };
  })()`);
}

const BLOCKED_MARKERS = ["don't have access to this page", 'Access restricted'];

async function waitForRouteSettled(route) {
  const target = route;
  const markers = ["don't have access to this page", "Access restricted"];
  const started = Date.now();
  while (Date.now() - started < 20000) {
    const state = await evaluate(`(() => {
      const path = location.pathname;
      const text = document.body?.innerText ?? '';
      const main = (document.querySelector('main')?.innerText ?? '').trim();
      const hasLogin = Boolean(document.querySelector('input[type=email]'));
      const blocked = ${JSON.stringify(markers)}.some((m) => text.includes(m));
      return { path, mainLen: main.length, hasLogin, blocked, ready: document.readyState };
    })()`);
    if (state.blocked) return state;
    if (state.hasLogin && state.path.startsWith('/portal/login')) return state;
    if (state.path === target && state.mainLen > 0 && state.ready === 'complete') return state;
    if (state.path !== target && !state.path.startsWith('/portal/login') && state.mainLen > 0 && state.ready === 'complete') return state;
    await sleep(250);
  }
  return evaluate(`(() => {
    const path = location.pathname;
    const text = document.body?.innerText ?? '';
    const main = (document.querySelector('main')?.innerText ?? '').trim();
    const hasLogin = Boolean(document.querySelector('input[type=email]'));
    const blocked = ${JSON.stringify(markers)}.some((m) => text.includes(m));
    return { path, mainLen: main.length, hasLogin, blocked, ready: document.readyState, timedOut: true };
  })()`);
}

async function isBlocked(route, email) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await navigate(`${base}${route}`);
    const state = await waitForRouteSettled(route);
    if (state.hasLogin && state.path.startsWith('/portal/login')) {
      if (attempt === 0) {
        await login(email);
        continue;
      }
      return { blocked: false, error: 'redirected-to-login' };
    }
    return { blocked: Boolean(state.blocked), error: state.timedOut ? 'timeout' : '' };
  }
  return { blocked: false, error: 'retry-exhausted' };
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

let FEATURES;
let ROLE_FEATURES;
try {
  ({ FEATURES, ROLE_FEATURES } = await loadAccess());
} catch (error) {
  console.error(`Could not load src/lib/access.ts: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}

const featureForRoute = new Map(Object.entries(FEATURE_ROUTES).map(([feature, route]) => [route, feature]));
const missingRoutes = FEATURES.filter((feature) => !FEATURE_ROUTES[feature]);
const extraRoutes = Object.keys(FEATURE_ROUTES).filter((feature) => !FEATURES.includes(feature));
if (missingRoutes.length || extraRoutes.length) {
  check('route table matches the access matrix', false,
    [...missingRoutes.map((f) => `no route for ${f}`), ...extraRoutes.map((f) => `unknown feature ${f}`)].join(', '));
} else {
  check('route table matches the access matrix', true);
}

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
    }
  });

  await send('Page.enable');
  await send('Runtime.enable');

  for (const account of accounts) {
    const { role, email } = account;
    const allowed = new Set(ROLE_FEATURES[role] ?? []);
    const label = `${role} (${email})`;
    console.log(`\n=== ${label} ===`);

    await login(email);
    const { links, main } = await snapshot();
    console.log('nav:', links.map((link) => link.text).join(' | '));

    // 1. The sidebar must never link to a section the role cannot open.
    const leaked = links.filter((link) => {
      const feature = featureForRoute.get(link.href);
      return feature && !allowed.has(feature);
    });
    check(`${label}: sidebar only links to allowed sections`, leaked.length === 0,
      leaked.map((link) => link.text).join(', '));

    // 2. Every allowed section (dashboard included) must be reachable from it.
    const linked = new Set(links.map((link) => featureForRoute.get(link.href)).filter(Boolean));
    const missing = [...allowed].filter((feature) => !linked.has(feature));
    check(`${label}: sidebar lists every allowed section`, missing.length === 0, missing.join(', '));

    // 3. Dashboard copy must not advertise sections the role cannot open.
    const blob = `${links.map((link) => link.text).join(' ')} ${main}`;
    const forbidden = [];
    for (const [feature, words] of Object.entries(FEATURE_COPY)) {
      if (allowed.has(feature)) continue;
      const hit = words.find((word) => blob.includes(word));
      if (hit) forbidden.push(hit);
    }
    check(`${label}: dashboard copy hides forbidden sections`, forbidden.length === 0, forbidden.join(', '));

    // 4. Every matrix entry must agree with the actual route guard.
    let routeFailures = 0;
    for (const feature of FEATURES) {
      const route = FEATURE_ROUTES[feature];
      const { blocked, error } = await isBlocked(route, email);
      const shouldBlock = !allowed.has(feature);
      if (blocked === shouldBlock) continue;
      routeFailures += 1;
      check(`${label}: ${route} ${shouldBlock ? 'blocked' : 'allowed'}`, false,
        (shouldBlock ? 'route was reachable' : 'route was blocked') + (error ? ` (${error})` : ''));
    }
    if (routeFailures === 0) {
      check(`${label}: all ${FEATURES.length} routes match the access matrix`, true);
    }
  }

  check('audit completed', true);
} catch (error) {
  check('audit completed', false, error instanceof Error ? error.message : String(error));
} finally {
  try {
    ws?.close();
  } catch {}
  child.kill();
  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length) process.exitCode = 1;
}
