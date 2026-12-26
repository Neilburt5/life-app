import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import { useSplit } from '../shared/layout';

/**
 * List and detail side by side on a wide iPad (T90): the list stays put on the left while the
 * opened item shows on the right. In the pocket layout it is the usual push from list to detail.
 * Used as a layout route: its child routes are the list path (no element) and the detail paths.
 */
export function SplitLayout({ listPath, list, empty }: { listPath: string; list: ReactNode; empty: string }) {
  const split = useSplit();
  const atList = useMatch(listPath) !== null;
  const { pathname } = useLocation();
  const listBox = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Mark the open item in the list (links are plain anchors inside each module's rows).
  useLayoutEffect(() => {
    const box = listBox.current;
    if (!box) return;
    for (const a of box.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      if (a.getAttribute('href') === `#${pathname}` && !atList) a.setAttribute('aria-current', 'page');
      else if (a.getAttribute('aria-current') === 'page' && !a.classList.contains('subnav-item')) a.removeAttribute('aria-current');
    }
    // With an item open the route is the detail's, so keep the list's section tab marked.
    if (!atList) box.querySelector(`.subnav-item[href="#${listPath}"]`)?.classList.add('active');
  });

  if (!split) return atList ? <>{list}</> : <Outlet />;
  return (
    <div className="split">
      <div
        ref={listBox}
        className="split-list"
        onClickCapture={(e) => {
          // Opening another item replaces the open one, so Volver and saving return to the list.
          const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#/"]');
          if (!a || atList || e.metaKey || e.ctrlKey) return;
          e.preventDefault();
          navigate(a.getAttribute('href')!.slice(1), { replace: true });
        }}
      >
        {list}
      </div>
      <div className="split-detail">
        {atList ? (
          <div className="split-empty"><p className="muted">{empty}</p></div>
        ) : (
          <Outlet key={pathname} />
        )}
      </div>
    </div>
  );
}
