import { CountUp } from '../../../shared/CountUp';
import { formatMoney, formatSigned } from '../domain/money';

type Tone = 'auto' | 'income' | 'expense' | 'plain';

/** An amount in euros. 'auto' colours by sign. `count` rolls it to its value (totals, T81). */
export function Money({ cents, tone = 'plain', signed = false, className = '', count = false }: { cents: number; tone?: Tone; signed?: boolean; className?: string; count?: boolean }) {
  const resolved = tone === 'auto' ? (cents > 0 ? 'income' : cents < 0 ? 'expense' : 'plain') : tone;
  const format = signed ? formatSigned : formatMoney;
  return <span className={`money tone-${resolved} ${className}`}>{count ? <CountUp value={cents} format={format} /> : format(cents)}</span>;
}
