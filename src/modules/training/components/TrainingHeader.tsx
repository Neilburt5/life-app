import type { ReactNode } from 'react';
import { SectionHeader } from '../../../shared/SectionHeader';
import { trainingSections } from './trainingSections';

export function TrainingHeader({ action }: { action?: ReactNode }) {
  return <SectionHeader title="Entreno" action={action} label="Secciones de Entreno" sections={trainingSections} compact />;
}
