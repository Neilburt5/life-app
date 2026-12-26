import { recordChanges, revertChanges } from './changeJournal';
import { db } from './db';

/**
 * The "Deshacer" offer after a delete (T82). Deletes still take two taps; after the second one the
 * shell shows "<label> · Deshacer" for a few seconds. A new offer replaces the previous one.
 */
export interface UndoOffer {
  id: number;
  label: string;
  revert: () => Promise<void> | void;
}

let offer: UndoOffer | null = null;
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function subscribeUndo(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const currentUndo = (): UndoOffer | null => offer;

/** Offers to undo something kept outside the database (e.g. the live workout's sets). */
export function offerUndo(label: string, revert: () => Promise<void> | void): void {
  offer = { id: nextId++, label, revert };
  emit();
}

/** Runs a delete and, if it changed any row, offers to put the rows back. */
export async function undoable(label: string, action: () => Promise<unknown> | unknown): Promise<void> {
  const journal = await recordChanges(action);
  if (journal.length > 0) offerUndo(label, () => revertChanges(db, journal));
}

export function dismissUndo(id: number): void {
  if (offer?.id !== id) return;
  offer = null;
  emit();
}

export async function undoNow(id: number): Promise<void> {
  if (offer?.id !== id) return;
  const { revert } = offer;
  offer = null;
  emit();
  await revert();
}
