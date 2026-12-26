import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../shared/icons';
import { isIpad } from '../shared/layout';
import { PageHeader } from '../shared/ui';

function Row({ to, icon, title, sub, soon }: { to?: string; icon: IconName; title: string; sub: string; soon?: boolean }) {
  const content = (
    <>
      <span className={`module-icon ${icon}`}><Icon name={icon} /></span>
      <span className="tx-text">
        <span className="tx-title">{title}</span>
        <span className="tx-sub">{sub}</span>
      </span>
      {soon ? <span className="badge">Próximamente</span> : <span className="nav-chevron" aria-hidden="true">›</span>}
    </>
  );
  return (
    <li>
      {to && !soon ? <Link to={to} className="nav-row">{content}</Link> : <div className="nav-row disabled">{content}</div>}
    </li>
  );
}

export function MorePage() {
  return (
    <div className="screen">
      <PageHeader title="Más" />
      <ul className="nav-list">
        <Row to="/chino" icon="chinese" title="Chino" sub="Tarjetas y repaso diario" />
        <Row to="/inversiones" icon="trading" title="Inversiones" sub="Diario de trading del day-trader-skill" />
        {isIpad() && <Row to="/guitarra" icon="guitar" title="Guitarra" sub="Acordes y rondas de cambios" />}
        <Row to="/ajustes" icon="settings" title="Ajustes" sub="Apariencia, copia de seguridad, Excel y avisos" />
      </ul>
    </div>
  );
}
