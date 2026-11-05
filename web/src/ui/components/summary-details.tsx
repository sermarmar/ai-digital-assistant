import type { ReactNode } from 'react';
import { countLabel, formatShortDuration } from '../../application/format';
import { isLegacySummary, type Summary, type Topic } from '../../domain/meeting';
import { topicSeconds } from '../../domain/meeting-stats';
import { JumpToButton } from './jump-to-button';

interface SummaryDetailsProps {
  summary: Summary;
  onJumpTo?: (seconds: number) => void;
}

// El detalle, cerrado hasta que se pide. La línea de cada desplegable ya dice cuánto hay dentro.
export function SummaryDetails({ summary, onJumpTo }: SummaryDetailsProps) {
  const legacy = isLegacySummary(summary);
  const { bloqueos, riesgos, temasAbiertos, cambios, temas } = summary;
  if (legacy && !cambios && temas.length === 0) return null;

  return (
    <section className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {/* Las reuniones antiguas no tienen estas listas: no es que estén vacías */}
      {!legacy && (
        <Collapsible
          title="Bloqueos, riesgos y temas abiertos"
          hint={[
            countLabel(bloqueos.length, 'bloqueo', 'bloqueos'),
            countLabel(riesgos.length, 'riesgo', 'riesgos'),
            countLabel(temasAbiertos.length, 'abierto', 'abiertos'),
          ].join(' · ')}
        >
          <div className="grid gap-5 md:grid-cols-3">
            <TextList title="Bloqueos" items={bloqueos} empty="Ninguno" />
            <TextList title="Riesgos" items={riesgos} empty="Ninguno" />
            <TextList title="Temas abiertos" items={temasAbiertos} empty="Ninguno" />
          </div>
        </Collapsible>
      )}

      {cambios && (
        <Collapsible title="Cambios desde la reunión anterior">
          <div className="grid gap-5 md:grid-cols-3">
            <TextList title="Qué ha avanzado" items={cambios.avances} empty="Nada" />
            <TextList title="Qué se ha retrasado" items={cambios.retrasos} empty="Nada" />
            <TextList title="Qué se repite" items={cambios.repetidos} empty="Nada" />
          </div>
        </Collapsible>
      )}

      {temas.length > 0 && (
        <Collapsible title="Temas y tiempo dedicado" hint={countLabel(temas.length, 'tema', 'temas')}>
          <TopicList topics={temas} onJumpTo={onJumpTo} />
        </Collapsible>
      )}
    </section>
  );
}

function Collapsible({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <details className="group p-6">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="text-lg font-semibold text-slate-900">{title}</span>
        <span className="flex items-center gap-3 text-sm text-slate-500">
          {hint}
          <span aria-hidden="true" className="text-lg leading-none transition-transform group-open:rotate-90">
            ›
          </span>
        </span>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

function TextList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <h4 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">{title}</h4>
      {items.length > 0 ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {items.map((item, index) => (
            <li key={`${index}-${item}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-400">{empty}</p>
      )}
    </div>
  );
}

// Los temas en el orden de la reunión. La barra compara cuánto se habló de cada uno
// (todas en el mismo color: es una sola medida).
function TopicList({ topics, onJumpTo }: { topics: Topic[]; onJumpTo?: (seconds: number) => void }) {
  const durations = topics.map(topicSeconds);
  const longest = Math.max(0, ...durations.map((seconds) => seconds ?? 0));

  return (
    <ul className="space-y-3">
      {topics.map((topic, index) => {
        const seconds = durations[index] ?? null;
        return (
          <li key={`${index}-${topic.nombre}`}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-slate-800">{topic.nombre}</span>
              <span className="flex shrink-0 items-baseline gap-2 text-slate-500 tabular-nums">
                <JumpToButton minute={topic.desde} onJumpTo={onJumpTo} />
                {seconds !== null && formatShortDuration(seconds)}
              </span>
            </div>
            {seconds !== null && longest > 0 && (
              <div className="mt-1 h-2 rounded-full bg-slate-100" title={formatShortDuration(seconds)}>
                <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${(seconds / longest) * 100}%` }} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
