import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../data/db';

/** Study preferences, device-local in `meta` (not backed up). */
export interface StudySettings {
  /** Hide the pinyin on the front of hanzi → significado cards. */
  hidePinyin: boolean;
  /** Read the hanzi aloud when they appear. */
  autoplay: boolean;
}

const KEY = 'chinese.study';
const DEFAULTS: StudySettings = { hidePinyin: false, autoplay: false };

export async function getStudySettings(): Promise<StudySettings> {
  const value = (await db.meta.get(KEY))?.value;
  return { ...DEFAULTS, ...(typeof value === 'object' && value !== null ? (value as Partial<StudySettings>) : {}) };
}

export async function setStudySetting<K extends keyof StudySettings>(key: K, value: StudySettings[K]): Promise<void> {
  await db.meta.put({ key: KEY, value: { ...(await getStudySettings()), [key]: value } });
}

export function useStudySettings(): StudySettings | undefined {
  return useLiveQuery(getStudySettings, []);
}
