import { type LifeDatabase, db as defaultDb } from '../../../data/db';
import type { ImportPlan } from '../domain/anki';
import { answerCard, missingCards, newCard } from '../domain/scheduler';
import { DIRECTIONS, type Card, type Deck, type Grade, type Note } from '../domain/types';
import { type DeckDraft, hanziKey, type NoteDraft } from '../domain/validation';

const newId = () => crypto.randomUUID();

const cleanNote = (d: NoteDraft) => ({
  deckId: d.deckId,
  hanzi: d.hanzi.trim(),
  pinyin: d.pinyin.trim(),
  meaning: d.meaning.trim(),
  example: d.example.trim(),
  tags: [...new Set(d.tags.map((t) => t.trim()).filter((t) => t !== ''))],
  origin: d.origin.trim(),
});

export function createChineseRepository(db: LifeDatabase, clock: () => Date = () => new Date()) {
  const nowIso = () => clock().toISOString();

  /** Next new-card order in a deck: after every card already there. */
  async function nextOrder(deckId: string): Promise<number> {
    const cards = await db.zhCards.where('deckId').equals(deckId).toArray();
    return cards.reduce((max, c) => Math.max(max, c.order), -1) + 1;
  }

  return {
    db,

    /* ---------- Decks ---------- */

    async saveDeck(draft: DeckDraft & { id?: string }): Promise<string> {
      const now = nowIso();
      const data = {
        name: draft.name.trim(), newPerDay: draft.newPerDay, reviewsPerDay: draft.reviewsPerDay,
        directions: DIRECTIONS.filter((d) => draft.directions.includes(d)),
      };
      if (draft.id) {
        const existing = await db.zhDecks.get(draft.id);
        if (!existing) throw new Error('El mazo ya no existe.');
        await db.zhDecks.put({ ...existing, ...data, updatedAt: now });
        await this.ensureCards();
        return existing.id;
      }
      const all = await db.zhDecks.toArray();
      const position = all.reduce((max, d) => Math.max(max, d.position), -1) + 1;
      const deck: Deck = { ...data, id: newId(), position, createdAt: now, updatedAt: now };
      await db.zhDecks.add(deck);
      return deck.id;
    },

    /** Deletes a deck with its notes and cards. Review history is kept. */
    async deleteDeck(id: string): Promise<void> {
      await db.transaction('rw', db.zhDecks, db.zhNotes, db.zhCards, async () => {
        await db.zhCards.where('deckId').equals(id).delete();
        await db.zhNotes.where('deckId').equals(id).delete();
        await db.zhDecks.delete(id);
      });
    },

    /* ---------- Notes ---------- */

    /** A note in the deck with the same characters, other than `exceptId`. */
    async findDuplicate(deckId: string, hanzi: string, exceptId?: string): Promise<Note | undefined> {
      const key = hanziKey(hanzi);
      if (key === '') return undefined;
      const notes = await db.zhNotes.where('deckId').equals(deckId).toArray();
      return notes.find((n) => n.id !== exceptId && hanziKey(n.hanzi) === key);
    },

    /** Saves a note. A new note gets one card per direction; moving a note moves its cards to the end of the new deck. */
    async saveNote(draft: NoteDraft & { id?: string }): Promise<string> {
      const now = nowIso();
      const data = cleanNote(draft);
      return db.transaction('rw', db.zhNotes, db.zhCards, db.zhDecks, async () => {
        if (!(await db.zhDecks.get(data.deckId))) throw new Error('El mazo ya no existe.');
        if (draft.id) {
          const existing = await db.zhNotes.get(draft.id);
          if (!existing) throw new Error('La nota ya no existe.');
          if (existing.deckId !== data.deckId) {
            const order = await nextOrder(data.deckId);
            await db.zhCards.where('noteId').equals(existing.id).modify({ deckId: data.deckId, order });
          }
          await db.zhNotes.put({ ...existing, ...data, updatedAt: now });
          return existing.id;
        }
        const note: Note = { ...data, id: newId(), createdAt: now, updatedAt: now };
        const order = await nextOrder(data.deckId);
        await db.zhNotes.add(note);
        await db.zhCards.bulkAdd(DIRECTIONS.map((d) => newCard(note.id, note.deckId, d, order, clock())));
        return note.id;
      });
    },

    /** Deletes a note and its cards. Review history is kept. */
    async deleteNote(id: string): Promise<void> {
      await db.transaction('rw', db.zhNotes, db.zhCards, async () => {
        await db.zhCards.where('noteId').equals(id).delete();
        await db.zhNotes.delete(id);
      });
    },

    /** Adds an Anki import (decks, notes, cards) in one transaction: all or nothing. */
    async importPlan(plan: ImportPlan): Promise<void> {
      await db.transaction('rw', db.zhDecks, db.zhNotes, db.zhCards, async () => {
        await db.zhDecks.bulkAdd(plan.decks);
        await db.zhNotes.bulkAdd(plan.notes);
        await db.zhCards.bulkAdd(plan.cards);
      });
      await this.ensureCards();
    },

    /** Adds the cards notes are missing (e.g. "Escribir el hanzi" for older notes). Returns how many. */
    async ensureCards(): Promise<number> {
      return db.transaction('rw', db.zhNotes, db.zhCards, async () => {
        const [notes, cards] = await Promise.all([db.zhNotes.toArray(), db.zhCards.toArray()]);
        const add = missingCards(notes, cards, clock());
        if (add.length > 0) await db.zhCards.bulkAdd(add);
        return add.length;
      });
    },

    /* ---------- Reviews ---------- */

    /** Records an answer. Returns the card as it was, for undo. */
    async answer(cardId: string, grade: Grade): Promise<{ before: Card; logId: string }> {
      return db.transaction('rw', db.zhCards, db.zhReviews, async () => {
        const before = await db.zhCards.get(cardId);
        if (!before) throw new Error('La tarjeta ya no existe.');
        const { card, log } = answerCard(before, grade, clock(), newId());
        await db.zhCards.put(card);
        await db.zhReviews.add(log);
        return { before, logId: log.id };
      });
    },

    /** Undoes an answer: removes its log entry and restores the card, unless it was deleted meanwhile. */
    async undoAnswer(before: Card, logId: string): Promise<void> {
      await db.transaction('rw', db.zhCards, db.zhReviews, async () => {
        await db.zhReviews.delete(logId);
        if (await db.zhCards.get(before.id)) await db.zhCards.put(before);
      });
    },
  };
}

export type ChineseRepository = ReturnType<typeof createChineseRepository>;

export const chineseRepo = createChineseRepository(defaultDb);

const LAST_DECK_KEY = 'chinese.lastDeck';

/** The deck last used for a new note (device-local, not backed up). */
export async function getLastDeck(): Promise<string | null> {
  const entry = await defaultDb.meta.get(LAST_DECK_KEY);
  return typeof entry?.value === 'string' ? entry.value : null;
}

export async function setLastDeck(deckId: string): Promise<void> {
  await defaultDb.meta.put({ key: LAST_DECK_KEY, value: deckId });
}
