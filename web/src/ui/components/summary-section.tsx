import { useLayoutEffect, useRef, useState } from 'react';
import type { Summary, SummaryTone } from '../../domain/meeting';
import { errorMessage } from '../errors';
import { useServices } from '../services';
import { Spinner } from './spinner';

const TONES: { tone: SummaryTone; label: string }[] = [
  { tone: 'serio', label: 'Serio' },
  { tone: 'breve', label: 'Breve' },
  { tone: 'humor', label: 'Con humor' },
];

interface SummarySectionProps {
  meetingId: string;
  summary: Summary;
}

// El resumen se ve primero en 3 líneas; el resto, solo si se pide. Los tonos "breve" y
// "con humor" los escribe la IA la primera vez que se eligen y luego quedan guardados.
export function SummarySection({ meetingId, summary }: SummarySectionProps) {
  const { getSummaryInTone } = useServices();
  const [tone, setTone] = useState<SummaryTone>('serio');
  const [texts, setTexts] = useState<Partial<Record<SummaryTone, string>>>(() => ({
    serio: summary.resumen,
    ...summary.toneVersions,
  }));
  const [loadingTone, setLoadingTone] = useState<SummaryTone | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  const text = texts[tone] ?? summary.resumen;

  // "Leer entero" solo aparece si el texto no cabe en las 3 líneas
  useLayoutEffect(() => {
    const element = textRef.current;
    if (element && !expanded) setOverflowing(element.scrollHeight > element.clientHeight + 1);
  }, [text, expanded]);

  async function chooseTone(next: SummaryTone) {
    setError(null);
    if (texts[next]) {
      setTone(next);
      return;
    }
    // Mientras la IA lo escribe se sigue viendo el tono anterior
    setLoadingTone(next);
    try {
      const rewritten = await getSummaryInTone.execute(meetingId, summary, next);
      setTexts((previous) => ({ ...previous, [next]: rewritten }));
      setTone(next);
    } catch (toneError) {
      setError(errorMessage(toneError));
    } finally {
      setLoadingTone(null);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900">Resumen</h3>
        <div role="group" aria-label="Tono del resumen" className="inline-flex rounded-lg border border-slate-200 p-0.5">
          {TONES.map((option) => (
            <button
              key={option.tone}
              type="button"
              aria-pressed={tone === option.tone}
              disabled={loadingTone !== null}
              onClick={() => void chooseTone(option.tone)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium disabled:cursor-wait ${
                tone === option.tone ? 'bg-acento-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {loadingTone === option.tone && <Spinner className="size-3.5" />}
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <p
        ref={textRef}
        className={`mt-3 leading-relaxed whitespace-pre-line text-slate-700 ${expanded ? '' : 'line-clamp-3'}`}
      >
        {text}
      </p>
      {(overflowing || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="mt-2 text-sm font-medium text-acento-700 hover:underline"
        >
          {expanded ? 'Leer menos' : 'Leer entero'}
        </button>
      )}
      {loadingTone && <p className="mt-2 text-xs text-slate-500">La IA está reescribiendo el resumen…</p>}
      {error && <p className="mt-3 rounded-lg bg-alerta-50 p-3 text-sm text-alerta-800">{error}</p>}
    </section>
  );
}
