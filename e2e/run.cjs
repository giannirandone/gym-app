// End-to-end check of the web build against fake.cjs. Screenshots go to e2e/shots.
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'shots');
const BASE = process.env.BASE || 'http://localhost:8081';
const API = process.env.API || 'http://localhost:54321';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const ROUTINE = process.env.ROUTINE || 'Ganzkörper';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = async () => (await fetch(`${API}/__state?full=1`)).json();

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'], defaultViewport: { width: 412, height: 915, isMobile: true, hasTouch: true } });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  let n = 0;
  const shot = async (name) => {
    await sleep(400);
    await page.screenshot({ path: `${OUT}/${String(++n).padStart(2, '0')}-${name}.png` });
  };
  const click = async (text, index = 0) => {
    await page.waitForSelector(`::-p-text(${text})`, { timeout: 15000 });
    const vis = [];
    for (const e of await page.$$(`::-p-text(${text})`)) if (await e.isVisible()) vis.push(e);
    await vis[index].click();
  };
  const tab = (href) => page.evaluate((h) => [...document.querySelectorAll(`a[href="${h}"]`)].find((a) => a.offsetParent)?.click(), href);
  const waitText = (t) => page.waitForSelector(`::-p-text(${t})`, { timeout: 15000 });
  let ok = false;
  try {
    await page.goto(BASE, { waitUntil: 'networkidle0' });
    const inputs = await page.$$('input');
    await inputs[0].type('test@example.com');
    await inputs[1].type('geheim123');
    await click('Anmelden', 1);
    await waitText('NÄCHSTES TRAINING');
    await shot('today');
    await click('Training starten');
    await click("Los geht's");
    await waitText('Beenden');
    await shot('session');
    for (let i = 1; i <= 3; i++) {
      await page.evaluate((l) => document.querySelector(`[aria-label="${l}"]`)?.click(), `Satz ${i} erledigt`);
      await sleep(250);
    }
    await shot('sets-logged');
    await click('Beenden');
    await click('Beenden und auswerten');
    await waitText('Training erledigt');
    await shot('summary');
    await click('Fertig');
    await waitText('DIESE WOCHE');
    await sleep(2500);
    for (const [href, text] of [['/history', 'Trainings'], ['/progress', 'TRAININGS PRO WOCHE'], ['/body', 'GEWICHT'], ['/more', 'ROUTINEN']]) {
      await tab(href);
      await waitText(text);
      await shot(href.slice(1));
    }
    const st = await state();
    const app = st.db.sessions.filter((s) => s.source === 'app');
    console.log('sessions from app:', app.length, 'status', app[0]?.status, 'next targets:', JSON.stringify(app[0]?.summary?.next?.[0]?.after));
    ok = app.length === 1 && app[0].status === 'done';
  } catch (e) {
    console.log('FAILED', e.message);
    await shot('failure');
  } finally {
    console.log('page errors:', errors.length ? errors : 'none');
    await browser.close();
    process.exit(ok && !errors.length ? 0 : 1);
  }
})();
