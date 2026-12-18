import { describe, expect, it } from 'vitest';
import { buildQueue, nextCard, queueCounts } from '../../src/modules/chinese/domain/queue';
import { answerCard, formatInterval, newCard, previewGrades } from '../../src/modules/chinese/domain/scheduler';
import { activeCards, forecast, reviewsByDay, stateCounts, streak, todayStats } from '../../src/modules/chinese/domain/stats';
import { hanziTones, pinyinTones, splitPinyin, syllableTone } from '../../src/modules/chinese/domain/tones';
import { hanziKey, isCard, isReviewLog, parseTags, validateDeck, validateNote } from '../../src/modules/chinese/domain/validation';
import { cardsOf, deck, log, note, reviewCard } from './factories';

// 11:00 in Madrid.
const NOW = new Date('2026-12-14T10:00:00.000Z');
const TODAY = '2026-12-14';

describe('scheduler', () => {
  it('previews four answers for a new card, from minutes to days', () => {
    const card = newCard('n', 'd', 'recognition', 0, NOW);
    const p = previewGrades(card, NOW);
    expect(formatInterval(NOW, new Date(p[1].due))).toBe('1 min');
    expect(formatInterval(NOW, new Date(p[3].due))).toBe('10 min');
    expect(p[4].state).toBe('review');
    expect(p[4].scheduledDays).toBeGreaterThan(1);
  });

  it('answers a card and logs it with the state before', () => {
    const card = newCard('n', 'd', 'production', 0, NOW);
    const { card: next, log: entry } = answerCard(card, 3, NOW, 'log1');
    expect(next.state).toBe('learning');
    expect(next.reps).toBe(1);
    expect(next.lastReview).toBe(NOW.toISOString());
    expect(entry).toMatchObject({ id: 'log1', cardId: 'n|production', day: TODAY, grade: 3, stateBefore: 'new', due: next.due });
    expect(isCard(next)).toBe(true);
    expect(isReviewLog(entry)).toBe(true);
  });

  it('lapses a review card on "Otra vez" and grows intervals on "Bien"', () => {
    const card = reviewCard('d', '2026-12-14T08:00:00.000Z', { stability: 20, scheduledDays: 20, lastReview: '2026-11-24T08:00:00.000Z' });
    const again = answerCard(card, 1, NOW, 'a').card;
    expect(again).toMatchObject({ state: 'relearning', lapses: 1 });
    const good = answerCard(card, 3, NOW, 'b').card;
    expect(good.state).toBe('review');
    expect(good.scheduledDays).toBeGreaterThan(20);
  });

  it('formats intervals in Spanish units', () => {
    const at = (ms: number) => new Date(NOW.getTime() + ms);
    expect(formatInterval(NOW, at(5 * 3600_000))).toBe('5 h');
    expect(formatInterval(NOW, at(3 * 86400_000))).toBe('3 d');
    expect(formatInterval(NOW, at(75 * 86400_000))).toBe('2,5 meses');
    expect(formatInterval(NOW, at(30 * 86400_000))).toBe('1 mes');
    expect(formatInterval(NOW, at(400 * 86400_000))).toBe('1,1 años');
  });
});

describe('queue', () => {
  it('limits new cards per deck, one card per note, in order', () => {
    const d = deck({ newPerDay: 2 });
    const notes = [note(d.id), note(d.id), note(d.id)];
    const cards = notes.flatMap((nt, i) => cardsOf(nt, i));
    const q = buildQueue(cards, [d], [], NOW);
    expect(q.fresh.map((c) => c.id)).toEqual([`${notes[0].id}|recognition`, `${notes[1].id}|recognition`]);
  });

  it('counts today\'s new answers against the limit and buries siblings of studied notes', () => {
    const d = deck({ newPerDay: 2 });
    const notes = [note(d.id), note(d.id), note(d.id)];
    const cards = notes.flatMap((nt, i) => cardsOf(nt, i));
    const studied = { ...cards[0], state: 'learning' as const, due: '2026-12-14T09:55:00.000Z' };
    const q = buildQueue([studied, ...cards.slice(1)], [d], [log(cards[0], TODAY, { stateBefore: 'new' }), log(cards[0], '2026-12-13', { stateBefore: 'new' })], NOW);
    expect(q.learning.map((c) => c.id)).toEqual([studied.id]);
    expect(q.fresh.map((c) => c.noteId)).toEqual([notes[1].id]);
  });

  it('shows only enabled directions', () => {
    const d = deck({ directions: ['production'] });
    const q = buildQueue(cardsOf(note(d.id), 0), [d], [], NOW);
    expect(q.fresh.map((c) => c.direction)).toEqual(['production']);
  });

  it('takes review cards due today, most overdue first, within the review limit', () => {
    const d = deck({ reviewsPerDay: 2 });
    const late = reviewCard(d.id, '2026-12-10T08:00:00.000Z');
    const tonight = reviewCard(d.id, '2026-12-14T21:00:00.000Z');
    const yesterday = reviewCard(d.id, '2026-12-13T08:00:00.000Z');
    const tomorrow = reviewCard(d.id, '2026-12-15T08:00:00.000Z');
    const q = buildQueue([tonight, tomorrow, yesterday, late], [d], [], NOW);
    expect(q.review.map((c) => c.id)).toEqual([late.id, yesterday.id]);
    const after = buildQueue([tonight, tomorrow, yesterday], [d], [log(late, TODAY, { stateBefore: 'review' })], NOW);
    expect(after.review.map((c) => c.id)).toEqual([yesterday.id]);
  });

  it('serves learning due, then reviews, then new, then learning ahead', () => {
    const d = deck();
    const nt = note(d.id);
    const [fresh] = cardsOf(nt, 0);
    const rev = reviewCard(d.id, '2026-12-13T08:00:00.000Z');
    const soon = reviewCard(d.id, '2026-12-14T10:15:00.000Z', { state: 'learning', scheduledDays: 0 });
    const due = reviewCard(d.id, '2026-12-14T09:59:00.000Z', { state: 'relearning', scheduledDays: 0 });
    expect(nextCard(buildQueue([fresh, rev, soon, due], [d], [], NOW), NOW)?.id).toBe(due.id);
    expect(nextCard(buildQueue([fresh, rev, soon], [d], [], NOW), NOW)?.id).toBe(rev.id);
    expect(nextCard(buildQueue([fresh, soon], [d], [], NOW), NOW)?.id).toBe(fresh.id);
    expect(nextCard(buildQueue([soon], [d], [], NOW), NOW)?.id).toBe(soon.id);
    const later = { ...soon, due: '2026-12-14T11:00:00.000Z' };
    const q = buildQueue([later], [d], [], NOW);
    expect(nextCard(q, NOW)).toBeNull();
    expect(queueCounts(q)).toEqual({ fresh: 0, learning: 1, review: 0, total: 1 });
  });

  it('studies one deck when asked', () => {
    const a = deck({ position: 0 });
    const b = deck({ position: 1 });
    const cards = [...cardsOf(note(a.id), 0), ...cardsOf(note(b.id), 0)];
    expect(buildQueue(cards, [a, b], [], NOW, b.id).fresh.map((c) => c.deckId)).toEqual([b.id]);
    expect(buildQueue(cards, [b, a], [], NOW).fresh.map((c) => c.deckId)).toEqual([a.id, b.id]);
  });
});

describe('stats', () => {
  const d = deck();
  const c = reviewCard(d.id, '2026-12-14T08:00:00.000Z');

  it('summarises today and the streak', () => {
    const logs = [log(c, TODAY, { grade: 1 }), log(c, TODAY, { grade: 3, stateBefore: 'new' }), log(c, '2026-12-13'), log(c, '2026-12-12'), log(c, '2026-12-10')];
    expect(todayStats(logs, TODAY)).toEqual({ reviews: 2, correctPct: 50, newSeen: 1 });
    expect(todayStats([], TODAY).correctPct).toBeNull();
    expect(streak(logs, TODAY)).toBe(3);
    expect(streak(logs.slice(2), TODAY)).toBe(2);
    expect(streak(logs.slice(2), '2026-12-16')).toBe(0);
  });

  it('counts cards by state, only enabled directions', () => {
    const only = deck({ directions: ['recognition'] });
    const cards = [
      ...cardsOf(note(only.id), 0),
      reviewCard(only.id, '2026-12-20T08:00:00.000Z', { scheduledDays: 30 }),
      reviewCard(only.id, '2026-12-20T08:00:00.000Z', { scheduledDays: 5 }),
      reviewCard(only.id, '2026-12-20T08:00:00.000Z', { state: 'relearning' }),
    ];
    expect(stateCounts(activeCards(cards, [only]))).toEqual({ fresh: 1, learning: 2, mature: 1 });
    expect(activeCards(cards, [])).toEqual([]);
  });

  it('forecasts the next days, with overdue cards today', () => {
    const cards = [
      reviewCard(d.id, '2026-12-01T08:00:00.000Z'),
      reviewCard(d.id, '2026-12-14T20:00:00.000Z'),
      reviewCard(d.id, '2026-12-16T08:00:00.000Z'),
      reviewCard(d.id, '2027-01-30T08:00:00.000Z'),
      ...cardsOf(note(d.id), 0),
    ];
    expect(forecast(cards, TODAY, 3)).toEqual([
      { day: '2026-12-14', count: 2 }, { day: '2026-12-15', count: 0 }, { day: '2026-12-16', count: 1 },
    ]);
  });

  it('counts reviews per day, with empty days', () => {
    expect(reviewsByDay([log(c, '2026-12-12'), log(c, '2026-12-14'), log(c, '2026-12-14'), log(c, '2026-12-01')], '2026-12-12', TODAY))
      .toEqual([{ day: '2026-12-12', count: 1 }, { day: '2026-12-13', count: 0 }, { day: '2026-12-14', count: 2 }]);
  });
});

describe('tones', () => {
  it('reads tone marks, digits and the neutral tone', () => {
    expect([syllableTone('mā'), syllableTone('má'), syllableTone('mǎ'), syllableTone('mà'), syllableTone('ma')]).toEqual([1, 2, 3, 4, 5]);
    expect([syllableTone('nü3'), syllableTone('lǜ'), syllableTone('hao3'), syllableTone('Běi')]).toEqual([3, 4, 3, 3]);
    expect(syllableTone('ma\u0300')).toBe(4);
  });

  it('splits pinyin and pairs syllables with characters', () => {
    expect(splitPinyin("xī'ān, nǐ hǎo!")).toEqual(['xī', 'ān', 'nǐ', 'hǎo']);
    expect(hanziTones('你好！', 'nǐ hǎo')).toEqual([{ text: '你', tone: 3 }, { text: '好', tone: 3 }, { text: '！', tone: 5 }]);
    expect(hanziTones('谢谢', 'xièxie').map((s) => s.tone)).toEqual([5, 5]);
    expect(pinyinTones('xiè xie')).toEqual([{ text: 'xiè', tone: 4 }, { text: ' ', tone: 5 }, { text: 'xie', tone: 5 }]);
  });
});

describe('validation', () => {
  it('checks deck and note forms', () => {
    expect(validateDeck({ name: 'HSK', newPerDay: 20, reviewsPerDay: 200, directions: ['recognition'] })).toEqual([]);
    expect(validateDeck({ name: ' ', newPerDay: -1, reviewsPerDay: 1.5, directions: [] })).toHaveLength(4);
    expect(validateNote({ deckId: 'd', hanzi: '好', pinyin: '', meaning: 'bien', example: '', tags: [], origin: '' })).toEqual([]);
    expect(validateNote({ deckId: '', hanzi: ' ', pinyin: '', meaning: '', example: '', tags: [], origin: '' })).toHaveLength(3);
  });

  it('normalises hanzi for duplicates and parses tags', () => {
    expect(hanziKey(' 你 好 ')).toBe('你好');
    expect(parseTags('#hsk1, comida  hsk1')).toEqual(['hsk1', 'comida']);
  });
});
