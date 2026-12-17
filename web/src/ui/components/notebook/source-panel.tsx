import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { formatClock } from '../../../application/format';
import { segmentIndexAt, type Summary, type Transcript } from '../../../domain/meeting';
import { gsap, prefersReducedMotion } from '../../motion';
import { ChevronDownIcon, SearchIcon } from '../icons';

/** Petición de ir a un momento. requestId cambia en cada clic, aunque se repita el minuto. */
export interface TranscriptFocus {
  seconds: number;
  requestId: number;
}

interface SourcePanelProps {
  transcript: Transcript;
  summary: Summary | null;
  focus: TranscriptFocus | null;
  /** Lo que va en la cabecera (por ejemplo, volver a la pestaña de la que se vino). */
  tools: ReactNode;
}

// La fuente del cuaderno: la transcripción, con su guía arriba, un buscador y el marcador
// que se pinta sobre el momento al que se salta desde una cita, una tarea o la huella de voz
export function SourcePanel({ transcript, summary, focus, tools }: SourcePanelProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const [query, setQuery] = useState('');
  const [matchCursor, setMatchCursor] = useState(0);
  const { segments } = transcript;

  const folded = useMemo(() => segments.map((segment) => foldWithMap(segment.text)), [segments]);
  const needle = fold(query.trim());
  const matches = useMemo(
    () => (needle.length < 2 ? [] : folded.flatMap((entry, index) => (entry.text.includes(needle) ? [index] : []))),
    [folded, needle],
  );
  const currentMatch = matches.length > 0 ? matches[matchCursor % matches.length] : undefined;

  // Al saltar a un momento: se baja hasta él y se pasa el marcador por encima, que luego se apaga
  useEffect(() => {
    if (!focus) return;
    const element = listRef.current?.querySelector<HTMLElement>(
      // Un minuto como 04:59 abarca todo ese segundo: el segmento puede empezar en 04:59,4
      `[data-index="${segmentIndexAt(segments, Math.floor(focus.seconds) + 0.999)}"]`,
    );
    if (!element) return;
    const reduced = prefersReducedMotion();
    element.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    const timeline = gsap
      .timeline()
      .fromTo(
        element,
        { '--marker': 0, '--marker-fade': 1 },
        { '--marker': 1, duration: reduced ? 0 : 0.6, delay: reduced ? 0 : 0.3, ease: 'power2.inOut' },
      )
      .to(element, { '--marker-fade': 0, duration: reduced ? 0 : 1.4, delay: 3.5, ease: 'power1.in' });
    return () => {
      timeline.kill();
      gsap.set(element, { '--marker': 0 });
    };
  }, [focus, segments]);

  useEffect(() => {
    if (currentMatch === undefined) return;
    listRef.current
      ?.querySelector(`[data-index="${currentMatch}"]`)
      ?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  }, [currentMatch]);

  const search = (
    <label className="sticky top-0 z-10 -mx-1 mb-3 flex items-center gap-2 rounded-full bg-slate-100 px-3.5 py-2 text-slate-500 ring-1 ring-slate-200 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-400 @4xl:static @4xl:mx-0">
      <SearchIcon className="size-4 shrink-0" />
      <span className="sr-only">Buscar en la transcripción</span>
      <input
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setMatchCursor(0);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && matches.length > 0) {
            event.preventDefault();
            setMatchCursor((cursor) => cursor + (event.shiftKey ? matches.length - 1 : 1));
          }
        }}
        placeholder="Buscar una palabra o un nombre"
        className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
      />
      {needle.length >= 2 && (
        <span className="shrink-0 text-xs font-semibold text-slate-500 tabular-nums" aria-live="polite">
          {matches.length === 0 ? 'Sin resultados' : `${(matchCursor % matches.length) + 1} de ${matches.length}`}
        </span>
      )}
    </label>
  );

  return (
    // Con sitio, la guía y el buscador quedan a la izquierda y la transcripción a la derecha
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="px-5 pt-4 pb-3">
        <div className="mx-auto flex min-h-9 max-w-[66rem] items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold">Fuente</h2>
          {tools}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        <div className="mx-auto max-w-[66rem] @4xl:grid @4xl:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)] @4xl:items-start @4xl:gap-10">
          <div className="@4xl:sticky @4xl:top-0">
            {summary?.titular && <SourceGuide summary={summary} />}
            {search}
          </div>

          <div className="min-w-0">
            <ol ref={listRef} className="text-reading max-w-[46rem] space-y-1">
              {segments.map((segment, index) => (
                <li
                  key={segment.startSeconds}
                  data-index={index}
                  className={`marker-sweep flex gap-3 rounded-lg py-1 ${
                    index === currentMatch ? 'bg-indigo-50 ring-1 ring-indigo-200' : ''
                  }`}
                >
                  <span className="w-[3.2em] shrink-0 pt-[0.22em] text-[0.75em] font-bold text-slate-400 tabular-nums">
                    {formatClock(segment.startSeconds)}
                  </span>
                  <span className="text-slate-800">
                    {needle.length >= 2 ? (
                      <Highlighted text={segment.text} entry={folded[index]} needle={needle} />
                    ) : (
                      segment.text
                    )}
                  </span>
                </li>
              ))}
            </ol>
            {segments.length === 0 && (
              <p className="text-reading whitespace-pre-line text-slate-800">{transcript.text}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SourceGuide({ summary }: { summary: Summary }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="mb-4 rounded-3xl bg-gradient-to-br from-indigo-50 via-white to-amber-50/60 p-4 ring-1 ring-indigo-100">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-2 text-left text-sm font-bold text-indigo-800"
      >
        Guía de la fuente
        <ChevronDownIcon className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <p className="mt-2 font-display text-lg leading-snug font-semibold text-slate-900">{summary.titular}</p>
          {summary.palabrasClave.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {summary.palabrasClave.map((word) => (
                <li key={word} className="rounded-full bg-white px-2.5 py-1 text-sm text-slate-700 ring-1 ring-slate-200">
                  {word}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

// --- Búsqueda sin distinguir mayúsculas ni tildes ----------------------------------------

interface FoldedText {
  text: string;
  /** Para cada carácter del texto plegado, su posición en el original. */
  map: number[];
}

function fold(text: string): string {
  return foldWithMap(text).text;
}

function foldWithMap(original: string): FoldedText {
  let text = '';
  const map: number[] = [];
  Array.from(original).forEach((char, index) => {
    const plain = char.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    for (const piece of plain) {
      text += piece;
      map.push(index);
    }
  });
  return { text, map };
}

function Highlighted({ text, entry, needle }: { text: string; entry: FoldedText | undefined; needle: string }) {
  if (!entry) return <>{text}</>;
  const chars = Array.from(text);
  const parts: ReactNode[] = [];
  let last = 0;
  let from = entry.text.indexOf(needle);
  while (from !== -1) {
    const start = entry.map[from] ?? 0;
    const end = (entry.map[from + needle.length - 1] ?? start) + 1;
    if (start > last) parts.push(chars.slice(last, start).join(''));
    parts.push(
      <mark key={start} className="rounded bg-marcador px-0.5 text-slate-950">
        {chars.slice(start, end).join('')}
      </mark>,
    );
    last = end;
    from = entry.text.indexOf(needle, from + needle.length);
  }
  parts.push(chars.slice(last).join(''));
  return <>{parts}</>;
}
