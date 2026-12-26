import { useLocation } from 'react-router-dom';
import { SectionBackdrop } from '../shared/SectionBackdrop';
import { motifForPath } from '../shared/motifs';

/** One backdrop for the whole app, picked by the section of the current route (T86). */
export function RouteBackdrop() {
  const { pathname } = useLocation();
  return <SectionBackdrop motif={motifForPath(pathname)} />;
}
