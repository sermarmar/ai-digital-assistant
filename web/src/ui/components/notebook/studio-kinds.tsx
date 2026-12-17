import type { ComponentType, SVGProps } from 'react';
import type { NotebookItemKind } from '../../../domain/notebook';
import { CardsIcon, FaqIcon, GlossaryIcon, InfographicIcon, MindmapIcon, NoteIcon, QuizIcon, ReportIcon, SlidesIcon } from '../icons';

export interface KindInfo {
  label: string;
  /** Qué es, en una frase, para el botón de Studio. */
  hint: string;
  /** Su tono del espectro (variable CSS). */
  color: string;
  /** Fondo del icono, si no es el tono (la infografía lleva el espectro entero). */
  badge?: string;
  /** Color del icono encima de ese tono, para que se distinga. */
  ink: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Lo que se ve mientras la IA lo escribe. */
  creating: string;
}

/** El mapa mental no es un material del cuaderno (se guarda con la reunión), pero se crea igual, desde Studio. */
export const MINDMAP_INFO: KindInfo = {
  label: 'Mapa mental',
  hint: 'Los temas de la reunión en un árbol que se despliega',
  color: 'var(--color-menta)',
  ink: 'white',
  Icon: MindmapIcon,
  creating: 'Dibujando el mapa mental',
};

/** El icono de un material sobre su color, como en los botones de Studio. */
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
    hint: 'La reunión en diapositivas que pasan solas',
    color: 'var(--color-violeta)',
    ink: 'white',
    Icon: SlidesIcon,
    creating: 'Preparando las diapositivas',
  },
  infografia: {
    label: 'Infografía',
    hint: 'La reunión en una página, de un vistazo',
    color: 'var(--color-indigo-400)',
    badge: 'var(--spectrum)',
    ink: 'white',
    Icon: InfographicIcon,
    creating: 'Diseñando la infografía',
  },
  informe: {
    label: 'Informe',
    hint: 'Un documento para quien no estuvo',
    color: 'var(--color-cielo)',
    ink: 'white',
    Icon: ReportIcon,
    creating: 'Escribiendo el informe',
  },
  fichas: {
    label: 'Tarjetas',
    hint: 'Pregunta delante, respuesta detrás',
    color: 'var(--color-sol)',
    ink: 'var(--color-slate-900)',
    Icon: CardsIcon,
    creating: 'Haciendo las tarjetas',
  },
  cuestionario: {
    label: 'Cuestionario',
    hint: 'Comprueba si te ha quedado claro',
    color: 'var(--color-magenta)',
    ink: 'white',
    Icon: QuizIcon,
    creating: 'Pensando las preguntas',
  },
  faq: {
    label: 'Preguntas frecuentes',
    hint: 'Lo que preguntarías si no la oíste bien',
    color: 'var(--color-menta)',
    ink: 'white',
    Icon: FaqIcon,
    creating: 'Reuniendo las preguntas',
  },
  glosario: {
    label: 'Glosario',
    hint: 'Siglas, nombres y términos que salen',
    color: 'var(--color-coral)',
    ink: 'white',
    Icon: GlossaryIcon,
    creating: 'Buscando los términos',
  },
  nota: {
    label: 'Nota',
    hint: 'Una respuesta guardada o un texto tuyo',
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
