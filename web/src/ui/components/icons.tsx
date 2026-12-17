import type { ReactNode, SVGProps } from 'react';

// Iconos de trazo, en el color del texto. Son decorativos: el botón lleva siempre su texto o aria-label.
function Icon({ children, ...props }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="size-5 shrink-0"
      {...props}
    >
      {children}
    </svg>
  );
}

type P = SVGProps<SVGSVGElement>;

export const SendIcon = (p: P) => <Icon {...p}><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" /></Icon>;
export const PinIcon = (p: P) => <Icon {...p}><path d="M7 4h10v16l-5-3.5L7 20z" /></Icon>;
export const CopyIcon = (p: P) => <Icon {...p}><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></Icon>;
export const TrashIcon = (p: P) => <Icon {...p}><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5" /></Icon>;
export const SearchIcon = (p: P) => <Icon {...p}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></Icon>;
export const CloseIcon = (p: P) => <Icon {...p}><path d="M6 6l12 12M18 6 6 18" /></Icon>;
export const ChevronLeftIcon = (p: P) => <Icon {...p}><path d="M15 5l-7 7 7 7" /></Icon>;
export const ChevronRightIcon = (p: P) => <Icon {...p}><path d="M9 5l7 7-7 7" /></Icon>;
export const ChevronDownIcon = (p: P) => <Icon {...p}><path d="M5 9l7 7 7-7" /></Icon>;
export const PlusIcon = (p: P) => <Icon {...p}><path d="M12 5v14M5 12h14" /></Icon>;
export const CheckIcon = (p: P) => <Icon {...p}><path d="M5 12.5 10 17.5 19 7" /></Icon>;
export const PlayIcon = (p: P) => <Icon {...p}><path d="M8 5.5v13l10.5-6.5z" /></Icon>;
export const PauseIcon = (p: P) => <Icon {...p}><path d="M8.5 5v14M15.5 5v14" /></Icon>;
export const ShuffleIcon = (p: P) => <Icon {...p}><path d="M4 7h3.5c4.5 0 4.5 10 9 10H20M4 17h3.5c1.6 0 2.6-1.3 3.4-3M16.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5" /></Icon>;
export const RestartIcon = (p: P) => <Icon {...p}><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9M4.5 4.5V9H9" /></Icon>;
export const SidebarIcon = (p: P) => <Icon {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><path d="M9.5 4.5v15" /></Icon>;
export const TasksIcon = (p: P) => <Icon {...p}><path d="M9 6.5h11M9 12h11M9 17.5h11M4 6.5l1 1 1.8-2M4 12l1 1 1.8-2M4 17.5l1 1 1.8-2" /></Icon>;
export const TextSmallerIcon = (p: P) => <Icon {...p}><path d="M3.5 18 8 7l4.5 11M5.2 14h5.6M15.5 12.5h5" /></Icon>;
export const TextBiggerIcon = (p: P) => <Icon {...p}><path d="M3.5 18 8 7l4.5 11M5.2 14h5.6M15.5 12.5h5M18 10v5" /></Icon>;
export const ChatIcon = (p: P) => <Icon {...p}><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z" /></Icon>;
export const SourceIcon = (p: P) => <Icon {...p}><path d="M6 3.5h8.5L19 8v12.5H6z" /><path d="M14 3.5V8h5M9 12h7M9 15.5h7" /></Icon>;
export const SummaryIcon = (p: P) => <Icon {...p}><path d="M4.5 6h15M4.5 10.5h15M4.5 15h9M4.5 19.5h6" /></Icon>;
export const StudioIcon = (p: P) => <Icon {...p}><path d="M12 3.5 13.8 9 19.5 10.5 13.8 12 12 17.5 10.2 12 4.5 10.5 10.2 9z" /><path d="M18.5 16.5 19.2 18.3 21 19l-1.8.7-.7 1.8-.7-1.8L16 19l1.8-.7z" /></Icon>;
export const ReportIcon = (p: P) => <Icon {...p}><path d="M6 3.5h12v17H6z" /><path d="M9 8h6M9 11.5h6M9 15h3.5" /></Icon>;
export const FaqIcon = (p: P) => <Icon {...p}><circle cx="12" cy="12" r="8.5" /><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.5M12 16.8v.2" /></Icon>;
export const CardsIcon = (p: P) => <Icon {...p}><rect x="7" y="6" width="13" height="14" rx="2.5" /><path d="M4 16.5V5.5A2 2 0 0 1 6 3.5h10" /></Icon>;
export const QuizIcon = (p: P) => <Icon {...p}><rect x="3.5" y="4" width="17" height="16" rx="3" /><path d="M7.5 9.5l1.5 1.5 2.5-3M14 9.5h3M7.5 15.5h2.5M14 15.5h3" /></Icon>;
export const GlossaryIcon = (p: P) => <Icon {...p}><path d="M5 4.5h11.5a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z" /><path d="M5 18a2 2 0 0 1 2-2h11.5M9 12.5l2-5.5 2 5.5M9.7 10.8h2.6" /></Icon>;
export const SlidesIcon = (p: P) => <Icon {...p}><rect x="3.5" y="4.5" width="17" height="12" rx="2" /><path d="M12 16.5v3.5M8.5 20h7M8 12.5l2.5-3 2 2 3-3.5" /></Icon>;
export const MindmapIcon = (p: P) => <Icon {...p}><rect x="2.5" y="9.5" width="6.5" height="5" rx="1.6" /><rect x="15" y="3.5" width="6.5" height="5" rx="1.6" /><rect x="15" y="15.5" width="6.5" height="5" rx="1.6" /><path d="M9 12h2c.9 0 1.5-.6 1.5-1.5V7.5c0-.9.6-1.5 1.5-1.5h1M11 12c.9 0 1.5.6 1.5 1.5v3c0 .9.6 1.5 1.5 1.5h1" /></Icon>;
export const NoteIcon = (p: P) => <Icon {...p}><path d="M5 4.5h14v10l-5 5H5z" /><path d="M14 19.5v-5h5M8.5 9h7M8.5 12.5h4" /></Icon>;

// Studio: infografía y los dibujos de sus bloques
export const InfographicIcon = (p: P) => <Icon {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M7.5 16.5v-3M11 16.5V9.5M14.5 16.5v-5M18 7.5h-2.5" /></Icon>;
export const DecisionIcon = (p: P) => <Icon {...p}><circle cx="12" cy="12" r="8.5" /><path d="m8.3 12.3 2.5 2.5 5-5.3" /></Icon>;
export const RiskIcon = (p: P) => <Icon {...p}><path d="M12 4 21 19.5H3z" /><path d="M12 10v4.2M12 17v.2" /></Icon>;
export const IdeaIcon = (p: P) => <Icon {...p}><path d="M9 17.5h6M10 20.5h4M12 3.5a5.5 5.5 0 0 0-3.2 10c.7.5 1.2 1.3 1.2 2.1v.4h4v-.4c0-.8.5-1.6 1.2-2.1A5.5 5.5 0 0 0 12 3.5z" /></Icon>;
export const CalendarIcon = (p: P) => <Icon {...p}><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></Icon>;
export const PersonIcon = (p: P) => <Icon {...p}><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c.9-3.6 3.8-5.5 7.5-5.5s6.6 1.9 7.5 5.5" /></Icon>;
export const SystemIcon = (p: P) => <Icon {...p}><rect x="4" y="4" width="16" height="6.5" rx="2" /><rect x="4" y="13.5" width="16" height="6.5" rx="2" /><path d="M7.5 7.25h.1M7.5 16.75h.1" /></Icon>;
export const TargetIcon = (p: P) => <Icon {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.8" /><circle cx="12" cy="12" r="1.2" /></Icon>;
export const MoneyIcon = (p: P) => <Icon {...p}><ellipse cx="12" cy="7" rx="7" ry="3" /><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" /></Icon>;
export const ArrowRightIcon = (p: P) => <Icon {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Icon>;
export const DownloadIcon = (p: P) => <Icon {...p}><path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" /></Icon>;

// Mapa mental: los controles del lienzo
export const MinusIcon = (p: P) => <Icon {...p}><path d="M5 12h14" /></Icon>;
export const ExpandAllIcon = (p: P) => <Icon {...p}><path d="M7 9.5 12 4.5l5 5M7 14.5l5 5 5-5" /></Icon>;
export const CollapseAllIcon = (p: P) => <Icon {...p}><path d="M7 4.5l5 5 5-5M7 19.5l5-5 5 5" /></Icon>;
export const FitIcon = (p: P) => <Icon {...p}><path d="M4 9V5.5C4 4.7 4.7 4 5.5 4H9M15 4h3.5c.8 0 1.5.7 1.5 1.5V9M20 15v3.5c0 .8-.7 1.5-1.5 1.5H15M9 20H5.5c-.8 0-1.5-.7-1.5-1.5V15" /></Icon>;
