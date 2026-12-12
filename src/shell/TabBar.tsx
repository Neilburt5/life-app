import { NavLink, useLocation } from 'react-router-dom';
import { Icon, type IconName } from '../shared/icons';

/** Pages reached from "Más" keep the Más tab highlighted. */
const MORE_ROUTES = ['/mas', '/chino', '/inversiones', '/ajustes'];

const tabs: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Hoy', icon: 'today' },
  { to: '/habitos', label: 'Hábitos', icon: 'habits' },
  { to: '/entreno', label: 'Entreno', icon: 'training' },
  { to: '/finanzas', label: 'Finanzas', icon: 'finance' },
  { to: '/mas', label: 'Más', icon: 'more' },
];

export function TabBar() {
  const { pathname } = useLocation();
  const inMore = MORE_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  return (
    <nav className="tabbar" aria-label="Secciones">
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.to === '/'}
          className={({ isActive }) => `tab ${isActive || (t.to === '/mas' && inMore) ? 'active' : ''}`}
        >
          <Icon name={t.icon} className="tab-icon" />
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
