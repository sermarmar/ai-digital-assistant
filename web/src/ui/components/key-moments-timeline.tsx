import { formatClock } from '../../application/format';
import type { KeyMoment } from '../../domain/meeting';
import { parseTimestamp } from '../../domain/timestamp';

interface KeyMomentsTimelineProps {
  moments: KeyMoment[];
  durationSeconds: number | null;
  /** Si no hay transcripción a la que saltar, los momentos no se pueden pulsar. */
  onJumpTo?: (seconds: number) => void;
}

// Los momentos clave sobre una barra que representa la reunión entera, con la lista debajo
// (la lista es la que se lee; la barra enseña cuándo pasó cada cosa)
export function KeyMomentsTimeline({ moments, durationSeconds, onJumpTo }: KeyMomentsTimelineProps) {
  const points = moments
    .flatMap((moment) => {
      const seconds = parseTimestamp(moment.minuto);
      return seconds === null ? [] : [{ ...moment, seconds }];
    })
    .sort((a, b) => a.seconds - b.seconds);
  if (points.length === 0) return null;

  const lastSecond = points[points.length - 1]?.seconds ?? 0;
  const total = Math.max(durationSeconds ?? 0, lastSecond) || 1;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="text-lg font-semibold text-slate-900">Momentos clave</h3>
      {onJumpTo && <p className="mt-1 text-sm text-slate-500">Pulsa uno para ir a ese momento de la transcripción.</p>}

      <div className="mx-3 mt-6">
        <div className="relative h-6">
          <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-slate-200" />
          {points.map((point, index) => (
            <button
              key={`${index}-${point.minuto}`}
              type="button"
              disabled={!onJumpTo}
              title={`Minuto ${formatClock(point.seconds)}: ${point.texto}`}
              aria-label={`Momento ${index + 1}, ${formatClock(point.seconds)}: ${point.texto}`}
              onClick={() => onJumpTo?.(point.seconds)}
              style={{ left: `${(point.seconds / total) * 100}%` }}
              className="absolute top-1/2 flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white ring-2 ring-white hover:bg-indigo-800 disabled:cursor-default"
            >
              {index + 1}
            </button>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs font-bold text-slate-400 tabular-nums">
          <span>{formatClock(0)}</span>
          <span>{formatClock(total)}</span>
        </div>
      </div>

      <ol className="mt-4 space-y-1">
        {points.map((point, index) => (
          <li key={`${index}-${point.minuto}`}>
            <button
              type="button"
              disabled={!onJumpTo}
              onClick={() => onJumpTo?.(point.seconds)}
              className="flex w-full items-start gap-3 rounded-lg px-2 py-1.5 text-left text-sm enabled:hover:bg-slate-50"
            >
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-800">
                {index + 1}
              </span>
              <span className="shrink-0 text-xs leading-5 font-bold text-slate-400 tabular-nums">
                {formatClock(point.seconds)}
              </span>
              <span className="text-slate-700">{point.texto}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
