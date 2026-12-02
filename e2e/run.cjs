// End-to-end check of the web build against fake.cjs. Screenshots go to e2e/shots.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'shots');
const BASE = process.env.BASE || 'http://localhost:8081';
const API = process.env.API || 'http://localhost:54321';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = async () => (await fetch(`${API}/__state?full=1`)).json();

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'], defaultViewport: { width: 412, height: 915, isMobile: true, hasTouch: true } });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push('console: ' + m.text()));
  let n = 0;
  const shot = async (name) => {
    await sleep(500);
    await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png` });
  };
  const visible = async (text) => {
    const vis = [];
    for (const e of await page.$$(`::-p-text(${text})`)) if (await e.isVisible()) vis.push(e);
    return vis;
  };
  const click = async (text, index = 0) => {
    await page.waitForSelector(`::-p-text(${text})`, { timeout: 15000 });
    const vis = await visible(text);
    await (index < 0 ? vis[vis.length + index] : vis[index]).click();
  };
  const tab = (href) => page.evaluate((h) => [...document.querySelectorAll(`a[href="${h}"]`)].find((a) => a.offsetParent)?.click(), href);
  const waitText = (t) => page.waitForSelector(`::-p-text(${t})`, { timeout: 15000 });
  const label = (l, i = 0) => page.evaluate(([l, i]) => [...document.querySelectorAll(`[aria-label="${l}"]`)].filter((e) => e.offsetParent)[i]?.click(), [l, i]);
  let ok = false;
  try {
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    await shot('login-system');
    await page.evaluate(() => localStorage.setItem('gymlocal:prefs', JSON.stringify({ theme: 'dark', lang: 'de' })));
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    const inputs = await page.$$('input');
    await inputs[0].type('test@example.com');
    await inputs[1].type('geheim123');
    await click('Anmelden', 1);

    // first start of the account: introduction, then skip
    await waitText('Willkommen');
    await shot('onboarding');
    await click('Weiter');
    await shot('onboarding-2');
    await click('Überspringen');
    await waitText('NÄCHSTES TRAINING');
    await shot('today');

    await click('Training starten');
    await waitText('Beenden');
    await shot('session');
    for (let i = 1; i <= 3; i++) {
      await label(`Satz ${i} abhaken`);
      await sleep(250);
    }
    await shot('sets-logged');
    await page.evaluate(() => [...document.querySelectorAll('[aria-label="Zeiten anzeigen"]')][0]?.click());
    await waitText('Pro Satz');
    await shot('timing');
    await page.keyboard.press('Escape');
    await label('Schließen');
    await sleep(300);
    await label('Menü');
    await waitText('Kürzer trainieren');
    await shot('session-menu');
    await click('Kürzer trainieren');
    await sleep(300);
    await shot('shorter');
    await label('Schließen');
    await sleep(300);

    await click('Beenden');
    await sleep(300);
    await click('Beenden', -1);
    await waitText('Training erledigt');
    await shot('summary');
    await click('Fertig');
    await waitText('SERIE');
    await sleep(2000);
    for (const [href, text] of [['/history', 'Verlauf'], ['/analysis', 'Größte Hebel'], ['/body', 'SCHÄTZUNGEN'], ['/more', 'TRAINING']]) {
      await tab(href);
      await waitText(text);
      await shot(href.slice(1));
    }
    // analysis: hover a heatmap cell, the octagon slider, the large view
    await tab('/analysis');
    await waitText('Größte Hebel');
    await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-analysis-full.png`, fullPage: true });
    const cell = await page.$('[aria-label^="Latissimus 4"]');
    if (cell) {
      await cell.evaluate((e) => e.scrollIntoView({ block: 'center' }));
      await cell.hover();
      await sleep(300);
      await shot('analysis-heat-hover');
    }
    await label('Eine Session zurück');
    await sleep(300);
    await page.evaluate(() => [...document.querySelectorAll('div')].find((e) => e.textContent === 'Verteilung' && e.offsetParent)?.scrollIntoView({ block: 'start' }));
    await sleep(300);
    await shot('analysis-radar');
    await page.evaluate(() => [...document.querySelectorAll('div')].find((e) => e.textContent === 'Trainingstage' && e.offsetParent)?.scrollIntoView({ block: 'start' }));
    await sleep(300);
    const day = await page.$('[aria-label*="★"]');
    if (day) {
      await day.hover();
      await sleep(300);
    }
    await shot('analysis-days');
    await label('Vergrößern', 2);
    await sleep(800);
    await shot('analysis-days-zoom');
    await label('Schließen');
    await sleep(500);
    await tab('/body');
    await waitText('V-TAPER');
    await page.evaluate(() => [...document.querySelectorAll('div')].find((e) => e.textContent === 'V-TAPER (SCHULTER ZU TAILLE)' && e.offsetParent)?.scrollIntoView({ block: 'start' }));
    await sleep(400);
    await shot('body-vtaper');

    // history detail with inline editing and undo
    await tab('/history');
    await sleep(400);
    await page.evaluate(() => [...document.querySelectorAll('[tabindex]')].find((e) => e.textContent?.includes('Ganzkörper') && e.offsetParent)?.click());
    await waitText('Training löschen');
    await shot('history-detail');
    await page.goBack();
    await sleep(500);

    for (const [route, text] of [['/settings', 'Trainings pro Woche'], ['/goals', 'SCHWERPUNKT-MUSKELN'], ['/import', 'Aus anderen Apps importieren'], ['/badges', 'NÄCHSTE ZIELE']]) {
      await page.evaluate((r) => window.history.pushState({}, '', r), route);
      await page.goto(BASE + route, { waitUntil: 'networkidle0' });
      await waitText(text);
      await shot(route.slice(1));
    }

    // light design and English
    await page.evaluate(() => localStorage.setItem('gymlocal:prefs', JSON.stringify({ theme: 'light', lang: 'en' })));
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    await waitText('NEXT SESSION');
    await shot('today-light-en');
    await tab('/analysis');
    await waitText('Biggest levers');
    await shot('analysis-light-en');
    await page.setViewport({ width: 1280, height: 900 });
    await sleep(600);
    await shot('analysis-desktop');
    await label('Enlarge', 0);
    await sleep(800);
    const wcell = await page.$('[aria-label^="Lats W"]');
    if (wcell) {
      await wcell.hover();
      await sleep(300);
    }
    await shot('analysis-desktop-zoom');
    await label('Close');
    await sleep(400);
    await page.setViewport({ width: 412, height: 915, isMobile: true, hasTouch: true });
    await page.evaluate(() => localStorage.setItem('gymlocal:prefs', JSON.stringify({ theme: 'dark', lang: 'de' })));

    const st = await state();
    const app = st.db.sessions.filter((s) => s.source === 'app');
    console.log('sessions from app:', app.length, 'status', app[0]?.status, 'next targets:', JSON.stringify(app[0]?.summary?.next?.[0]?.after));
    console.log('settings prefs:', JSON.stringify(st.db.user_settings[0]?.prefs));
    const upperIds = new Set(st.db.routines.filter((r) => r.name === 'Oberkörper').map((r) => r.id));
    const synced = st.db.routine_exercises.filter((r) => upperIds.has(r.routine_id) && String(r.targets_reason || '').startsWith('Aus Ganzkörper'));
    console.log('upper-body targets moved on from the whole-body session:', synced.length);
    ok = app.length === 1 && app[0].status === 'done' && synced.length >= 1;
  } catch (e) {
    console.log('FAILED', e.message);
    await shot('failure');
  } finally {
    console.log('page errors:', errors.length ? errors : 'none');
    await browser.close();
    process.exit(ok && !errors.length ? 0 : 1);
  }
})();
