import { useEffect, useRef, useState } from 'react';
import { formatClock } from '../../application/format';
import { segmentIndexAt, type Transcript } from '../../domain/meeting';

const HIGHLIGHT_MS = 3000;

/** Petición de ir a un momento. requestId cambia en cada clic, aunque se repita el minuto. */
export interface TranscriptFocus {
  seconds: number;
  requestId: number;
}

interface TranscriptSectionProps {
  transcript: Transcript;
  focus: TranscriptFocus | null;
}

export function TranscriptSection({ transcript, focus }: TranscriptSectionProps) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<{ index: number; requestId: number } | null>(null);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const listRef = useRef<HTMLOListElement>(null);

  // Al pulsar un minuto en otra parte de la página se abre la transcripción...
  useEffect(() => {
    if (!focus) return;
    setOpen(true);
    setTarget({ index: segmentIndexAt(transcript.segments, focus.seconds), requestId: focus.requestId });
  }, [focus, transcript.segments]);

  // ...y, ya abierta, se baja hasta ese momento y se resalta un rato
  useEffect(() => {
    if (!open || !target) return;
    listRef.current
      ?.querySelector(`[data-index="${target.index}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlighted(target.index);
    const timer = window.setTimeout(() => setHighlighted(null), HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [open, target]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="cursor-pointer text-lg font-semibold text-slate-900">Transcripción</summary>
        <ol ref={listRef} className="mt-4 space-y-2 text-sm">
          {transcript.segments.map((segment, index) => (
            <li
              key={segment.startSeconds}
              data-index={index}
              className={`-mx-2 flex gap-3 rounded px-2 py-0.5 transition-colors duration-700 ${
                index === highlighted ? 'bg-amber-100' : ''
              }`}
            >
              <span className="shrink-0 font-mono text-xs leading-5 text-slate-400 tabular-nums">
                {formatClock(segment.startSeconds)}
              </span>
              <span className="text-slate-700">{segment.text}</span>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
