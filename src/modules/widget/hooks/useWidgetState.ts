import { useSyncExternalStore } from 'react';
import { widgetClient, type WidgetState } from '../data/widgetClient';

/** The widget sync state (localStorage), live. */
export function useWidgetState(): WidgetState {
  const client = widgetClient();
  return useSyncExternalStore(client.subscribe, client.getState);
}
