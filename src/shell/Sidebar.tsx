import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from '../shared/icons';
import { useSlidingIndicator } from '../shared/useSlidingIndicator';

const items: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Hoy', icon: 'today' },
  { to: '/habitos', label: 'Hábitos', icon: 'habits' },
  { to: '/entreno', label: 'Entreno', icon: 'training' },
  { to: '/finanzas', label: 'Finanzas', icon: 'finance' },
  { to: '/chino', label: 'Chino', icon: 'chinese' },
  { to: '/inversiones', label: 'Inversiones', icon: 'trading' },
  { to: '/guitarra', label: 'Guitarra', icon: 'guitar' },
];

/** iPad layout (T89): every section in a side bar instead of the tab bar and Más. Hidden by CSS in the pocket layout. */
export function Sidebar() {
  const { container, indicator } = useSlidingIndicator<HTMLDivElement>('sidebar', 'rail');
  return (
    <nav className="sidebar" aria-label="Secciones">
      <div className="sidebar-brand">
        <img src={`${import.meta.env.BASE_URL}logo-home.png`} alt="" width={34} height={34} />
        <span>Home</span>
      </div>
      <div ref={container} className="sidebar-list">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => `side-item ${i.icon}${isActive ? ' active' : ''}`}>
            <Icon name={i.icon} className="side-icon" />
            {i.label}
          </NavLink>
        ))}
        <NavLink to="/ajustes" className={({ isActive }) => `side-item settings side-bottom${isActive ? ' active' : ''}`}>
          <Icon name="settings" className="side-icon" />
          Ajustes
        </NavLink>
        <span ref={indicator} className="side-indicator" aria-hidden="true" />
      </div>
    </nav>
  );
}
