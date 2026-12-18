import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { RESPONSIBLE_COLORS } from '../../../application/responsible-colors';
import { branchNodes, mindmapPeople, type MindmapNode } from '../../../domain/mindmap';
import { errorMessage } from '../../errors';
import { gsap, prefersReducedMotion } from '../../motion';
import { ChevronLeftIcon, CollapseAllIcon, DownloadIcon, ExpandAllIcon, FitIcon, MinusIcon, PlusIcon } from '../icons';
import { collapsedEdgePath, edgePath, layoutMindmap, MINDMAP_SPACING, type Box, type MindmapLayout, type Size } from './mindmap-layout';

const MIN_SCALE = 0.3;
const MAX_SCALE = 2.5;
/** Al encajar el mapa entero no se baja de aquí, para que se pueda leer: el resto se ve moviéndose. */
const MIN_FIT_SCALE = 0.5;
const ZOOM_STEP = 1.25;
const PAN_STEP = 80;
const DRAG_THRESHOLD = 4;
/** Plegar, desplegar y mover la vista van al mismo ritmo, para que el nodo pulsado se quede quieto. */
const MOVE = { duration: 0.5, ease: 'power3.out' };
const EDGE_COLOR = 'color-mix(in oklab, var(--color-acento-600) 40%, white)';
/** Lo que ocupan los botones de la izquierda: al encajar el mapa, empieza a su derecha. */
const TOOLBAR_SPACE = 60;

interface View {
  x: number;
  y: number;
  scale: number;
}

type ViewRequest = { kind: 'fit'; animate: boolean } | { kind: 'anchor'; id: string; box: Box };

interface MindmapCanvasProps {
  root: MindmapNode;
  /** Al pulsar un tema, se le pregunta a la IA por él. */
  onAsk: (label: string) => void;
  /** Descarga el mapa tal como se ve, con lo plegado plegado. */
  onDownload: (element: HTMLElement) => Promise<void>;
}

// El mapa mental como en Notebook: un árbol de izquierda a derecha en un lienzo que se arrastra y
// se acerca. Cada rama se pliega y se despliega con su botón redondo, y al pulsar un tema se le
// pregunta a la IA por él. Al plegar o desplegar, el nodo pulsado se queda donde estaba y el resto
// se mueve a su sitio.
export function MindmapCanvas({ root, onAsk, onDownload }: MindmapCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<Map<string, Size> | null>(null);
  const [collapsed, setCollapsed] = useState(() => initiallyCollapsed(root));
  const [dragging, setDragging] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const allNodes = useMemo(() => flatten(root), [root]);
  const branches = useMemo(() => branchNodes(root), [root]);
  const people = useMemo(() => mindmapPeople(root), [root]);
  const layout = useMemo(() => (sizes ? layoutMindmap(root, sizes, collapsed) : null), [root, sizes, collapsed]);

  const view = useRef<View>({ x: 0, y: 0, scale: 1 });
  const previousBoxes = useRef(new Map<string, Box>());
  const viewRequest = useRef<ViewRequest | null>({ kind: 'fit', animate: false });
  const firstLayout = useRef(true);
  const drag = useRef<{ pointerId: number; startX: number; startY: number; from: View; moved: boolean } | null>(null);

  // 1. Mide cada nodo con su texto (en una capa invisible) para saber cuánto ocupa
  useLayoutEffect(() => {
    if (sizes || !measureRef.current) return;
    const measured = new Map<string, Size>();
    measureRef.current.querySelectorAll<HTMLElement>('[data-measure]').forEach((element) => {
      measured.set(element.dataset.measure ?? '', {
        width: Math.ceil(element.offsetWidth),
        height: Math.ceil(element.offsetHeight),
      });
    });
    setSizes(measured);
  }, [sizes]);

  // Si la fuente aún se estaba cargando, se vuelve a medir con ella
  useEffect(() => {
    if (document.fonts.status === 'loaded') return;
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (cancelled) return;
      viewRequest.current = { kind: 'fit', animate: false };
      setSizes(null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const applyView = useCallback((next: View, animate: boolean) => {
    view.current = next;
    const stage = stageRef.current;
    if (!stage) return;
    const target = { x: next.x, y: next.y, scale: next.scale, transformOrigin: '0 0', overwrite: true };
    if (animate && !prefersReducedMotion()) gsap.to(stage, { ...target, ...MOVE });
    else gsap.set(stage, target);
  }, []);

  const fitView = useCallback((map: MindmapLayout): View => {
    const width = (viewportRef.current?.clientWidth ?? 800) - TOOLBAR_SPACE;
    const height = viewportRef.current?.clientHeight ?? 600;
    const scale = clamp(Math.min(width / map.width, height / map.height, 1.1), MIN_FIT_SCALE, MAX_SCALE);
    const rootBox = map.nodes[0];
    const rootCenter = rootBox ? rootBox.y + rootBox.height / 2 : map.height / 2;
    return {
      scale,
      // Si cabe, centrado; si no, desde la raíz, que es por donde se empieza a leer
      x: TOOLBAR_SPACE + (map.width * scale <= width ? (width - map.width * scale) / 2 : 0),
      y: map.height * scale <= height ? (height - map.height * scale) / 2 : height / 2 - rootCenter * scale,
    };
  }, []);

  // 2. Cada vez que cambia el mapa: coloca la vista y anima lo que se ha movido o ha aparecido
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!layout || !content) return;
    const reduced = prefersReducedMotion();
    const previous = previousBoxes.current;
    const boxes = new Map(layout.nodes.map((entry) => [entry.node.id, boxOf(entry)]));
    const nodeElements = new Map<string, HTMLElement>();
    content.querySelectorAll<HTMLElement>('[data-node]').forEach((element) => nodeElements.set(element.dataset.node ?? '', element));
    const edgeElements = new Map<string, SVGPathElement>();
    content.querySelectorAll<SVGPathElement>('[data-edge]').forEach((element) => edgeElements.set(element.dataset.edge ?? '', element));

    const request = viewRequest.current;
    viewRequest.current = null;
    if (request?.kind === 'fit') {
      applyView(fitView(layout), request.animate);
    } else if (request?.kind === 'anchor') {
      const now = boxes.get(request.id);
      if (now) {
        const { x, y, scale } = view.current;
        const shiftX = (request.box.x - now.x) * scale;
        const shiftY = (request.box.y + request.box.height / 2 - (now.y + now.height / 2)) * scale;
        applyView({ scale, x: x + shiftX, y: y + shiftY }, true);
      }
    }

    // Las líneas las pone siempre este efecto (React no toca su atributo d), así no se pisan con GSAP
    const intro = firstLayout.current;
    firstLayout.current = false;
    const context = gsap.context(() => {
      for (const edge of layout.edges) {
        const element = edgeElements.get(edge.id);
        if (!element) continue;
        const oldChild = previous.get(edge.id);
        const oldParent = previous.get(edge.parentId);
        if (reduced || intro) {
          element.setAttribute('d', edge.path);
        } else if (oldChild && oldParent) {
          const before = edgePath(oldParent, oldChild);
          if (before === edge.path) element.setAttribute('d', edge.path);
          else gsap.fromTo(element, { attr: { d: before } }, { attr: { d: edge.path }, ...MOVE });
        } else {
          // Una rama que se acaba de desplegar: la línea crece desde el botón del padre
          const origin = oldParent ?? ancestorBox(edge.parentId, previous) ?? boxes.get(edge.parentId);
          const start = origin ? collapsedEdgePath(origin) : edge.path;
          gsap.fromTo(element, { attr: { d: start }, opacity: 0 }, { attr: { d: edge.path }, opacity: 1, ...MOVE });
        }
      }
      if (reduced) return;

      if (intro) {
        // La primera vez: la raíz aparece, las líneas se dibujan y los temas llegan nivel a nivel
        const others = [...nodeElements.entries()]
          .filter(([id]) => id !== root.id)
          .sort(([a], [b]) => depthOf(a) - depthOf(b))
          .map(([, element]) => element);
        const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } });
        const rootElement = nodeElements.get(root.id);
        if (rootElement) timeline.from(rootElement, { scale: 0.7, opacity: 0, duration: 0.6, ease: 'back.out(1.8)' });
        timeline
          .fromTo(
            [...edgeElements.values()],
            { strokeDasharray: 1, strokeDashoffset: 1 },
            { strokeDashoffset: 0, duration: 0.7, stagger: 0.015 },
            0.2,
          )
          .from(others, { opacity: 0, x: -16, duration: 0.45, stagger: 0.02 }, 0.3);
        return;
      }

      for (const entry of layout.nodes) {
        const element = nodeElements.get(entry.node.id);
        if (!element) continue;
        const old = previous.get(entry.node.id);
        if (old) {
          if (old.x !== entry.x || old.y !== entry.y) {
            gsap.fromTo(element, { x: old.x - entry.x, y: old.y - entry.y }, { x: 0, y: 0, ...MOVE });
          }
          continue;
        }
        // Un nodo que acaba de aparecer sale del botón de su padre
        const origin = ancestorBox(entry.node.id, previous);
        const fromX = origin ? origin.x + origin.width - entry.x : -24;
        const fromY = origin ? origin.y + origin.height / 2 - entry.height / 2 - entry.y : 0;
        gsap.fromTo(
          element,
          { x: fromX, y: fromY, opacity: 0, scale: 0.7 },
          { x: 0, y: 0, opacity: 1, scale: 1, ...MOVE, transformOrigin: '0% 50%' },
        );
      }
    }, content);

    previousBoxes.current = boxes;
    return () => {
      // Sin revert: React ya ha puesto los valores nuevos y no hay que devolver los de antes
      context.kill();
      gsap.set([...nodeElements.values()], { clearProps: 'transform,opacity' });
      gsap.set([...edgeElements.values()], { clearProps: 'opacity,strokeDasharray,strokeDashoffset' });
      layout.edges.forEach((edge) => edgeElements.get(edge.id)?.setAttribute('d', edge.path));
    };
  }, [layout, root.id, applyView, fitView]);

  const zoomAt = useCallback(
    (pointX: number, pointY: number, factor: number, animate: boolean) => {
      const current = view.current;
      const scale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE);
      const ratio = scale / current.scale;
      applyView({ scale, x: pointX - (pointX - current.x) * ratio, y: pointY - (pointY - current.y) * ratio }, animate);
    },
    [applyView],
  );

  const zoomFromCenter = (factor: number) => {
    const viewport = viewportRef.current;
    if (viewport) zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, factor, true);
  };

  // La rueda mueve el mapa (como en un trackpad); con Ctrl (o pellizcando), acerca y aleja
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        const rect = viewport.getBoundingClientRect();
        zoomAt(event.clientX - rect.left, event.clientY - rect.top, Math.exp(-event.deltaY * 0.0025), false);
      } else {
        const current = view.current;
        applyView({ ...current, x: current.x - event.deltaX, y: current.y - event.deltaY }, false);
      }
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  }, [applyView, zoomAt]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as Element).closest('[data-toolbar]')) return;
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, from: view.current, moved: false };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const dx = event.clientX - current.startX;
    const dy = event.clientY - current.startY;
    if (!current.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      // A partir de aquí es un arrastre: el clic ya no llega al nodo en el que empezó
      current.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    applyView({ ...current.from, x: current.from.x + dx, y: current.from.y + dy }, false);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = view.current;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [PAN_STEP, 0],
      ArrowRight: [-PAN_STEP, 0],
      ArrowUp: [0, PAN_STEP],
      ArrowDown: [0, -PAN_STEP],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      applyView({ ...current, x: current.x + move[0], y: current.y + move[1] }, true);
    } else if (event.key === '+' || event.key === '=') {
      zoomFromCenter(ZOOM_STEP);
    } else if (event.key === '-') {
      zoomFromCenter(1 / ZOOM_STEP);
    } else if (event.key === '0' && layout) {
      applyView(fitView(layout), true);
    }
  }

  function toggle(id: string) {
    const entry = layout?.nodes.find((placed) => placed.node.id === id);
    if (entry) viewRequest.current = { kind: 'anchor', id, box: boxOf(entry) };
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Plegar todo deja la raíz y sus ramas
  const allCollapsed = useMemo(() => new Set(branches.filter((node) => node.depth >= 1).map((node) => node.id)), [branches]);
  const isAllExpanded = collapsed.size === 0;
  const isAllCollapsed = [...allCollapsed].every((id) => collapsed.has(id));
  function setAll(next: Set<string>) {
    viewRequest.current = { kind: 'fit', animate: true };
    setCollapsed(next);
  }

  // Con el teclado, si el tema enfocado queda fuera de la vista, la vista va hacia él
  function reveal(id: string) {
    const viewport = viewportRef.current;
    const entry = layout?.nodes.find((placed) => placed.node.id === id);
    if (!viewport || !entry) return;
    const { x, y, scale } = view.current;
    const left = x + entry.x * scale;
    const top = y + entry.y * scale;
    const margin = 32;
    const visible =
      left >= margin &&
      top >= margin &&
      left + entry.width * scale <= viewport.clientWidth - margin &&
      top + entry.height * scale <= viewport.clientHeight - margin;
    if (visible) return;
    applyView(
      {
        scale,
        x: viewport.clientWidth / 2 - (entry.x + entry.width / 2) * scale,
        y: viewport.clientHeight / 2 - (entry.y + entry.height / 2) * scale,
      },
      true,
    );
  }

  async function handleDownload() {
    if (!contentRef.current) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      await onDownload(contentRef.current);
    } catch (error) {
      setDownloadError(errorMessage(error));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div
      ref={viewportRef}
      tabIndex={0}
      role="application"
      aria-label="Mapa mental. Arrastra o usa las flechas para moverte, más y menos para acercar o alejar."
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative h-full min-h-[24rem] touch-none overflow-hidden bg-slate-50 bg-[radial-gradient(circle,var(--color-slate-200)_1.2px,transparent_1.3px)] [background-size:22px_22px] outline-none select-none focus-visible:ring-2 focus-visible:ring-acento-400 focus-visible:ring-inset ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {!sizes && (
        <div ref={measureRef} inert aria-hidden="true" className="pointer-events-none invisible absolute top-0 left-0">
          {allNodes.map((node) => (
            <div key={node.id} className="absolute top-0 left-0">
              <NodeChip node={node} measureId={node.id} />
            </div>
          ))}
        </div>
      )}

      <div ref={stageRef} className="absolute top-0 left-0 will-change-transform">
        {layout && (
          <div ref={contentRef} className="relative" style={{ width: layout.width, height: layout.height }}>
            <svg
              aria-hidden="true"
              width={layout.width}
              height={layout.height}
              className="pointer-events-none absolute inset-0 overflow-visible"
            >
              {layout.edges.map((edge) => (
                <path
                  key={edge.id}
                  data-edge={edge.id}
                  pathLength={1}
                  fill="none"
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  style={{ stroke: EDGE_COLOR }}
                />
              ))}
            </svg>

            {layout.nodes.map((entry) => (
              <div
                key={entry.node.id}
                data-node={entry.node.id}
                className="absolute"
                style={{ left: entry.x, top: entry.y, width: entry.width, height: entry.height }}
              >
                <NodeChip
                  node={entry.node}
                  onAsk={() => onAsk(entry.node.label)}
                  onFocus={() => reveal(entry.node.id)}
                />
                {entry.node.children.length > 0 && (
                  <ToggleButton node={entry.node} expanded={entry.expanded} height={entry.height} width={entry.width} onToggle={() => toggle(entry.node.id)} />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div data-toolbar className="absolute top-3 left-3 flex flex-col gap-2 sm:top-4 sm:left-4">
        <ToolGroup>
          <ToolButton label="Desplegar todo" disabled={isAllExpanded} onClick={() => setAll(new Set())}>
            <ExpandAllIcon className="size-5" />
          </ToolButton>
          <ToolButton label="Plegar todo" disabled={isAllCollapsed} onClick={() => setAll(allCollapsed)}>
            <CollapseAllIcon className="size-5" />
          </ToolButton>
        </ToolGroup>
        <ToolGroup>
          <ToolButton label="Acercar" onClick={() => zoomFromCenter(ZOOM_STEP)}>
            <PlusIcon className="size-5" />
          </ToolButton>
          <ToolButton label="Alejar" onClick={() => zoomFromCenter(1 / ZOOM_STEP)}>
            <MinusIcon className="size-5" />
          </ToolButton>
        </ToolGroup>
        <ToolGroup>
          <ToolButton label="Ver el mapa entero" onClick={() => layout && applyView(fitView(layout), true)}>
            <FitIcon className="size-5" />
          </ToolButton>
        </ToolGroup>
        <ToolGroup>
          <ToolButton
            label={downloading ? 'Preparando la imagen' : 'Descargar como imagen'}
            disabled={downloading || !layout}
            onClick={() => void handleDownload()}
          >
            <DownloadIcon className={`size-5 ${downloading ? 'animate-pulse' : ''}`} />
          </ToolButton>
        </ToolGroup>
      </div>

      {downloadError && (
        <p role="alert" className="absolute top-4 left-20 max-w-sm rounded-2xl bg-alerta-50 px-3 py-2 text-sm text-alerta-900 ring-1 ring-alerta-200">
          {downloadError}
        </p>
      )}

      {people.length > 0 && (
        <div data-toolbar className="absolute bottom-4 left-4 flex flex-wrap items-center gap-1.5 rounded-2xl bg-white/90 px-3 py-2 text-xs text-slate-600 shadow-sm ring-1 ring-slate-200 backdrop-blur">
          <span className="font-semibold text-slate-700">Responsables</span>
          {people.map((person) => (
            <span key={`${person.color}-${person.name}`} className="inline-flex items-center gap-1.5 rounded-full px-1.5">
              <span
                aria-hidden="true"
                className="size-3 rounded-full border-2"
                style={{ background: RESPONSIBLE_COLORS[person.color].fill, borderColor: RESPONSIBLE_COLORS[person.color].stroke }}
              />
              {person.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

interface NodeChipProps {
  node: MindmapNode;
  /** En la capa invisible donde se mide: lleva el id y no hace nada al pulsarlo. */
  measureId?: string;
  onAsk?: () => void;
  onFocus?: () => void;
}

// Los colores van por nivel, como en Notebook (raíz y ramas en tinta azul, hojas en lima), salvo en
// la rama de tareas, donde cada persona lleva el suyo
function NodeChip({ node, measureId, onAsk, onFocus }: NodeChipProps) {
  const className = `block w-max max-w-[17rem] rounded-xl border text-left leading-snug text-pretty ${
    node.depth === 0 ? 'px-4 py-2.5 font-display text-base font-semibold' : 'px-3 py-1.5 text-sm font-medium'
  } ${node.isMore ? 'border-dashed text-slate-500 italic' : 'text-slate-900'}`;

  if (node.isMore) {
    return (
      <span data-measure={measureId} className={className} style={nodeColors(node)}>
        {node.label}
      </span>
    );
  }
  return (
    <button
      type="button"
      data-measure={measureId}
      tabIndex={measureId ? -1 : undefined}
      onClick={onAsk}
      onFocus={onFocus}
      title={measureId ? undefined : `Preguntar a la IA sobre «${node.label}»`}
      className={`${className} cursor-pointer shadow-sm shadow-acento-950/5 transition-shadow hover:shadow-md hover:shadow-acento-950/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento-500`}
      style={nodeColors(node)}
    >
      {node.label}
    </button>
  );
}

function nodeColors(node: MindmapNode): CSSProperties {
  if (node.isMore) return { background: 'white', borderColor: 'var(--color-slate-300)' };
  if (node.color) {
    const { fill, stroke } = RESPONSIBLE_COLORS[node.color];
    return node.isPerson
      ? { background: fill, borderColor: stroke, borderWidth: 2 }
      : { background: fill, borderColor: `color-mix(in oklab, ${stroke} 45%, white)` };
  }
  const tone = node.depth === 0 ? 'var(--color-acento-600)' : node.depth === 1 ? 'var(--color-acento-400)' : 'var(--color-lima-500)';
  return {
    background: `color-mix(in oklab, ${tone} ${node.depth === 0 ? 22 : 16}%, white)`,
    borderColor: `color-mix(in oklab, ${tone} 42%, white)`,
  };
}

function ToggleButton({
  node,
  expanded,
  width,
  height,
  onToggle,
}: {
  node: MindmapNode;
  expanded: boolean;
  width: number;
  height: number;
  onToggle: () => void;
}) {
  const { toggleSize, toggleGap } = MINDMAP_SPACING;
  const count = node.children.length;
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-label={expanded ? `Plegar «${node.label}»` : `Desplegar «${node.label}», ${count} ${count === 1 ? 'tema' : 'temas'}`}
      title={expanded ? 'Plegar' : 'Desplegar'}
      onClick={onToggle}
      className="absolute flex cursor-pointer items-center justify-center rounded-full bg-white text-[11px] font-bold text-slate-600 tabular-nums shadow-sm ring-1 ring-slate-300 transition hover:bg-acento-50 hover:text-acento-700 hover:ring-acento-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-acento-500"
      style={{ left: width + toggleGap, top: (height - toggleSize) / 2, width: toggleSize, height: toggleSize }}
    >
      {expanded ? <ChevronLeftIcon className="size-3.5" /> : count}
    </button>
  );
}

function ToolGroup({ children }: { children: ReactNode }) {
  return <div className="flex flex-col rounded-full bg-white p-1 shadow-md shadow-acento-950/10 ring-1 ring-slate-200">{children}</div>;
}

function ToolButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-9 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 disabled:opacity-40 sm:size-10"
    >
      {children}
    </button>
  );
}

// Al abrirlo se ven la raíz, sus ramas y lo que cuelga de ellas; lo más profundo, plegado
function initiallyCollapsed(root: MindmapNode): Set<string> {
  return new Set(
    branchNodes(root)
      .filter((node) => node.depth >= 2)
      .map((node) => node.id),
  );
}

function flatten(root: MindmapNode): MindmapNode[] {
  const nodes: MindmapNode[] = [];
  const visit = (node: MindmapNode) => {
    nodes.push(node);
    node.children.forEach(visit);
  };
  visit(root);
  return nodes;
}

function boxOf({ x, y, width, height }: Box): Box {
  return { x, y, width, height };
}

// El primer antepasado que ya estaba en el mapa: de ahí salen los nodos al desplegar
function ancestorBox(id: string, boxes: Map<string, Box>): Box | undefined {
  let current = id;
  while (current.includes('.')) {
    current = current.slice(0, current.lastIndexOf('.'));
    const box = boxes.get(current);
    if (box) return box;
  }
  return undefined;
}

function depthOf(id: string): number {
  return id.split('.').length - 1;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
