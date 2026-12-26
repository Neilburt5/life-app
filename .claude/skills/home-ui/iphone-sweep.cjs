// iPhone screenshot sweep for Home (Life App).
// Run with the playwright-skill executor, against `npm run preview`:
//   node "$SKILL_DIR/run.js" .claude/skills/home-ui/iphone-sweep.cjs
// Env: TARGET_URL, ROUTES, THEMES, DEVICES, ENGINE, SEED_BACKUP, OUT, HEADLESS.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const playwright = require('playwright');

const TARGET_URL = (process.env.TARGET_URL || 'http://localhost:4173/life-app/').replace(/\/?$/, '/');
const DEFAULT_ROUTES = [
  '/', '/semana', '/habitos', '/habitos/nuevo',
  '/entreno', '/entreno/historial', '/entreno/progreso', '/entreno/comidas', '/entreno/nutricion', '/entreno/salud', '/entreno/ejercicios',
  '/finanzas', '/finanzas/movimientos', '/finanzas/nuevo', '/finanzas/suscripciones', '/finanzas/patrimonio', '/finanzas/apple-pay',
  '/mas', '/chino', '/chino/mazos', '/chino/estadisticas', '/chino/escribir',
  '/inversiones', '/inversiones/estadisticas', '/guitarra', '/guitarra/acordes', '/guitarra/progreso', '/ajustes',
];
const list = (v, d) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : d);
const ROUTES = list(process.env.ROUTES, DEFAULT_ROUTES);
const THEMES = list(process.env.THEMES, ['light', 'dark']);
const DEVICES = {
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 },
  se: { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2 },
};
const DEVICE_NAMES = list(process.env.DEVICES, ['iphone', 'se']).filter((d) => DEVICES[d]);
const OUT = process.env.OUT || path.join(os.tmpdir(), `home-iphone-sweep-${Date.now()}`);
const HEADLESS = process.env.HEADLESS !== 'false';

async function launch() {
  const wanted = process.env.ENGINE || 'webkit';
  try {
    return { browser: await playwright[wanted].launch({ headless: HEADLESS }), engine: wanted };
  } catch (e) {
    if (wanted === 'chromium') throw e;
    console.warn(`${wanted} not available (${e.message.split('\n')[0]}); using chromium. Run "npm run install-all-browsers" in the skill folder for WebKit.`);
    return { browser: await playwright.chromium.launch({ headless: HEADLESS }), engine: 'chromium' };
  }
}

const slug = (route) => (route === '/' ? 'hoy' : route.replace(/^\//, '').replace(/[/:]+/g, '_'));

async function seed(page) {
  if (!process.env.SEED_BACKUP) return;
  await page.goto(`${TARGET_URL}#/ajustes`);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Restaurar una copia' }).click();
  await (await chooser).setFiles(path.resolve(process.env.SEED_BACKUP));
  await page.waitForTimeout(1500); // the restore writes to IndexedDB, then shows a message
}

async function checkPage(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const overflow = document.scrollingElement.scrollWidth > vw + 1;
    const small = [];
    for (const el of document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="tab"]')) {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || style.visibility === 'hidden' || el.closest('[hidden]')) continue;
      if (el.matches('input[type="hidden"]')) continue;
      if (r.width < 44 || r.height < 44) {
        const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || el.tagName).trim().slice(0, 40);
        small.push(`${label} (${Math.round(r.width)}×${Math.round(r.height)})`);
      }
    }
    return { overflow, smallTargets: small.slice(0, 20), smallTargetCount: small.length };
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { browser, engine } = await launch();
  const report = { engine, target: TARGET_URL, results: [] };
  try {
    for (const deviceName of DEVICE_NAMES) {
      for (const theme of THEMES) {
        const context = await browser.newContext({
          ...DEVICES[deviceName],
          isMobile: engine !== 'firefox',
          hasTouch: true,
          colorScheme: theme,
          locale: 'es-ES',
          timezoneId: 'Europe/Madrid',
          serviceWorkers: 'block',
        });
        const page = await context.newPage();
        const errors = [];
        page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
        page.on('pageerror', (e) => errors.push(String(e)));
        await seed(page);
        for (const route of ROUTES) {
          errors.length = 0;
          await page.goto(`${TARGET_URL}#${route}`);
          await page.waitForLoadState('domcontentloaded');
          await page.waitForTimeout(400);
          const file = path.join(OUT, `${deviceName}-${theme}-${slug(route)}.png`);
          await page.screenshot({ path: file, fullPage: true });
          const checks = await checkPage(page);
          report.results.push({ device: deviceName, theme, route, screenshot: file, errors: [...errors], ...checks });
          const flags = [checks.overflow && 'OVERFLOW', checks.smallTargetCount && `${checks.smallTargetCount} small targets`, errors.length && `${errors.length} errors`].filter(Boolean);
          console.log(`${deviceName} ${theme} ${route}${flags.length ? '  ⚠ ' + flags.join(', ') : '  ok'}`);
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
    console.log(`\nScreenshots and report.json in ${OUT}`);
  }
})();
