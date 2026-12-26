import type { ReactNode } from 'react';
import { SectionHeader } from '../../../shared/SectionHeader';
import { chineseSections } from './chineseSections';
import { usePrefetchStrokes } from '../hooks/usePrefetchStrokes';

export function ChineseHeader({ action }: { action?: ReactNode }) {
  usePrefetchStrokes();
  return <SectionHeader title="Chino" back="pocket" action={action} label="Secciones de Chino" sections={chineseSections} />;
}
