// El mapa mental de una reunión. api lo guarda como código Mermaid de tipo mindmap (ver
// api/src/domain/mindmap.ts) y la web lo lee aquí como un árbol para dibujarlo a su manera.
//
//   mindmap
//     root((Tema principal))
//       Decisiones
//         Migrar en junio
//       Tareas
//         María
//           :::resp-0 persona
//           Revisar la consulta · 30 oct
//             :::resp-0

/** Los colores de responsable que pone api: las tres primeras personas y quien no tiene responsable. */
export type ResponsibleColorKey = 'resp-0' | 'resp-1' | 'resp-2' | 'resp-sin';
const COLOR_KEYS: readonly ResponsibleColorKey[] = ['resp-0', 'resp-1', 'resp-2', 'resp-sin'];

export interface MindmapNode {
  /** Su camino desde la raíz ("0", "0.2", "0.2.1"): sirve para recordar qué está plegado. */
  id: string;
  label: string;
  depth: number;
  children: MindmapNode[];
  /** El color de la persona responsable, en la rama de tareas. */
  color: ResponsibleColorKey | null;
  /** El nodo con el nombre de una persona (sus tareas cuelgan de él). */
  isPerson: boolean;
  /** Los nodos «y 3 más» que pone api cuando recorta una rama. */
  isMore: boolean;
}

/** Lee el código por su sangría. null si no es un mindmap con una sola raíz. */
export function parseMindmap(code: string): MindmapNode | null {
  const lines = code
    .split('\n')
    .map((line) => line.replace(/\t/g, '  ').trimEnd())
    .filter((line) => line.trim() && !line.trim().startsWith('%%'));
  if (lines[0]?.trim() !== 'mindmap') return null;

  let root: MindmapNode | null = null;
  const stack: { indent: number; node: MindmapNode }[] = [];
  for (const line of lines.slice(1)) {
    const text = line.trim();
    const indent = line.length - text.length;
    // ::icon(...) y :::clases van en su propia línea y se refieren al nodo anterior
    if (text.startsWith('::')) {
      const last = stack.at(-1)?.node;
      if (last && text.startsWith(':::')) applyClasses(last, text.slice(3));
      continue;
    }
    while (stack.length > 0 && (stack.at(-1)?.indent ?? 0) >= indent) stack.pop();
    const parent = stack.at(-1)?.node;
    if (!parent && root) return null; // Dos raíces: Mermaid tampoco lo acepta

    const [label = '', inlineClasses] = text.split(':::');
    const node: MindmapNode = {
      id: parent ? `${parent.id}.${parent.children.length}` : '0',
      label: nodeLabel(label),
      depth: parent ? parent.depth + 1 : 0,
      children: [],
      color: null,
      isPerson: false,
      isMore: false,
    };
    node.isMore = /^y \d+ (más|personas? más)$/.test(node.label);
    if (inlineClasses) applyClasses(node, inlineClasses);
    if (parent) parent.children.push(node);
    else root = node;
    stack.push({ indent, node });
  }
  return root;
}

/** Todos los nodos que tienen hijos, de la raíz hacia abajo. */
export function branchNodes(root: MindmapNode): MindmapNode[] {
  const result: MindmapNode[] = [];
  const visit = (node: MindmapNode) => {
    if (node.children.length === 0) return;
    result.push(node);
    node.children.forEach(visit);
  };
  visit(root);
  return result;
}

/** Las personas de la rama de tareas con su color, en el orden en que aparecen (para la leyenda). */
export function mindmapPeople(root: MindmapNode): { name: string; color: ResponsibleColorKey }[] {
  const people: { name: string; color: ResponsibleColorKey }[] = [];
  const visit = (node: MindmapNode) => {
    if (node.isPerson && node.color) people.push({ name: node.label, color: node.color });
    node.children.forEach(visit);
  };
  visit(root);
  return people;
}

function applyClasses(node: MindmapNode, classes: string) {
  const names = classes.trim().split(/\s+/);
  node.color = COLOR_KEYS.find((key) => names.includes(key)) ?? node.color;
  node.isPerson ||= names.includes('persona');
}

// El texto sin la forma del nodo: root((Tema)), id[Texto], (Texto), {{Texto}}, ))Texto((...
function nodeLabel(text: string): string {
  // Las formas de Mermaid, pegadas al id: ((círculo)), ))explosión((, {{hexágono}}, )nube(, (redondeado) y [cuadrado]
  const shaped = text.trim().match(/^[\w-]*(?:\(\((.*)\)\)|\)\)(.*)\(\(|\{\{(.*)\}\}|\)(.*)\(|\((.*)\)|\[(.*)\])$/);
  const label = shaped?.slice(1).find((group) => group !== undefined) ?? text;
  return label
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
