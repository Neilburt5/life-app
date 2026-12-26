import { describe, expect, it } from 'vitest';
import SCRIPT from '../../widget/home-widget.js?raw';

/**
 * Runs widget/home-widget.js against a small fake of the Scriptable API, in every widget size and
 * data case, to catch runtime errors and check what it writes. It is not a pixel check.
 */
const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor as new (...a: string[]) => (...v: unknown[]) => Promise<void>;

interface Env {
  family?: string;
  inWidget?: boolean;
  param?: string;
  keychain?: Record<string, string>;
  response?: { status: number; body: unknown } | 'offline';
  cache?: unknown;
  alertInput?: string;
  pad?: boolean;
}

function run(env: Env) {
  const texts: string[] = [];
  const files = new Map<string, string>(env.cache ? [['/docs/home-widget-cache.json', JSON.stringify(env.cache)]] : []);
  const keychain = new Map(Object.entries(env.keychain ?? {}));
  let set: unknown = null;
  let presented: string | false = false;
  let requested: string | null = null;

  class Stack {
    children: unknown[] = [];
    size: unknown; backgroundColor: unknown; cornerRadius = 0; spacing = 0; url: unknown; refreshAfterDate: unknown;
    layoutHorizontally() {} layoutVertically() {} centerAlignContent() {} bottomAlignContent() {} topAlignContent() {} setPadding() {}
    addStack() { const s = new Stack(); this.children.push(s); return s; }
    addSpacer() { return {}; }
    addText(v: string) {
      if (typeof v !== 'string') throw new Error('addText needs a string');
      texts.push(v);
      return { font: null, textColor: null, lineLimit: 0, minimumScaleFactor: 1, centerAlignText() {}, leftAlignText() {} };
    }
    addImage(img: unknown) { if (!img) throw new Error('no image'); return { imageSize: null, tintColor: null }; }
    async presentMedium() { presented = 'medium'; }
    async presentExtraLarge() { presented = 'extraLarge'; }
  }
  class Color { hex: string; constructor(hex: string) { this.hex = hex; } static dynamic(a: Color) { return a; } static white() { return new Color('#fff'); } }
  const Font = { boldSystemFont: (n: number) => n, semiboldSystemFont: (n: number) => n, systemFont: (n: number) => n };
  class Request {
    timeoutInterval = 60;
    response: { statusCode: number } | null = null;
    url: string;
    constructor(url: string) { this.url = url; requested = url; }
    async loadJSON() {
      const r = env.response ?? 'offline';
      if (r === 'offline') throw new Error('The Internet connection appears to be offline.');
      this.response = { statusCode: r.status };
      return r.body;
    }
  }
  const FileManager = { local: () => ({
    documentsDirectory: () => '/docs', joinPath: (a: string, b: string) => `${a}/${b}`,
    fileExists: (p: string) => files.has(p), readString: (p: string) => files.get(p)!, writeString: (p: string, v: string) => void files.set(p, v),
  }) };
  const Keychain = { contains: (k: string) => keychain.has(k), get: (k: string) => keychain.get(k), set: (k: string, v: string) => void keychain.set(k, v) };
  class Alert {
    title = ''; message = ''; private fields: string[] = [];
    addTextField(_p: string, v: string) { this.fields.push(env.alertInput ?? v); }
    addAction() {} addCancelAction() {}
    async present() { return 0; }
    textFieldValue(i: number) { return this.fields[i]; }
  }
  const SFSymbol = { named: (n: string) => ({ image: { n } }) };
  class Size { w: number; h: number; constructor(w: number, h: number) { this.w = w; this.h = h; } }
  const Script = { setWidget: (w: unknown) => { set = w; }, complete: () => undefined };
  const args = { widgetParameter: env.param ?? null };
  const Device = { isPad: () => env.pad ?? false };
  const config = { runsInWidget: env.inWidget ?? true, widgetFamily: env.family ?? 'medium' };

  const fn = new AsyncFunction('ListWidget', 'Color', 'Font', 'Request', 'FileManager', 'Keychain', 'Alert', 'SFSymbol', 'Size', 'Script', 'Device', 'args', 'config', SCRIPT);
  return fn(Stack, Color, Font, Request, FileManager, Keychain, Alert, SFSymbol, Size, Script, Device, args, config)
    .then(() => ({ texts, set: set as Stack | null, presented, requested, keychain, files }));
}

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const URL_ = `https://life-app-sync.me.workers.dev/s/${'a'.repeat(43)}`;
const full = () => ({
  at: new Date().toISOString(), date: today(),
  habits: [
    { name: 'Leer', done: true, time: '22:30' }, { name: 'Agua', done: false, time: null }, { name: 'Gimnasio', done: false, time: '18:00' },
    { name: 'Meditar', done: false, time: null }, { name: 'Estirar', done: true, time: null },
  ],
  habitsDone: 2, habitsTotal: 5,
  workout: { title: 'Pierna', isRestDay: false },
  meals: { kcal: 1170, kcalGoal: 2200, protein: 66, proteinGoal: 140, count: 2 },
  chinese: { dueCards: 13, newCards: 8 },
  finance: { month: '2026-12', spent: 892.63, income: null, budget: null, currency: 'EUR' },
});
const empty = () => ({
  at: new Date().toISOString(), date: today(), habits: [], habitsDone: 0, habitsTotal: 0, workout: null,
  meals: { kcal: 0, kcalGoal: null, protein: 0, proteinGoal: null, count: 0 }, chinese: null, finance: null,
});
const FAMILIES = ['small', 'medium', 'large', 'extraLarge', 'accessoryRectangular', 'accessoryInline', 'accessoryCircular'];

describe('Scriptable widget', () => {
  for (const family of FAMILIES) {
    it(`draws ${family} with full and with empty data`, async () => {
      const a = await run({ family, param: URL_, response: { status: 200, body: full() } });
      expect(a.set).not.toBeNull();
      expect(a.requested).toBe(URL_);
      expect(a.texts.join(' ')).toMatch(/2\/5|2 de 5|^2| 2 /);
      const b = await run({ family, param: URL_, response: { status: 200, body: empty() } });
      expect(b.set).not.toBeNull();
    });
  }

  it('medium: habits with times, workout, meals vs goal, Chinese cards', async () => {
    const { texts } = await run({ family: 'medium', param: URL_, response: { status: 200, body: full() } });
    expect(texts).toEqual(expect.arrayContaining(['Hoy', 'Hábitos · 2/5', 'Leer', '22:30', 'Entreno', 'Pierna', '21 tarjetas']));
    expect(texts).toContain('1170 / 2200 kcal'); // es-ES groups from 5 digits (CLDR), as on iOS
    expect(texts).toContain('y 1 más');
  });

  it('large: also the month spending', async () => {
    const { texts } = await run({ family: 'large', param: URL_, response: { status: 200, body: full() } });
    expect(texts).toContain('Gasto del mes');
    expect(texts.some((t) => /892,63/.test(t))).toBe(true);
  });

  it('extraLarge (iPad): every habit with its time, workout, kcal and protein vs goal, Chinese split, spending', async () => {
    const body = { ...full(), finance: { month: '2026-12', spent: 892.63, income: 2100, budget: 1200, currency: 'EUR' } };
    const { texts } = await run({ family: 'extraLarge', param: URL_, response: { status: 200, body } });
    expect(texts).toEqual(expect.arrayContaining(['Hábitos · 2 de 5', 'Leer', 'Agua', 'Gimnasio', 'Meditar', 'Estirar', '18:00', 'Pierna', '1170 kcal', 'de 2200 kcal', '66 de 140 g de proteína', '21 tarjetas', 'Repaso 13 · Nuevas 8', 'Gasto del mes']));
    expect(texts).not.toContain('y 1 más');
    expect(texts.some((t) => /^de 1200/.test(t))).toBe(true);
    expect(texts.some((t) => /^Ingresos 2100/.test(t))).toBe(true);
    const rest = await run({ family: 'extraLarge', param: URL_, response: { status: 200, body: { ...empty(), workout: { title: '', isRestDay: true } } } });
    expect(rest.texts).toEqual(expect.arrayContaining(['Hoy no te toca ninguno', 'Descanso', 'Nada apuntado']));
  });

  it('run on an iPad: the preview is the extra-large one', async () => {
    const r = await run({ inWidget: false, pad: true, keychain: { 'home-widget-url': URL_ }, alertInput: URL_, response: { status: 200, body: full() } });
    expect(r.presented).toBe('extraLarge');
  });

  it('says when the data is from another day', async () => {
    const { texts } = await run({ family: 'medium', param: URL_, response: { status: 200, body: { ...full(), date: '2026-12-13' } } });
    expect(texts).toContain('Datos del 13 dic');
  });

  it('offline: draws the cached summary and says so; without cache, a message', async () => {
    const a = await run({ family: 'medium', param: URL_, response: 'offline', cache: full() });
    expect(a.texts.some((t) => t.startsWith('Sin conexión'))).toBe(true);
    expect(a.texts).toContain('Pierna');
    const b = await run({ family: 'small', param: URL_, response: 'offline' });
    expect(b.texts).toContain('Sin conexión');
  });

  it('caches a good answer for later', async () => {
    const { files } = await run({ param: URL_, response: { status: 200, body: full() } });
    expect(JSON.parse(files.get('/docs/home-widget-cache.json')!).workout.title).toBe('Pierna');
  });

  it('404 and missing URL explain what to do', async () => {
    expect((await run({ param: URL_, response: { status: 404, body: { error: 'not found' } } })).texts).toContain('Aún no hay datos');
    expect((await run({})).texts).toContain('Falta la URL de lectura');
    expect((await run({ family: 'accessoryInline' })).texts).toContain('Home: falta la URL');
  });

  it('run in Scriptable: saves a valid URL in the Keychain and shows a preview', async () => {
    const r = await run({ inWidget: false, alertInput: URL_, response: { status: 200, body: full() } });
    expect(r.keychain.get('home-widget-url')).toBe(URL_);
    expect(r.requested).toBe(URL_);
    expect(r.presented).toBe('medium');
    const bad = await run({ inWidget: false, alertInput: 'https://example.com', response: { status: 200, body: full() } });
    expect(bad.keychain.has('home-widget-url')).toBe(false);
  });

  it('the widget parameter wins over the saved URL', async () => {
    const other = `https://x.workers.dev/s/${'b'.repeat(43)}`;
    const r = await run({ param: other, keychain: { 'home-widget-url': URL_ }, response: { status: 200, body: full() } });
    expect(r.requested).toBe(other);
  });
});
