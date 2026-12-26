import { useThemePref, type ThemePref } from '../shared/theme';
import { Segmented } from '../shared/ui';
import { deviceWord, isIpad } from '../shared/layout';

const CHOICES: { value: ThemePref; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

export function AppearanceSettings() {
  const [pref, setPref] = useThemePref();
  return (
    <section className="panel stack">
      <h2>Apariencia</h2>
      <Segmented label="Apariencia" value={pref} choices={CHOICES} onChange={setPref} />
      <p className="muted small">{pref === 'auto' ? `Claro u oscuro según el ajuste del ${isIpad() ? 'iPad' : 'iPhone'}.` : `Se guarda solo en este ${deviceWord()}.`}</p>
    </section>
  );
}
