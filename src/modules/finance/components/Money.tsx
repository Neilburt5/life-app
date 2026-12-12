import { formatMoney, formatSigned } from '../domain/money';

type Tone = 'auto' | 'income' | 'expense' | 'plain';

/** An amount in euros. 'auto' colours by sign. */
export function Money({ cents, tone = 'plain', signed = false, className = '' }: { cents: number; tone?: Tone; signed?: boolean; className?: string }) {
  const resolved = tone === 'auto' ? (cents > 0 ? 'income' : cents < 0 ? 'expense' : 'plain') : tone;
  return <span className={`money tone-${resolved} ${className}`}>{signed ? formatSigned(cents) : formatMoney(cents)}</span>;
}
