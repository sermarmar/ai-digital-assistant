import type { Task } from './summary.js';

// Reglas del esquema (mapa mental de Mermaid) para que se pueda leer de un vistazo.
//
// Claude dibuja la raíz, los temas y las decisiones; la rama de tareas la construye el código
// a partir de los datos, para que las fechas y los responsables salgan exactos. Los nodos de cada
// responsable llevan una clase de color (resp-0, resp-1, resp-2 o resp-sin) que la web convierte
// en colores, y el nodo con su nombre, además, la clase "persona", que la web usa para la leyenda.

/** Ramas que salen de la raíz. */
export const MAX_FIRST_LEVEL = 5;
/** Hijos de cualquier otro nodo. */
export const MAX_CHILDREN = 4;
/** Niveles por debajo de la raíz. */
export const MAX_DEPTH = 3;
/** Personas con color propio: más colores ya no se distinguen bien entre sí en un mapa. */
export const MAX_COLORED_PEOPLE = 3;

const TASKS_BRANCH = 'Tareas';
const UNASSIGNED = 'Sin responsable';
const MAX_TASK_TEXT = 40;

export interface MindmapNode {
  /** La línea tal cual, sin sangría: texto y forma (root((...))). */
  text: string;
  children: MindmapNode[];
  /** Líneas que acompañan al nodo: ::icon(...) y :::clases. */
  decorations: string[];
}

/** Lee el código de un mindmap por su sangría. null si no es un mindmap con una sola raíz. */
export function parseMindmap(code: string): MindmapNode | null {
  const lines = code
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.trim() && !line.trim().startsWith('%%'));
  if (lines[0]?.trim() !== 'mindmap') return null;

  let root: MindmapNode | null = null;
  const stack: { indent: number; node: MindmapNode }[] = [];
  for (const line of lines.slice(1)) {
    const indent = line.length - line.trimStart().length;
    const text = line.trim();
    if (text.startsWith('::')) {
      stack.at(-1)?.node.decorations.push(text);
      continue;
    }
    const node: MindmapNode = { text, children: [], decorations: [] };
    while (stack.length > 0 && (stack.at(-1)?.indent ?? 0) >= indent) stack.pop();
    const parent = stack.at(-1);
    if (parent) {
      parent.node.children.push(node);
    } else {
      if (root) return null; // Dos raíces: Mermaid tampoco lo acepta
      root = node;
    }
    stack.push({ indent, node });
  }
  return root;
}

/** Escribe el mindmap con 2 espacios de sangría por nivel. */
export function serializeMindmap(root: MindmapNode): string {
  const lines = ['mindmap'];
  const write = (node: MindmapNode, depth: number) => {
    const indent = '  '.repeat(depth + 1);
    lines.push(`${indent}${node.text}`);
    for (const decoration of node.decorations) lines.push(`${indent}  ${decoration}`);
    for (const child of node.children) write(child, depth + 1);
  };
  write(root, 0);
  return lines.join('\n');
}

/**
 * Recorta el mapa a MAX_FIRST_LEVEL ramas, MAX_CHILDREN hijos por nodo y MAX_DEPTH niveles.
 * Lo que sobra de cada nodo se resume en un último hijo "y N más".
 */
export function limitMindmap(root: MindmapNode, maxFirstLevel = MAX_FIRST_LEVEL): MindmapNode {
  const prune = (node: MindmapNode, depth: number): MindmapNode => {
    if (depth >= MAX_DEPTH) return { ...node, children: [] };
    const limit = depth === 0 ? maxFirstLevel : MAX_CHILDREN;
    return { ...node, children: keepFirst(node.children.map((child) => prune(child, depth + 1)), limit) };
  };
  return prune(root, 0);
}

/**
 * Añade (o sustituye, si Claude la puso) la rama de tareas y aplica los límites. Las ramas de
 * Claude se recortan a una menos de las permitidas para dejar sitio a la de tareas.
 */
export function withTasksBranch(root: MindmapNode, tasks: Task[]): MindmapNode {
  const branch = tasksBranch(tasks);
  const claudeBranches = root.children.filter((child) => nodeName(child.text) !== normalize(TASKS_BRANCH));
  const limited = limitMindmap({ ...root, children: claudeBranches }, branch ? MAX_FIRST_LEVEL - 1 : MAX_FIRST_LEVEL);
  return branch ? { ...limited, children: [...limited.children, branch] } : limited;
}

/**
 * Tareas > persona > tarea. Primero las personas con más tareas (como mucho MAX_COLORED_PEOPLE,
 * cada una con su color) y al final "Sin responsable", que siempre se ve si hay alguna.
 * Dentro de cada persona, primero las de prioridad alta.
 */
export function tasksBranch(tasks: Task[]): MindmapNode | null {
  if (tasks.length === 0) return null;

  const byPerson = new Map<string, { name: string; tasks: Task[] }>();
  const unassigned: Task[] = [];
  for (const task of tasks) {
    if (!task.responsable?.trim()) {
      unassigned.push(task);
      continue;
    }
    const key = normalize(task.responsable);
    const group = byPerson.get(key) ?? { name: task.responsable.trim(), tasks: [] };
    group.tasks.push(task);
    byPerson.set(key, group);
  }
  // Con las mismas tareas, primero quien tiene alguna más urgente
  const people = [...byPerson.values()].sort(
    (a, b) =>
      b.tasks.length - a.tasks.length ||
      highestPriority(a.tasks) - highestPriority(b.tasks) ||
      a.name.localeCompare(b.name, 'es'),
  );

  // Sitio para personas: lo que deja libre "Sin responsable", y nunca más de las que tienen color
  const slots = MAX_CHILDREN - (unassigned.length > 0 ? 1 : 0);
  const fits = people.length <= Math.min(slots, MAX_COLORED_PEOPLE);
  const shown = fits ? people : people.slice(0, Math.min(slots - 1, MAX_COLORED_PEOPLE));

  const children = shown.map((person, index) => personNode(person.name, person.tasks, `resp-${index}`));
  if (!fits) children.push(leaf(moreText(people.length - shown.length, 'persona', 'personas')));
  if (unassigned.length > 0) children.push(personNode(UNASSIGNED, unassigned, 'resp-sin'));

  return { text: TASKS_BRANCH, children, decorations: [] };
}

// En un mindmap, Mermaid solo acepta las clases en una línea aparte, debajo del nodo:
//   María
//     :::resp-0 persona
function personNode(name: string, tasks: Task[], colorClass: string): MindmapNode {
  const taskNodes = byPriority(tasks).map((task) => ({
    text: taskText(task),
    children: [],
    decorations: [`:::${colorClass}`],
  }));
  return {
    text: clean(name),
    children: keepFirst(taskNodes, MAX_CHILDREN),
    decorations: [`:::${colorClass} persona`],
  };
}

// "Revisar la consulta del plan de pago · 30 oct"
function taskText(task: Task): string {
  const description = shorten(clean(task.descripcion), MAX_TASK_TEXT);
  return task.fechaLimite ? `${description} · ${formatShortDay(task.fechaLimite)}` : description;
}

function keepFirst(children: MindmapNode[], limit: number): MindmapNode[] {
  if (children.length <= limit) return children;
  const shown = children.slice(0, limit - 1);
  return [...shown, leaf(moreText(children.length - shown.length))];
}

function moreText(count: number, singular = '', plural = ''): string {
  const noun = count === 1 ? singular : plural;
  return noun ? `y ${count} ${noun} más` : `y ${count} más`;
}

function leaf(text: string): MindmapNode {
  return { text, children: [], decorations: [] };
}

const PRIORITY_ORDER: Record<Task['prioridad'], number> = { alta: 0, media: 1, baja: 2 };

function byPriority(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => PRIORITY_ORDER[a.prioridad] - PRIORITY_ORDER[b.prioridad]);
}

// 0 si alguna es de prioridad alta, 1 si la más urgente es media, 2 si todas son bajas
function highestPriority(tasks: Task[]): number {
  return Math.min(...tasks.map((task) => PRIORITY_ORDER[task.prioridad]));
}

// Quita lo que Mermaid interpretaría como forma, clase o icono: () [] {} comillas y los dos puntos
// (en las horas, "12:30" pasa a "12.30")
function clean(text: string): string {
  return text
    .replace(/(\d):(\d)/g, '$1.$2')
    .replace(/[()[\]{}"`]/g, '')
    .replace(/:+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Corta por palabras: "Resolver con el TL las dudas sobre el…"
function shorten(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

const shortDayFormatter = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

// "2026-10-30" → "30 oct", leído como fecha local para que no cambie de día
function formatShortDay(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return shortDayFormatter.format(new Date(year ?? 0, (month ?? 1) - 1, day ?? 1));
}

// El texto de un nodo sin forma ni clases: "Tareas[Tareas]:::x" → "tareas"
function nodeName(text: string): string {
  const withoutClasses = text.split(':::')[0] ?? '';
  const label = withoutClasses.match(/[([{]+(.*?)[)\]}]+$/)?.[1] ?? withoutClasses;
  return normalize(clean(label));
}

// Para comparar nombres y ramas sin que importen mayúsculas, tildes ni espacios
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();
}
