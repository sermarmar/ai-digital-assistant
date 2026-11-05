// Colores de los responsables en el esquema. api marca los nodos de cada persona con una clase
// (resp-0, resp-1, resp-2 o resp-sin) y el nodo con su nombre además con "persona"
// (ver api/src/domain/mindmap.ts). Aquí se convierten en colores y en la leyenda.
// En un mindmap las clases van en la línea siguiente al nodo:
//   María
//     :::resp-0 persona
//
// Son los tres primeros colores de una paleta categórica validada para daltonismo. En un mapa
// los nodos no están uno junto a otro, y con más de tres ya no se distinguen bien: por eso api
// agrupa al resto en "y N personas más". El relleno es el mismo color muy aclarado, para que el
// texto se lea bien; el borde lleva el color entero.

export interface ResponsibleColor {
  className: string;
  fill: string;
  stroke: string;
}

export const RESPONSIBLE_COLORS: ResponsibleColor[] = [
  { className: 'resp-0', fill: '#d9e7f8', stroke: '#2a78d6' }, // azul
  { className: 'resp-1', fill: '#fbe4db', stroke: '#eb6834' }, // naranja
  { className: 'resp-2', fill: '#d6f1e7', stroke: '#1baf7a' }, // verde agua
  { className: 'resp-sin', fill: '#ececea', stroke: '#8a8984' }, // gris: sin responsable
];

/** Reglas CSS para Mermaid (themeCSS). Van con !important para ganar al color de cada rama. */
export function responsibleColorsCss(): string {
  return RESPONSIBLE_COLORS.map(
    ({ className, fill, stroke }) =>
      `.${className} rect, .${className} path, .${className} circle, .${className} polygon { fill: ${fill} !important; stroke: ${stroke} !important; stroke-width: 2px !important; }` +
      ` .${className} line { stroke: ${stroke} !important; }` +
      ` .${className} text, .${className} tspan { fill: #1e293b !important; }`,
  ).join('\n');
}

export interface LegendEntry {
  name: string;
  color: ResponsibleColor;
}

/** Las personas que salen en el esquema con su color, en el orden en que aparecen. */
export function diagramLegend(mermaidCode: string): LegendEntry[] {
  const entries: LegendEntry[] = [];
  let previousNode: string | null = null;
  for (const line of mermaidCode.split('\n').map((text) => text.trim())) {
    const classes = line.match(/^:::(.+)$/)?.[1]?.split(/\s+/);
    if (!classes) {
      if (line && !line.startsWith('::')) previousNode = line;
      continue;
    }
    const color = RESPONSIBLE_COLORS.find(({ className }) => classes.includes(className));
    if (classes.includes('persona') && color && previousNode) entries.push({ name: previousNode, color });
  }
  return entries;
}
