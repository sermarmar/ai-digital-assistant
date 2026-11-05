import { useSyncExternalStore } from 'react';

// Navegación con el hash de la URL (#/, #/pendientes y #/reuniones/<id>), sin librería de rutas
export type Route = { page: 'new' } | { page: 'pending' } | { page: 'meeting'; meetingId: string };

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  if (hash === '#/pendientes') return { page: 'pending' };
  const match = hash.match(/^#\/reuniones\/([\w-]+)$/);
  return match?.[1] ? { page: 'meeting', meetingId: match[1] } : { page: 'new' };
}

export function goTo(route: Route): void {
  if (route.page === 'meeting') window.location.hash = `#/reuniones/${route.meetingId}`;
  else if (route.page === 'pending') window.location.hash = '#/pendientes';
  else window.location.hash = '#/';
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}
