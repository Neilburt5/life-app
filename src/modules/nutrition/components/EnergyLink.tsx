import { Link } from 'react-router-dom';

/** Entry to Gasto y objetivo, as its own row so it is easy to find (Comidas and Progreso). */
export function EnergyLink() {
  return (
    <ul className="nav-list">
      <li>
        <Link to="/entreno/nutricion" className="nav-row">
          <span className="tx-text">
            <span className="tx-title">Gasto y objetivo</span>
            <span className="tx-sub">Tu gasto estimado, tu meta de peso y tus objetivos de kcal y proteína</span>
          </span>
          <span className="nav-chevron" aria-hidden="true">›</span>
        </Link>
      </li>
    </ul>
  );
}
