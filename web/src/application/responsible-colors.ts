import type { ResponsibleColorKey } from '../domain/mindmap';

// Colores de los responsables en el mapa mental. api marca los nodos de cada persona con una
// clase (resp-0, resp-1, resp-2 o resp-sin), ver api/src/domain/mindmap.ts.
//
// Salen de la paleta de la app (variables de web/src/index.css): la tinta azul, el lima y el grafito,
// que se distinguen también por lo claros u oscuros que son (sirve con daltonismo). Con más de tres
// ya no se distinguen bien: por eso api agrupa al resto en "y N personas más". El relleno es el color
// muy aclarado, para que el texto se lea bien; el borde lleva el color entero.

export interface ResponsibleColor {
  fill: string;
  stroke: string;
}

export const RESPONSIBLE_COLORS: Record<ResponsibleColorKey, ResponsibleColor> = {
  'resp-0': { fill: 'var(--color-acento-100)', stroke: 'var(--color-acento-600)' },
  'resp-1': { fill: 'var(--color-lima-100)', stroke: 'var(--color-lima-700)' },
  'resp-2': { fill: 'var(--color-base)', stroke: 'var(--color-slate-900)' },
  'resp-sin': { fill: 'var(--color-slate-100)', stroke: 'var(--color-slate-400)' }, // sin responsable
};
