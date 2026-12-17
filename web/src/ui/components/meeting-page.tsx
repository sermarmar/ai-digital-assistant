import { useCallback, useEffect, useRef, useState } from 'react';
import { formatDate, formatDuration } from '../../application/format';
import type { ExportFormat } from '../../application/use-cases/export-meeting';
import { canResume, isProcessing, type MeetingDetail, type Task, type Transcript } from '../../domain/meeting';
import { errorMessage } from '../errors';
import { gsap, useGsap } from '../motion';
import { goTo } from '../routing';
import { useServices } from '../services';
import { DecisionCards } from './decision-cards';
import { DiagramSection } from './diagram-section';
import { ChevronDownIcon, TrashIcon } from './icons';
import { KeyMomentsTimeline } from './key-moments-timeline';
import { MeetingHeadline } from './meeting-headline';
import { MeetingNotebook } from './notebook/meeting-notebook';
import { Spinner } from './spinner';
import { StatusBadge } from './status-badge';
import { SummaryDetails } from './summary-details';
import { SummarySection } from './summary-section';
import { TaskCards } from './task-cards';

const POLL_MS = 3000;

interface MeetingPageProps {
  meetingId: string;
  onMeetingsChanged: () => void;
}

export function MeetingPage({ meetingId, onMeetingsChanged }: MeetingPageProps) {
  const { getMeeting, deleteMeeting, resumeMeeting, exportMeeting, setTaskStatus } = useServices();
  const [meeting, setMeeting] = useState<MeetingDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [resuming, setResuming] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const headerRef = useRef<HTMLElement>(null);

  // Carga la reunión y, mientras se está procesando, la vuelve a pedir cada pocos segundos
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let previousStatus: string | undefined;

    async function load() {
      try {
        const detail = await getMeeting.execute(meetingId);
        if (cancelled) return;
        setMeeting(detail);
        setLoadError(null);
        if (previousStatus && previousStatus !== detail.status) onMeetingsChanged();
        previousStatus = detail.status;
        if (isProcessing(detail.status)) timer = window.setTimeout(load, POLL_MS);
      } catch (error) {
        if (!cancelled) setLoadError(errorMessage(error));
      }
    }

    void load();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [getMeeting, meetingId, onMeetingsChanged, reloadKey]);

  // El título entra a la vez que la huella de voz se levanta
  useGsap(
    headerRef,
    ({ reduced }) => {
      if (reduced) return;
      gsap.from('[data-title-line]', { y: 22, opacity: 0, duration: 0.8, ease: 'power4.out', stagger: 0.08 });
    },
    [meeting !== null],
  );

  async function handleDelete() {
    if (!meeting) return;
    const confirmed = window.confirm(
      `¿Eliminar «${meeting.title}»? Se borrarán la transcripción, el resumen, el diagrama y el cuaderno (conversación y materiales de Studio). No se puede deshacer.`,
    );
    if (!confirmed) return;
    try {
      await deleteMeeting.execute(meeting.id);
      onMeetingsChanged();
      goTo({ page: 'new' });
    } catch (error) {
      setActionError(errorMessage(error));
    }
  }

  // La reunión pasa a "resumiendo": al recargarla se ven los pasos y se sigue consultando hasta que acabe
  async function handleResume() {
    if (!meeting) return;
    setActionError(null);
    setResuming(true);
    try {
      await resumeMeeting.execute(meeting.id);
      onMeetingsChanged();
      reload();
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setResuming(false);
    }
  }

  // Al marcar una tarea se recarga la reunión, y también la barra lateral (cuenta las pendientes)
  async function handleToggleDone(task: Task) {
    setActionError(null);
    try {
      await setTaskStatus.execute(task.id, task.status === 'hecha' ? 'pendiente' : 'hecha');
      reload();
      onMeetingsChanged();
    } catch (error) {
      setActionError(errorMessage(error));
    }
  }

  async function handleExport(format: ExportFormat) {
    if (!meeting) return;
    setActionError(null);
    try {
      await exportMeeting.execute(meeting, format);
    } catch (error) {
      setActionError(errorMessage(error));
    }
  }

  if (loadError) {
    return <div className="mx-auto max-w-4xl p-8 text-rose-700">{loadError}</div>;
  }
  if (!meeting) {
    return (
      <div className="flex items-center gap-2 p-8 text-slate-500">
        <Spinner /> Cargando reunión…
      </div>
    );
  }

  const ready = meeting.status === 'listo';
  const { summary, transcript } = meeting;

  const renderSummary = (onJumpTo: (seconds: number) => void) =>
    summary ? (
      // Por niveles: la reunión en 10 segundos, el resumen en 3 líneas, las tarjetas y, cerrado, el detalle
      <>
        <MeetingHeadline meeting={meeting} summary={summary} />
        <SummarySection meetingId={meeting.id} summary={summary} />
        <TaskCards tasks={summary.tareas} onJumpTo={onJumpTo} onToggleDone={handleToggleDone} />
        <DecisionCards decisions={summary.decisiones} />
        <KeyMomentsTimeline moments={summary.momentosClave} durationSeconds={meeting.durationSeconds} onJumpTo={onJumpTo} />
        <SummaryDetails summary={summary} onJumpTo={onJumpTo} />
        {ready && meeting.diagram && (
          <div id="mapa-mental" className="scroll-mt-4">
            <DiagramSection meetingId={meeting.id} diagram={meeting.diagram} onDiagramChanged={reload} />
          </div>
        )}
      </>
    ) : (
      <div className="rounded-xl bg-white p-6 text-slate-600 ring-1 ring-slate-200">
        {meeting.status === 'resumiendo'
          ? 'La IA está escribiendo el resumen. Mientras tanto puedes leer la transcripción, preguntar o crear materiales en Studio.'
          : 'Esta reunión no tiene resumen. Puedes leer la transcripción, preguntarle o crear materiales en Studio.'}
      </div>
    );

  return (
    <div className="flex h-full flex-col">
      <header ref={headerRef} className="shrink-0 px-6 pt-6 pb-3 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1">
            <h2
              data-title-line
              className="font-display text-[clamp(1.75rem,3.2vw,2.75rem)] leading-[1.05] font-semibold text-balance text-slate-950"
            >
              {meeting.title}
            </h2>
            <ul data-title-line className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-500">
              <li>
                <StatusBadge status={meeting.status} />
              </li>
              <li>{formatDate(meeting.createdAt)}</li>
              {meeting.durationSeconds !== null && <li>{formatDuration(meeting.durationSeconds)}</li>}
              {meeting.series && <li>Serie: {meeting.series}</li>}
              {summary && <li>Resumida con {summary.model}</li>}
            </ul>
          </div>
          <div className="flex items-center gap-2">
            {ready && (
              <ExportMenu hasDiagram={meeting.diagram !== null} onExport={(format) => void handleExport(format)} />
            )}
            <button
              type="button"
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50"
            >
              <TrashIcon className="size-4" />
              Eliminar
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3 empty:hidden">
          {isProcessing(meeting.status) && <ProcessingSteps status={meeting.status} />}
          {(meeting.errorMessage || canResume(meeting)) && (
            <ProblemNotice meeting={meeting} resuming={resuming} onResume={() => void handleResume()} />
          )}
          {actionError && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{actionError}</p>}
        </div>
      </header>

      {transcript && (
        <MeetingNotebook
          key={meeting.id}
          meeting={{ ...meeting, transcript } satisfies MeetingDetail & { transcript: Transcript }}
          renderSummary={renderSummary}
        />
      )}
    </div>
  );
}

function ExportMenu({ hasDiagram, onExport }: { hasDiagram: boolean; onExport: (format: ExportFormat) => void }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const options: { format: ExportFormat; label: string; disabled?: boolean }[] = [
    { format: 'markdown', label: 'Markdown' },
    { format: 'json', label: 'JSON' },
    { format: 'svg', label: 'Esquema en SVG', disabled: !hasDiagram },
    { format: 'png', label: 'Esquema en PNG', disabled: !hasDiagram },
  ];

  return (
    <details ref={ref} className="group relative">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 [&::-webkit-details-marker]:hidden">
        Descargar
        <ChevronDownIcon className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="absolute right-0 z-30 mt-2 w-48 rounded-2xl bg-white p-1.5 shadow-xl shadow-indigo-950/10 ring-1 ring-slate-200">
        {options.map((option) => (
          <li key={option.format}>
            <button
              type="button"
              disabled={option.disabled}
              onClick={() => {
                if (ref.current) ref.current.open = false;
                onExport(option.format);
              }}
              className="w-full rounded-xl px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {option.label}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

function ProcessingSteps({ status }: { status: 'transcribiendo' | 'resumiendo' }) {
  const steps = [
    { key: 'transcribiendo', label: 'Transcribiendo el audio con Whisper' },
    { key: 'resumiendo', label: 'Resumiendo y creando el esquema con IA' },
  ];
  const currentIndex = steps.findIndex((step) => step.key === status);

  return (
    <div className="radiant-border rounded-xl p-5">
      <ol className="space-y-3">
        {steps.map((step, index) => (
          <li key={step.key} className="flex items-center gap-3 text-sm">
            {index < currentIndex && <span className="text-emerald-600">✓</span>}
            {index === currentIndex && <Spinner className="size-4 text-indigo-600" />}
            {index > currentIndex && <span className="size-4 rounded-full border-2 border-slate-200" />}
            <span className={index === currentIndex ? 'font-semibold text-slate-900' : 'text-slate-500'}>{step.label}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-slate-500">
        Puede tardar varios minutos en reuniones largas. Puedes cerrar esta página: el procesado sigue en el servidor.
        {status === 'resumiendo' && ' La transcripción ya está lista: puedes leerla y preguntarle mientras tanto.'}
      </p>
    </div>
  );
}

// El error (o el aviso, si la reunión quedó lista sin diagrama) y qué se puede hacer a partir de ahí
function ProblemNotice({
  meeting,
  resuming,
  onResume,
}: {
  meeting: MeetingDetail;
  resuming: boolean;
  onResume: () => void;
}) {
  const failed = meeting.status === 'error';
  const resumable = canResume(meeting);

  return (
    <div
      className={`rounded-xl border p-4 text-sm ${
        failed ? 'border-rose-200 bg-rose-50 text-rose-900' : 'border-amber-200 bg-amber-50 text-amber-900'
      }`}
    >
      {meeting.errorMessage && <p>{meeting.errorMessage}</p>}

      {resumable && (
        <div
          className={`mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3 ${
            failed ? 'border-rose-200' : 'border-amber-200'
          }`}
        >
          <p className="max-w-xl">
            {meeting.summary
              ? 'El resumen está guardado. Al continuar, la IA vuelve a intentar el esquema.'
              : 'La transcripción está guardada. Al continuar, la IA hace el resumen y el esquema sin volver a transcribir el audio.'}
          </p>
          <button
            type="button"
            disabled={resuming}
            onClick={onResume}
            className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {resuming && <Spinner />}
            Continuar
          </button>
        </div>
      )}

      {failed && !meeting.transcript && (
        <p className="mt-2">
          Falló antes de tener la transcripción y el audio no se guarda, así que para intentarlo otra vez hay que
          volver a subirlo.
        </p>
      )}
    </div>
  );
}
