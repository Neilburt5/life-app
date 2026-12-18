import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { LifeDatabase } from '../../src/data/db';
import { createChineseRepository } from '../../src/modules/chinese/data/repository';
import { DIRECTION_LABELS } from '../../src/modules/chinese/domain/labels';
import { buildQueue } from '../../src/modules/chinese/domain/queue';
import { missingCards, newCard } from '../../src/modules/chinese/domain/scheduler';
import { hanSequence } from '../../src/modules/chinese/domain/strokes';
import { DEFAULT_DIRECTIONS } from '../../src/modules/chinese/domain/types';
import { isCard } from '../../src/modules/chinese/domain/validation';
import { deck, note } from './factories';

const NOW = new Date('2026-12-18T10:00:00Z');

describe('"Escribir el hanzi" card', () => {
  it('is opt-in for new decks and valid in backups', () => {
    expect(DEFAULT_DIRECTIONS).toEqual(['recognition', 'production']);
    expect(DIRECTION_LABELS.writing).toBe('Escribir el hanzi');
    expect(isCard(newCard('n', 'd', 'writing', 0, NOW))).toBe(true);
  });

  it('missingCards: adds what each note lacks, keeping the note order; a note without cards goes last', () => {
    const a = note('d', { id: 'a' });
    const b = note('d', { id: 'b' });
    const c = note('d', { id: 'c' });
    const cards = [newCard('a', 'd', 'recognition', 4, NOW), newCard('a', 'd', 'production', 4, NOW), newCard('b', 'd', 'recognition', 7, NOW), newCard('b', 'd', 'production', 7, NOW), newCard('b', 'd', 'writing', 7, NOW)];
    const add = missingCards([a, b, c], cards, NOW);
    expect(add.map((x) => [x.id, x.order, x.state])).toEqual([
      ['a|writing', 4, 'new'],
      ['c|recognition', 8, 'new'], ['c|production', 8, 'new'], ['c|writing', 8, 'new'],
    ]);
    expect(missingCards([a, b, c], [...cards, ...add], NOW)).toEqual([]);
  });

  it('shows only in decks that enable it, after its siblings, one card per note a day', () => {
    const off = deck({ id: 'off', directions: ['recognition', 'production'] });
    const on = deck({ id: 'on', directions: ['recognition', 'production', 'writing'], position: 1 });
    const cards = [
      ...(['recognition', 'production', 'writing'] as const).map((d) => newCard('x', 'off', d, 0, NOW)),
      ...(['recognition', 'production', 'writing'] as const).map((d) => newCard('y', 'on', d, 0, NOW)),
      newCard('z', 'on', 'writing', 1, NOW),
    ];
    const q = buildQueue(cards, [off, on], [], NOW);
    expect(q.fresh.map((c) => c.id)).toEqual(['x|recognition', 'y|recognition', 'z|writing']);
  });

  it('ensureCards gives older notes their writing card, once', async () => {
    const repo = createChineseRepository(new LifeDatabase(`zh-ensure-${Math.random()}`), () => NOW);
    const d = await repo.saveDeck({ name: 'HSK', newPerDay: 20, reviewsPerDay: 200, directions: ['recognition', 'production'] });
    await repo.db.zhNotes.add(note(d, { id: 'old' }));
    await repo.db.zhCards.bulkAdd([newCard('old', d, 'recognition', 0, NOW), newCard('old', d, 'production', 0, NOW)]);
    expect(await repo.ensureCards()).toBe(1);
    expect(await repo.ensureCards()).toBe(0);
    expect((await repo.db.zhCards.get('old|writing'))?.order).toBe(0);
  });

  it('writes repeated characters every time', () => {
    expect(hanSequence('谢谢 你!')).toEqual(['谢', '谢', '你']);
  });
});
