import type { ComponentType, SVGProps } from 'react';
import type { NotebookItemKind } from '../../../domain/notebook';
import { CardsIcon, FaqIcon, GlossaryIcon, InfographicIcon, MindmapIcon, NoteIcon, QuizIcon, ReportIcon, SlidesIcon } from '../icons';

export interface KindInfo {
  label: string;
  /** Su tono de la paleta (variable CSS). */
  color: string;
  /** Fondo del icono, si no es el tono (la infografía lleva el degradado de la marca). */
  badge?: string;
  /** Color del icono encima de ese tono, para que se distinga. */
  ink: string;
  /** Color de su nombre y de su icono sobre blanco, si el tono es demasiado claro para leerse. */
  text?: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Lo que se ve mientras la IA lo escribe. */
  creating: string;
}

/** El mapa mental no es un material del cuaderno (se guarda con la reunión), pero se crea igual, desde Studio. */
export const MINDMAP_INFO: KindInfo = {
  label: 'Mapa mental',
  color: 'var(--color-lima-400)',
  ink: 'var(--color-slate-950)',
  text: 'var(--color-lima-800)',
  Icon: MindmapIcon,
  creating: 'Dibujando el mapa mental',
};

/** El icono de un material sobre su color, como en la lista del cuaderno. */
export function InfoBadge({ info }: { info: KindInfo }) {
  return (
    <span
      aria-hidden="true"
      style={{ background: info.badge ?? info.color, color: info.ink }}
      className="flex size-8 shrink-0 items-center justify-center rounded-xl"
    >
      <info.Icon className="size-[18px]" />
    </span>
  );
}

export const KIND_INFO: Record<NotebookItemKind, KindInfo> = {
  presentacion: {
    label: 'Presentación',
    color: 'var(--color-acento-600)',
    ink: 'white',
    Icon: SlidesIcon,
    creating: 'Preparando las diapositivas',
  },
  infografia: {
    label: 'Infografía',
    color: 'var(--color-acento-400)',
    badge: 'var(--spectrum)',
    ink: 'white',
    text: 'var(--color-acento-500)',
    Icon: InfographicIcon,
    creating: 'Diseñando la infografía',
  },
  informe: {
    label: 'Informe',
    color: 'var(--color-acento-800)',
    ink: 'white',
    Icon: ReportIcon,
    creating: 'Escribiendo el informe',
  },
  fichas: {
    label: 'Tarjetas',
    color: 'var(--color-lima-300)',
    ink: 'var(--color-slate-950)',
    text: 'var(--color-lima-800)',
    Icon: CardsIcon,
    creating: 'Haciendo las tarjetas',
  },
  cuestionario: {
    label: 'Cuestionario',
    color: 'var(--color-acento-950)',
    ink: 'var(--color-lima-300)',
    Icon: QuizIcon,
    creating: 'Pensando las preguntas',
  },
  faq: {
    label: 'Preguntas frecuentes',
    color: 'var(--color-lima-500)',
    ink: 'var(--color-slate-950)',
    text: 'var(--color-lima-800)',
    Icon: FaqIcon,
    creating: 'Reuniendo las preguntas',
  },
  glosario: {
    label: 'Glosario',
    color: 'var(--color-acento-300)',
    ink: 'var(--color-slate-950)',
    text: 'var(--color-acento-700)',
    Icon: GlossaryIcon,
    creating: 'Buscando los términos',
  },
  nota: {
    label: 'Nota',
    color: 'var(--color-slate-600)',
    ink: 'white',
    Icon: NoteIcon,
    creating: 'Guardando la nota',
  },
};

/** "hace 5 min", "hace 3 h", "ayer"... */
const relativeFormatter = new Intl.RelativeTimeFormat('es-ES', { numeric: 'auto' });

export function timeAgo(date: Date, now = new Date()): string {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relativeFormatter.format(Math.round(seconds / size), unit);
  }
  return 'ahora mismo';
}
