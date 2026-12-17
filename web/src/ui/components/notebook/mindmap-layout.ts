import type { MindmapNode } from '../../../domain/mindmap';

// Dónde va cada nodo del mapa mental, a la manera de Notebook: la raíz a la izquierda y cada
// nivel en una columna a su derecha, con los nodos de una columna alineados a la izquierda.
// Cada padre queda a media altura de sus hijos, y las ramas plegadas no ocupan sitio.

export const MINDMAP_SPACING = {
  /** Del borde derecho de una columna (con su botón de plegar) al borde izquierdo de la siguiente. */
  columnGap: 64,
  /** Entre dos ramas hermanas. */
  rowGap: 12,
  /** Alrededor de todo el mapa (también en la imagen descargada). */
  padding: 40,
  /** El botón redondo para plegar y desplegar, pegado a la derecha del nodo. */
  toggleSize: 24,
  toggleGap: 6,
};

export interface Size {
  width: number;
  height: number;
}

export interface Box extends Size {
  x: number;
  y: number;
}

export interface PlacedNode extends Box {
  node: MindmapNode;
  /** Tiene hijos y no están plegados. */
  expanded: boolean;
}

export interface PlacedEdge {
  /** El id del hijo: cada nodo tiene como mucho una línea que llega a él. */
  id: string;
  parentId: string;
  path: string;
}

export interface MindmapLayout extends Size {
  /** En el orden del árbol (primero el padre y luego sus hijos), que es el del tabulador. */
  nodes: PlacedNode[];
  edges: PlacedEdge[];
}

export function layoutMindmap(root: MindmapNode, sizes: Map<string, Size>, collapsed: Set<string>): MindmapLayout {
  const { columnGap, rowGap, padding, toggleSize, toggleGap } = MINDMAP_SPACING;
  const sizeOf = (node: MindmapNode): Size => sizes.get(node.id) ?? { width: 120, height: 36 };
  const visibleChildren = (node: MindmapNode) => (collapsed.has(node.id) ? [] : node.children);

  // El ancho de cada columna es el del nodo más ancho de ese nivel
  const columnWidths: number[] = [];
  const measureColumns = (node: MindmapNode) => {
    columnWidths[node.depth] = Math.max(columnWidths[node.depth] ?? 0, sizeOf(node).width);
    visibleChildren(node).forEach(measureColumns);
  };
  measureColumns(root);
  const columnX: number[] = [];
  let nextColumn = padding;
  for (let depth = 0; depth < columnWidths.length; depth++) {
    columnX[depth] = nextColumn;
    nextColumn += (columnWidths[depth] ?? 0) + toggleGap + toggleSize + columnGap;
  }

  // La altura de cada rama: la de su nodo o la de todos sus hijos, la que sea mayor
  const heights = new Map<string, number>();
  const branchHeight = (node: MindmapNode): number => {
    const children = visibleChildren(node);
    const own = sizeOf(node).height;
    const childrenHeight =
      children.reduce((total, child) => total + branchHeight(child), 0) + rowGap * Math.max(children.length - 1, 0);
    const height = Math.max(own, childrenHeight);
    heights.set(node.id, height);
    return height;
  };
  const totalHeight = branchHeight(root);

  const placed = new Map<string, PlacedNode>();
  const order: PlacedNode[] = [];
  // Devuelve el centro vertical del nodo
  const place = (node: MindmapNode, top: number): number => {
    const size = sizeOf(node);
    const children = visibleChildren(node);
    const entry: PlacedNode = { node, x: columnX[node.depth] ?? 0, y: 0, ...size, expanded: children.length > 0 };
    order.push(entry);
    placed.set(node.id, entry);

    let center = top + (heights.get(node.id) ?? size.height) / 2;
    if (children.length > 0) {
      const childrenHeight =
        children.reduce((total, child) => total + (heights.get(child.id) ?? 0), 0) + rowGap * (children.length - 1);
      let childTop = top + ((heights.get(node.id) ?? 0) - childrenHeight) / 2;
      const centers = children.map((child) => {
        const childCenter = place(child, childTop);
        childTop += (heights.get(child.id) ?? 0) + rowGap;
        return childCenter;
      });
      center = ((centers[0] ?? center) + (centers.at(-1) ?? center)) / 2;
    }
    entry.y = center - size.height / 2;
    return center;
  };
  place(root, padding);

  const edges: PlacedEdge[] = [];
  for (const entry of order) {
    for (const child of visibleChildren(entry.node)) {
      const target = placed.get(child.id);
      if (target) edges.push({ id: child.id, parentId: entry.node.id, path: edgePath(entry, target) });
    }
  }

  const right = Math.max(...order.map((entry) => entry.x + entry.width + (entry.node.children.length > 0 ? toggleGap + toggleSize : 0)));
  return { nodes: order, edges, width: right + padding, height: totalHeight + padding * 2 };
}

/** La curva de un padre a su hijo: sale del botón de plegar del padre y llega al borde izquierdo del hijo. */
export function edgePath(parent: Box, child: Box): string {
  const { toggleSize, toggleGap } = MINDMAP_SPACING;
  const fromX = parent.x + parent.width + toggleGap + toggleSize;
  const fromY = parent.y + parent.height / 2;
  const toX = child.x;
  const toY = child.y + child.height / 2;
  const middle = fromX + (toX - fromX) / 2;
  return curve(fromX, fromY, middle, toX, toY);
}

/** Una curva de largo cero en el botón del padre: de ahí sale la línea al desplegar. */
export function collapsedEdgePath(parent: Box): string {
  const { toggleSize, toggleGap } = MINDMAP_SPACING;
  const x = parent.x + parent.width + toggleGap + toggleSize;
  const y = parent.y + parent.height / 2;
  return curve(x, y, x, x, y);
}

// Siempre con los mismos 8 números, para que GSAP pueda pasar de una curva a otra
function curve(fromX: number, fromY: number, middle: number, toX: number, toY: number): string {
  const n = (value: number) => value.toFixed(1);
  return `M ${n(fromX)} ${n(fromY)} C ${n(middle)} ${n(fromY)} ${n(middle)} ${n(toY)} ${n(toX)} ${n(toY)}`;
}
