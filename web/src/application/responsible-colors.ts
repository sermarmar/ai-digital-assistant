import type { ResponsibleColorKey } from '../domain/mindmap';

// Colores de los responsables en el mapa mental. api marca los nodos de cada persona con una
// clase (resp-0, resp-1, resp-2 o resp-sin), ver api/src/domain/mindmap.ts.
//
// Son los tres primeros colores de una paleta categórica validada para daltonismo. En un mapa
// los nodos no están uno junto a otro, y con más de tres ya no se distinguen bien: por eso api
// agrupa al resto en "y N personas más". El relleno es el mismo color muy aclarado, para que el
// texto se lea bien; el borde lleva el color entero.

export interface ResponsibleColor {
  fill: string;
  stroke: string;
}

export const RESPONSIBLE_COLORS: Record<ResponsibleColorKey, ResponsibleColor> = {
  'resp-0': { fill: '#d9e7f8', stroke: '#2a78d6' }, // azul
  'resp-1': { fill: '#fbe4db', stroke: '#eb6834' }, // naranja
  'resp-2': { fill: '#d6f1e7', stroke: '#1baf7a' }, // verde agua
  'resp-sin': { fill: '#ececea', stroke: '#8a8984' }, // gris: sin responsable
};
