// Home · widget de Hoy para Scriptable (fase 14; extragrande del iPad, fase 17).
// Lee el resumen que publica la app (Ajustes → Widget) y lo pinta en la pantalla de inicio o de bloqueo.
// La URL de lectura: en el parámetro del widget, o guardada una vez al ejecutar este script en Scriptable.
/* global ListWidget, Color, Font, Request, FileManager, Keychain, Alert, SFSymbol, Size, Script, Device, args, config */

const APP_URL = 'https://neilburt5.github.io/life-app/';
const KEY = 'home-widget-url';
const CACHE = 'home-widget-cache.json';
const REFRESH_MIN = 15;

// Paleta de la app (claro / oscuro).
const C = {
  bg: Color.dynamic(new Color('#f5f1e9'), new Color('#0f0e0c')),
  ink: Color.dynamic(new Color('#1d1b17'), new Color('#f1e8da')),
  soft: Color.dynamic(new Color('#5f584c'), new Color('#b0a594')),
  track: Color.dynamic(new Color('#e7e0d3'), new Color('#2e2b26')),
  accent: Color.dynamic(new Color('#5b8c46'), new Color('#8dbd6c')),
  habits: new Color('#e0a13a'),
  training: Color.dynamic(new Color('#4a7fd6'), new Color('#6f9be8')),
  chinese: Color.dynamic(new Color('#b0663c'), new Color('#d48a5c')),
  finance: Color.dynamic(new Color('#5b8c46'), new Color('#8dbd6c')),
  warn: Color.dynamic(new Color('#74500a'), new Color('#e0b062')),
};

// ---------- datos ----------

function readUrl() {
  const param = (args.widgetParameter || '').trim();
  if (param) return param;
  return Keychain.contains(KEY) ? Keychain.get(KEY) : null;
}

function cachePath() {
  const fm = FileManager.local();
  return fm.joinPath(fm.documentsDirectory(), CACHE);
}

function readCache() {
  try {
    const fm = FileManager.local();
    const p = cachePath();
    return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null;
  } catch (e) {
    return null;
  }
}

function writeCache(data) {
  try {
    FileManager.local().writeString(cachePath(), JSON.stringify(data));
  } catch (e) {
    // Sin caché no pasa nada: la próxima vez se vuelve a pedir.
  }
}

/** { data, problem }: data puede venir de la caché si la red falla. */
async function load(url) {
  if (!url) return { data: null, problem: 'nourl' };
  try {
    const req = new Request(url);
    req.timeoutInterval = 10;
    const data = await req.loadJSON();
    const status = req.response ? req.response.statusCode : 200;
    if (status === 404) return { data: null, problem: 'notfound' };
    if (status !== 200 || !data || typeof data.date !== 'string') throw new Error('bad response');
    writeCache(data);
    return { data, problem: null };
  } catch (e) {
    const cached = readCache();
    return { data: cached, problem: 'offline' };
  }
}

// ---------- formato ----------

const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const clock = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const num = (n) => new Intl.NumberFormat('es-ES').format(n);
const eur = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: n >= 1000 ? 0 : 2 }).format(n);
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const shortDay = (iso) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};

/** Lo que se puede decir de cada bloque, o null si la app no lo tiene. */
function blocks(d) {
  const meals = d.meals && (d.meals.count > 0 || d.meals.kcalGoal) ? d.meals : null;
  return {
    habits: d.habitsTotal > 0 ? { done: d.habitsDone, total: d.habitsTotal, list: d.habits || [] } : null,
    workout: d.workout || null,
    meals,
    chinese: d.chinese ? { left: d.chinese.dueCards + (d.chinese.newCards || 0), due: d.chinese.dueCards, fresh: d.chinese.newCards } : null,
    finance: d.finance || null,
  };
}

// ---------- piezas ----------

function text(stack, value, size, color, weight) {
  const t = stack.addText(String(value));
  t.font = weight === 'bold' ? Font.boldSystemFont(size) : weight === 'semi' ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = color || C.ink;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.7;
  return t;
}

function bar(stack, ratio, color, width, height = 5) {
  const track = stack.addStack();
  track.size = new Size(width, height);
  track.backgroundColor = C.track;
  track.cornerRadius = height / 2;
  track.layoutHorizontally();
  const r = Math.max(0, Math.min(1, ratio || 0));
  if (r > 0) {
    const fill = track.addStack();
    fill.size = new Size(Math.max(height, width * r), height);
    fill.backgroundColor = color;
    fill.cornerRadius = height / 2;
  }
  track.addSpacer();
}

function symbol(stack, name, size, color) {
  const sf = SFSymbol.named(name);
  if (!sf) return;
  const img = stack.addImage(sf.image);
  img.imageSize = new Size(size, size);
  img.tintColor = color;
}

function header(w, d, problem) {
  const row = w.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  text(row, 'Hoy', 15, C.ink, 'bold');
  row.addSpacer();
  const today = localDay(new Date());
  if (d.date !== today) text(row, `Datos del ${shortDay(d.date)}`, 10, C.warn, 'semi');
  else text(row, `${problem === 'offline' ? 'Sin conexión · ' : ''}${clock(d.at)}`, 10, problem === 'offline' ? C.warn : C.soft);
}

function habitRows(stack, list, max, size) {
  const shown = list.slice(0, max);
  for (const h of shown) {
    const row = stack.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();
    row.spacing = 5;
    symbol(row, h.done ? 'checkmark.circle.fill' : 'circle', size, h.done ? C.accent : C.soft);
    const t = text(row, h.name, size, h.done ? C.soft : C.ink);
    t.lineLimit = 1;
    row.addSpacer();
    if (h.time) text(row, h.time, size - 2, C.soft);
  }
  if (list.length > max) text(stack, `y ${list.length - max} más`, size - 2, C.soft);
}

/** Una línea "etiqueta · valor" con barra opcional. */
function metric(stack, label, value, color, ratio, width) {
  const box = stack.addStack();
  box.layoutVertically();
  box.spacing = 2;
  text(box, label, 10, color, 'semi');
  text(box, value, 13, C.ink, 'semi');
  if (ratio !== undefined && ratio !== null) bar(box, ratio, color, width, 4);
}

function addMetrics(stack, b, width, max) {
  let n = 0;
  const room = () => n < max;
  if (b.workout && room()) {
    metric(stack, 'Entreno', b.workout.isRestDay ? 'Descanso' : b.workout.title, C.training, null, width);
    n++;
  }
  if (b.meals && room()) {
    const m = b.meals;
    const value = m.kcalGoal ? `${num(m.kcal)} / ${num(m.kcalGoal)} kcal` : `${num(m.kcal)} kcal`;
    metric(stack, m.protein || m.proteinGoal ? `Comidas · ${m.protein}${m.proteinGoal ? `/${m.proteinGoal}` : ''} g prot.` : 'Comidas', value, C.training, m.kcalGoal ? m.kcal / m.kcalGoal : null, width);
    n++;
  }
  if (b.chinese && room()) {
    metric(stack, 'Chino', b.chinese.left === 0 ? 'Repaso hecho' : `${b.chinese.left} ${b.chinese.left === 1 ? 'tarjeta' : 'tarjetas'}`, C.chinese, null, width);
    n++;
  }
  if (b.finance && room()) {
    metric(stack, 'Gasto del mes', eur(b.finance.spent), C.finance, b.finance.budget ? b.finance.spent / b.finance.budget : null, width);
    n++;
  }
  return n;
}

// ---------- tamaños ----------

function message(w, title, body) {
  text(w, 'Hoy', 15, C.ink, 'bold');
  w.addSpacer(6);
  const t = text(w, title, 13, C.ink, 'semi');
  t.lineLimit = 2;
  if (body) {
    const s = text(w, body, 11, C.soft);
    s.lineLimit = 4;
  }
}

function small(w, d, problem) {
  const b = blocks(d);
  header(w, d, problem);
  w.addSpacer(8);
  if (b.habits) {
    text(w, 'Hábitos', 10, C.habits, 'semi');
    const row = w.addStack();
    row.layoutHorizontally();
    row.bottomAlignContent();
    text(row, b.habits.done, 30, C.ink, 'bold');
    text(row, ` / ${b.habits.total}`, 15, C.soft, 'semi');
    bar(w, b.habits.done / b.habits.total, C.habits, 120, 5);
    w.addSpacer();
    addMetrics(w, { ...b, workout: null, finance: null }, 120, 1) || addMetrics(w, b, 120, 1);
  } else {
    w.addSpacer();
    if (addMetrics(w, b, 120, 2) === 0) text(w, 'Nada para hoy', 13, C.soft);
  }
}

function medium(w, d, problem) {
  const b = blocks(d);
  header(w, d, problem);
  w.addSpacer(8);
  const cols = w.addStack();
  cols.layoutHorizontally();
  cols.spacing = 14;
  const left = cols.addStack();
  left.layoutVertically();
  left.spacing = 3;
  left.size = new Size(150, 0);
  if (b.habits) {
    text(left, `Hábitos · ${b.habits.done}/${b.habits.total}`, 10, C.habits, 'semi');
    habitRows(left, b.habits.list, 4, 12);
  } else {
    text(left, 'Hábitos', 10, C.habits, 'semi');
    text(left, 'Hoy no te toca ninguno', 12, C.soft);
  }
  left.addSpacer();
  const right = cols.addStack();
  right.layoutVertically();
  right.spacing = 6;
  if (addMetrics(right, b, 130, 3) === 0) text(right, 'Nada más hoy', 12, C.soft);
  right.addSpacer();
}

function large(w, d, problem) {
  const b = blocks(d);
  header(w, d, problem);
  w.addSpacer(10);
  if (b.habits) {
    const row = w.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();
    text(row, `Hábitos · ${b.habits.done} de ${b.habits.total}`, 11, C.habits, 'semi');
    row.addSpacer();
    bar(row, b.habits.done / b.habits.total, C.habits, 110, 5);
    w.addSpacer(4);
    const list = w.addStack();
    list.layoutVertically();
    list.spacing = 4;
    habitRows(list, b.habits.list, 8, 13);
  } else {
    text(w, 'Hoy no te toca ningún hábito', 12, C.soft);
  }
  w.addSpacer();
  const grid = w.addStack();
  grid.layoutHorizontally();
  grid.spacing = 14;
  const a = grid.addStack();
  a.layoutVertically();
  a.spacing = 8;
  const c = grid.addStack();
  c.layoutVertically();
  c.spacing = 8;
  addMetrics(a, { ...b, chinese: null, finance: null }, 140, 2);
  addMetrics(c, { ...b, workout: null, meals: null }, 140, 2);
}

/** Título de bloque con su color y un valor grande debajo. */
function block(stack, label, value, color) {
  text(stack, label, 11, color, 'semi');
  text(stack, value, 17, C.ink, 'semi');
}

/** Una línea pequeña "valor de meta" con su barra. */
function goalLine(stack, value, ratio, color, width) {
  text(stack, value, 12, C.soft);
  if (ratio !== null && ratio !== undefined) bar(stack, ratio, color, width, 5);
}

/** Solo iPad: tres columnas (hábitos con su hora · entreno y comidas · chino y dinero). */
function extraLarge(w, d, problem) {
  const b = blocks(d);
  header(w, d, problem);
  w.addSpacer(12);
  const cols = w.addStack();
  cols.layoutHorizontally();
  cols.spacing = 24;

  const habits = cols.addStack();
  habits.layoutVertically();
  habits.spacing = 6;
  habits.size = new Size(270, 0);
  if (b.habits) {
    const row = habits.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();
    text(row, `Hábitos · ${b.habits.done} de ${b.habits.total}`, 11, C.habits, 'semi');
    row.addSpacer();
    bar(row, b.habits.done / b.habits.total, C.habits, 90, 5);
    habits.addSpacer(2);
    habitRows(habits, b.habits.list, 9, 14);
  } else {
    text(habits, 'Hábitos', 11, C.habits, 'semi');
    text(habits, 'Hoy no te toca ninguno', 14, C.soft);
  }
  habits.addSpacer();

  const body = cols.addStack();
  body.layoutVertically();
  body.spacing = 4;
  body.size = new Size(170, 0);
  block(body, 'Entreno', b.workout ? (b.workout.isRestDay ? 'Descanso' : b.workout.title) : 'Sin rutina hoy', C.training);
  body.addSpacer(12);
  if (b.meals) {
    const m = b.meals;
    block(body, 'Comidas', `${num(m.kcal)} kcal`, C.training);
    if (m.kcalGoal) goalLine(body, `de ${num(m.kcalGoal)} kcal`, m.kcal / m.kcalGoal, C.training, 150);
    body.addSpacer(4);
    goalLine(body, `${m.protein}${m.proteinGoal ? ` de ${m.proteinGoal}` : ''} g de proteína`, m.proteinGoal ? m.protein / m.proteinGoal : null, C.training, 150);
  } else {
    block(body, 'Comidas', 'Nada apuntado', C.training);
  }
  body.addSpacer();

  const side = cols.addStack();
  side.layoutVertically();
  side.spacing = 4;
  if (b.chinese) {
    block(side, 'Chino', b.chinese.left === 0 ? 'Repaso hecho' : `${b.chinese.left} ${b.chinese.left === 1 ? 'tarjeta' : 'tarjetas'}`, C.chinese);
    if (b.chinese.left > 0) text(side, `Repaso ${b.chinese.due}${b.chinese.fresh !== null && b.chinese.fresh !== undefined ? ` · Nuevas ${b.chinese.fresh}` : ''}`, 12, C.soft);
    side.addSpacer(12);
  }
  if (b.finance) {
    block(side, 'Gasto del mes', eur(b.finance.spent), C.finance);
    if (b.finance.budget) goalLine(side, `de ${eur(b.finance.budget)}`, b.finance.spent / b.finance.budget, C.finance, 150);
    if (b.finance.income !== null && b.finance.income !== undefined) text(side, `Ingresos ${eur(b.finance.income)}`, 12, C.soft);
  }
  side.addSpacer();
}

function accessory(w, d, family) {
  const b = blocks(d);
  const stale = d.date !== localDay(new Date());
  const habits = b.habits ? `${b.habits.done}/${b.habits.total}` : '–';
  if (family === 'accessoryCircular') {
    text(w, habits, 16, Color.white(), 'bold').centerAlignText();
    text(w, 'hábitos', 9, Color.white()).centerAlignText();
    return;
  }
  const parts = [`✓ ${habits}`];
  if (b.meals) parts.push(`${num(b.meals.kcal)} kcal`);
  if (b.chinese && b.chinese.left > 0) parts.push(`汉 ${b.chinese.left}`);
  if (family === 'accessoryInline') {
    text(w, stale ? 'Home · abre la app' : parts.join(' · '), 12, Color.white());
    return;
  }
  text(w, stale ? `Hoy · datos del ${shortDay(d.date)}` : 'Hoy', 12, Color.white(), 'bold');
  text(w, parts.join(' · '), 12, Color.white());
  if (b.workout) text(w, b.workout.isRestDay ? 'Descanso' : b.workout.title, 12, Color.white());
}

// ---------- montaje ----------

async function build(family) {
  const w = new ListWidget();
  const lock = family && family.startsWith('accessory');
  if (!lock) {
    w.backgroundColor = C.bg;
    w.setPadding(14, 14, 14, 14);
  }
  w.url = APP_URL;
  w.refreshAfterDate = new Date(Date.now() + REFRESH_MIN * 60 * 1000);

  const { data, problem } = await load(readUrl());
  if (!data) {
    if (lock) {
      text(w, problem === 'nourl' ? 'Home: falta la URL' : 'Home: sin datos', 12, Color.white());
    } else if (problem === 'nourl') {
      message(w, 'Falta la URL de lectura', 'Cópiala en Home → Ajustes → Widget y pégala en el parámetro del widget.');
    } else if (problem === 'notfound') {
      message(w, 'Aún no hay datos', 'Abre Home para subir el resumen, o comprueba la URL.');
    } else {
      message(w, 'Sin conexión', 'Se actualizará cuando vuelva la red.');
    }
    return w;
  }
  if (lock) accessory(w, data, family);
  else if (family === 'small') small(w, data, problem);
  else if (family === 'extraLarge') extraLarge(w, data, problem);
  else if (family === 'large') large(w, data, problem);
  else medium(w, data, problem);
  return w;
}

/** Al ejecutarlo en Scriptable: pide la URL (si falta) y muestra una vista previa. */
async function setup() {
  const current = readUrl();
  const a = new Alert();
  a.title = 'Widget de Home';
  a.message = 'Pega la URL de lectura (Home → Ajustes → Widget → Copiar URL).';
  a.addTextField('https://…/s/…', current || '');
  a.addAction('Guardar');
  a.addCancelAction('Cancelar');
  if ((await a.present()) === 0) {
    const url = a.textFieldValue(0).trim();
    if (/^https:\/\/.+\/s\/[A-Za-z0-9_-]{32,}$/.test(url)) Keychain.set(KEY, url);
    else {
      const bad = new Alert();
      bad.title = 'Esa URL no parece la de lectura';
      bad.message = 'Debe acabar en /s/ seguido de un código largo.';
      bad.addAction('Vale');
      await bad.present();
    }
  }
}

if (config.runsInWidget) {
  Script.setWidget(await build(config.widgetFamily));
} else {
  if (!(args.widgetParameter || '').trim()) await setup();
  // En el iPad, la vista previa es la extragrande (solo existe allí).
  if (Device.isPad()) await (await build('extraLarge')).presentExtraLarge();
  else await (await build('medium')).presentMedium();
}
Script.complete();
