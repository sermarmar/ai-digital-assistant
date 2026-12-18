import { countLabel, formatShortDuration } from '../../application/format';
import type { MeetingDetail, Summary, TrafficLight } from '../../domain/meeting';
import { couldHaveBeenAnEmail, meetingStats } from '../../domain/meeting-stats';

// El semáforo lleva siempre icono y texto: el color solo no basta (daltonismo, impresión en blanco y negro)
const TRAFFIC_LIGHT: Record<TrafficLight['estado'], { label: string; icon: string; className: string }> = {
  verde: { label: 'Todo bien', icon: '✓', className: 'bg-lima-200 text-lima-950 ring-lima-400' },
  amarillo: { label: 'Atención', icon: '!', className: 'bg-alerta-50 text-alerta-800 ring-alerta-200' },
  rojo: { label: 'Bloqueado', icon: '✕', className: 'bg-alerta-600 text-white ring-alerta-700' },
};

interface MeetingHeadlineProps {
  meeting: MeetingDetail;
  summary: Summary;
}

// La reunión en 10 segundos: la frase, las palabras clave, el semáforo y las cifras.
// Las reuniones resumidas antes de que existiera solo tienen las cifras.
export function MeetingHeadline({ meeting, summary }: MeetingHeadlineProps) {
  const stats = meetingStats(meeting);
  const { semaforo, titular, palabrasClave } = summary;

  return (
    <section aria-label="La reunión en 10 segundos" className="rounded-xl border border-slate-200 bg-white p-6">
      {(semaforo || palabrasClave.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {semaforo && <TrafficLightBadge state={semaforo.estado} />}
          {palabrasClave.map((word) => (
            <span key={word} className="rounded-full bg-slate-100 px-2.5 py-1 text-sm text-slate-700">
              #{word}
            </span>
          ))}
        </div>
      )}
      {titular && <p className="mt-3 text-xl leading-snug font-semibold text-slate-900">{titular}</p>}
      {semaforo && <p className="mt-1 text-sm text-slate-600">{semaforo.motivo}</p>}

      {stats && (
        <div className={titular ? 'mt-5' : ''}>
          <h3 className="text-sm font-bold text-slate-600">La reunión en números</h3>
          <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label="Duración"
              value={stats.durationSeconds === null ? '—' : formatShortDuration(stats.durationSeconds)}
            />
            <StatTile label="Decisiones" value={stats.decisionCount} />
            <StatTile label="Tareas" value={stats.taskCount} />
            {stats.blockerCount !== null && <StatTile label="Bloqueos" value={stats.blockerCount} />}
          </dl>
          {stats.durationSeconds !== null && couldHaveBeenAnEmail(stats) && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-acento-50 px-3 py-2 text-sm text-acento-900">
              <span aria-hidden="true">✉</span>
              <span>
                <strong className="font-semibold">Esta reunión podría haber sido un correo:</strong>{' '}
                {formatShortDuration(stats.durationSeconds)} para{' '}
                {countLabel(stats.decisionCount, 'decisión', 'decisiones')} y{' '}
                {countLabel(stats.taskCount, 'tarea', 'tareas')}.
              </span>
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function TrafficLightBadge({ state }: { state: TrafficLight['estado'] }) {
  const { label, icon, className } = TRAFFIC_LIGHT[state];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ring-1 ${className}`}>
      <span aria-hidden="true" className="flex size-4 items-center justify-center rounded-full bg-current">
        <span className="text-[10px] leading-none font-bold text-white">{icon}</span>
      </span>
      {label}
    </span>
  );
}

function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-slate-50 px-4 py-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-display text-2xl font-semibold whitespace-nowrap text-slate-900 tabular-nums">{value}</dd>
    </div>
  );
}
