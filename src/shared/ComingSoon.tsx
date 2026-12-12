import type { IconName } from './icons';
import { Icon } from './icons';
import { PageHeader } from './ui';

/** Placeholder for a module that arrives in a later phase. */
export function ComingSoon({ title, icon, text, back = false }: { title: string; icon: IconName; text: string; back?: boolean }) {
  return (
    <div className="screen">
      <PageHeader title={title} back={back} />
      <div className="empty">
        <span className={`module-icon ${icon}`} style={{ alignSelf: 'center' }}>
          <Icon name={icon} />
        </span>
        <p>{text}</p>
      </div>
    </div>
  );
}
