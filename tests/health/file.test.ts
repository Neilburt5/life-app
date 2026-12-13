import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { LifeDatabase } from '../../src/data/db';
import { createHealthRepository } from '../../src/modules/health/data/repository';
import { parseHealthFile, parseNumber, parseSleep } from '../../src/modules/health/domain/healthFile';
import { parseShortcutDate } from '../../src/shared/shortcutFile';

describe('salud.txt', () => {
  it('reads one day per line, with empty fields', () => {
    const r = parseHealthFile('2026-12-12T23:30:00+01:00|9532|7,25|54|512\n2026-12-13|4.210||56|\n');
    expect(r.invalid).toEqual([]);
    expect(r.days).toEqual([
      { day: '2026-12-12', steps: 9532, sleepMin: 435, restingHr: 54, activeKcal: 512 },
      { day: '2026-12-13', steps: 4210, sleepMin: null, restingHr: 56, activeKcal: null },
    ]);
  });

  it('reads a steps-only shortcut (date|steps)', () => {
    expect(parseHealthFile('2026-12-13T23:30:00+01:00|9532\n').days).toEqual([{ day: '2026-12-13', steps: 9532, sleepMin: null, restingHr: null, activeKcal: null }]);
  });

  it('the last line of a day wins (the automation also writes yesterday)', () => {
    const r = parseHealthFile('13/12/2026|100|||\n12/12/2026|200|6|50|\n13/12/2026|9800|7:10|52|430');
    expect(r.days).toEqual([
      { day: '2026-12-12', steps: 200, sleepMin: 360, restingHr: 50, activeKcal: null },
      { day: '2026-12-13', steps: 9800, sleepMin: 430, restingHr: 52, activeKcal: 430 },
    ]);
  });

  it('reads numbers as Shortcuts may write them', () => {
    expect(['9532', '9.532', '12.345.678', '9532,4', '7.5', '54 lpm', '', '1,234.5', 'abc'].map(parseNumber).map((n) => (typeof n === 'symbol' ? 'bad' : n)))
      .toEqual([9532, 9532, 12345678, 9532.4, 7.5, 54, null, 1234.5, 'bad']);
    expect(['7:30', '7,5', '7.5', '450', '27000', '7 h 30 min', '450 min', '7 h', '', '7:75'].map(parseSleep).map((n) => (typeof n === 'symbol' ? 'bad' : n))).toEqual([450, 450, 450, 450, 450, 450, 450, 420, null, 'bad']);
  });

  it('skips empty, comment and header lines, and lists what makes no sense', () => {
    const r = parseHealthFile('fecha|pasos|sueño|fc|kcal\n# prueba\n\nayer|100|||\n2026-12-12|abc|||\n2026-12-12|100||5|\n2026-12-11||||\n2026-12-10|100|||');
    expect(r.days.map((d) => d.day)).toEqual(['2026-12-10']);
    expect(r.invalid).toEqual(['ayer|100|||', '2026-12-12|abc|||', '2026-12-12|100||5|']);
  });

  it('reads the dates like the Apple Pay import, two-digit years too', () => {
    expect(['2026-12-09T19:45:00+01:00', '9/12/2026', '09-12-2026 23:30', '9/12/26', '31/02/2026', 'x'].map(parseShortcutDate))
      .toEqual(['2026-12-09', '2026-12-09', '2026-12-09', '2026-12-09', null, null]);
  });
});

describe('importing Salud days', () => {
  it('adds new days, corrects changed ones and leaves the rest', async () => {
    const repo = createHealthRepository(new LifeDatabase(`hf-${Math.random()}`), () => new Date('2026-12-13T22:30:00Z'));
    const first = parseHealthFile('2026-12-11|5000|7|55|300\n2026-12-12|6000|6|54|350').days;
    expect(await repo.importDays(first)).toEqual({ added: 2, updated: 0, same: 0 });
    const again = parseHealthFile('2026-12-12|6500|6|54|350\n2026-12-13|7000|8|53|400\n2026-12-11|5000|7|55|300').days;
    expect(await repo.importDays(again)).toEqual({ added: 1, updated: 1, same: 1 });
    expect(await repo.db.healthDays.get('2026-12-12')).toMatchObject({ steps: 6500, importedAt: '2026-12-13T22:30:00.000Z' });
    expect(await repo.db.healthDays.count()).toBe(3);
  });
});
