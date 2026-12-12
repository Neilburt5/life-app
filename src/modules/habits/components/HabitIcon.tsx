import type { CSSProperties } from 'react';

export function HabitIcon({ icon, color }: { icon: string; color: string }) {
  return (
    <span className="habit-icon" style={{ '--habit': color } as CSSProperties} aria-hidden="true">
      {icon}
    </span>
  );
}
