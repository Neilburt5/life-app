import { isIsoDay } from '../../../shared/dates';
import { DIRECTIONS, type CardState, type Deck, type Direction, type Note } from './types';

export type DeckDraft = Pick<Deck, 'name' | 'newPerDay' | 'reviewsPerDay' | 'directions'>;
export type NoteDraft = Pick<Note, 'deckId' | 'hanzi' | 'pinyin' | 'meaning' | 'example' | 'tags' | 'origin'>;

/** Longest origin kept. */
export const MAX_ORIGIN = 80;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isIsoTime = (v: unknown): v is string => isStr(v) && !Number.isNaN(Date.parse(v));
const STATES: readonly CardState[] = ['new', 'learning', 'review', 'relearning'];

export const MAX_PER_DAY = 9999;

export const isDirection = (v: unknown): v is Direction => DIRECTIONS.includes(v as Direction);

const isDirections = (v: unknown): v is Direction[] =>
  Array.isArray(v) && v.length > 0 && v.every(isDirection) && new Set(v).size === v.length;

export function isDeck(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isStr(v.name) && isInt(v.newPerDay, 0, MAX_PER_DAY) && isInt(v.reviewsPerDay, 0, MAX_PER_DAY)
    && isDirections(v.directions) && Number.isInteger(v.position) && isStr(v.createdAt) && isStr(v.updatedAt);
}

export function isNote(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isStr(v.deckId) && isStr(v.hanzi) && isStr(v.pinyin) && isStr(v.meaning) && isStr(v.example)
    && Array.isArray(v.tags) && v.tags.every(isStr) && (v.origin === undefined || isStr(v.origin)) && isStr(v.createdAt) && isStr(v.updatedAt);
}

/** Backups before v12 have no `origin`: read as ''. */
export function noteFromBackup(row: unknown): Note {
  const n = row as Note;
  return n.origin === undefined ? { ...n, origin: '' } : n;
}

export function isCard(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isStr(v.noteId) && isStr(v.deckId) && isDirection(v.direction) && STATES.includes(v.state as CardState)
    && isIsoTime(v.due) && isNum(v.stability) && isNum(v.difficulty) && isNum(v.scheduledDays) && isInt(v.learningSteps, 0, 1000)
    && isInt(v.reps, 0, 1e9) && isInt(v.lapses, 0, 1e9) && (v.lastReview === null || isIsoTime(v.lastReview)) && Number.isInteger(v.order);
}

export function isReviewLog(v: unknown): boolean {
  return isObj(v) && isStr(v.id) && isStr(v.cardId) && isStr(v.noteId) && isStr(v.deckId) && isDirection(v.direction) && isIsoDay(v.day)
    && isIsoTime(v.reviewedAt) && isInt(v.grade, 1, 4) && STATES.includes(v.stateBefore as CardState) && isIsoTime(v.due)
    && isNum(v.scheduledDays) && isNum(v.stability) && isNum(v.difficulty);
}

/** Messages in Spanish for the form; empty when valid. */
export function validateDeck(d: DeckDraft): string[] {
  const errors: string[] = [];
  if (d.name.trim() === '') errors.push('Ponle un nombre al mazo.');
  if (d.name.length > 80) errors.push('El nombre es demasiado largo.');
  if (!isInt(d.newPerDay, 0, MAX_PER_DAY)) errors.push('Las tarjetas nuevas al día tienen que ser un número entero entre 0 y 9999.');
  if (!isInt(d.reviewsPerDay, 0, MAX_PER_DAY)) errors.push('Los repasos al día tienen que ser un número entero entre 0 y 9999.');
  if (!isDirections(d.directions)) errors.push('Elige al menos una dirección.');
  return errors;
}

export function validateNote(d: NoteDraft): string[] {
  const errors: string[] = [];
  if (d.hanzi.trim() === '') errors.push('Escribe los caracteres.');
  if (d.meaning.trim() === '') errors.push('Escribe el significado.');
  if (d.deckId === '') errors.push('Elige un mazo.');
  if (d.origin.trim().length > MAX_ORIGIN) errors.push('El origen es demasiado largo.');
  return errors;
}

/** Comparable form of a hanzi field for duplicate checks: no spaces. */
export const hanziKey = (hanzi: string) => hanzi.normalize('NFC').replace(/\s+/g, '');

/** Tags from free text: split on spaces or commas, no '#', no repeats. */
export function parseTags(text: string): string[] {
  return [...new Set(text.split(/[\s,]+/).map((t) => t.replace(/^#/, '')).filter((t) => t !== ''))];
}
