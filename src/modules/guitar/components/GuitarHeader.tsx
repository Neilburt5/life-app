import type { ReactNode } from 'react';
import { SectionHeader } from '../../../shared/SectionHeader';
import { guitarSections } from './guitarSections';

export function GuitarHeader({ action }: { action?: ReactNode }) {
  return <SectionHeader title="Guitarra" back="pocket" action={action} label="Secciones de Guitarra" sections={guitarSections} />;
}
