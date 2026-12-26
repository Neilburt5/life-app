import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { expandNavigate, locationRendered, navDirection, slideNavigate } from '../shared/motion';

/**
 * iOS-like push and pop (T81): a link to a deeper screen slides in from the right, a link up slides
 * from the left. Tab bar and section tabs are lateral moves and stay instant. Links keep working
 * normally where the browser has no View Transitions. Links marked data-expand grow into the
 * screen they open instead (T85).
 */
export function NavTransitions() {
  const location = useLocation();
  const navigate = useNavigate();
  const path = useRef(location.pathname);

  useLayoutEffect(() => {
    path.current = location.pathname;
    locationRendered();
  }, [location.key, location.pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.('a');
      if (!link || link.target || link.hasAttribute('download') || link.closest('.tabbar, .sidebar, .subnav, .split-list')) return;
      const href = link.getAttribute('href');
      if (!href?.startsWith('#/')) return;
      const to = href.slice(1);
      if (link.dataset.expand !== undefined) {
        e.preventDefault();
        expandNavigate(link, () => navigate(to));
        return;
      }
      const direction = navDirection(path.current, to);
      if (!direction) return;
      e.preventDefault();
      slideNavigate(direction, () => navigate(to));
    };
    // Capture phase: runs before React Router's own click handler, which then sees defaultPrevented.
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, [navigate]);

  return null;
}
