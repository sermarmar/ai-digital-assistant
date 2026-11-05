import { useEffect, useState } from 'react';
import { countLabel, formatDateOnly } from '../../application/format';
import { isAssignedTo, type PendingTask, type Task } from '../../domain/meeting';
import { daysSinceUpdate, STALE_AFTER_DAYS } from '../../domain/task-tracking';
import { errorMessage } from '../errors';
import { goTo } from '../routing';
import { useServices } from '../services';
import { Spinner } from './spinner';
import { TaskRow } from './task-row';

interface PendingTasksPageProps {
  /** Se llama al marcar una tarea, para que la barra lateral actualice su cuenta. */
  onTasksChanged: () => void;
}

// Las tareas pendientes de todas las reuniones. Las que llevan semanas sin moverse van aparte,
// con un aviso suave. Al marcar una como hecha se queda tachada (y se puede desmarcar)
// hasta que se recarga la página.
export function PendingTasksPage({ onTasksChanged }: PendingTasksPageProps) {
  const { listPendingTasks, setTaskStatus, rememberPerson } = useServices();
  const [tasks, setTasks] = useState<PendingTask[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);
  const me = rememberPerson.current();
  const now = new Date();

  useEffect(() => {
    let cancelled = false;
    listPendingTasks
      .execute()
      .then((result) => {
        if (!cancelled) setTasks(result);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(errorMessage(loadError));
      });
    return () => {
      cancelled = true;
    };
  }, [listPendingTasks]);

  async function toggleDone(task: Task) {
    setError(null);
    const status = task.status === 'hecha' ? 'pendiente' : 'hecha';
    try {
      await setTaskStatus.execute(task.id, status);
      setTasks((previous) => previous?.map((item) => (item.id === task.id ? { ...item, status } : item)) ?? null);
      onTasksChanged();
    } catch (toggleError) {
      setError(errorMessage(toggleError));
    }
  }

  const visible = (tasks ?? []).filter((task) => !onlyMine || (me !== null && isAssignedTo(task, me)));
  // Se separan por los días sin cambios al cargar la página, no por el estado, para que una
  // tarea recién marcada no salte de un grupo a otro
  const stale = visible.filter((task) => daysSinceUpdate(task, now) >= STALE_AFTER_DAYS);
  const recent = visible.filter((task) => daysSinceUpdate(task, now) < STALE_AFTER_DAYS);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900">Tareas pendientes</h2>
          <p className="mt-1 text-sm text-slate-600">
            De todas las reuniones. Márcalas cuando estén hechas para que no se acumulen.
          </p>
        </div>
        {me && (
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={onlyMine}
              onChange={(event) => setOnlyMine(event.target.checked)}
              className="size-4 accent-indigo-600"
            />
            Solo las mías ({me})
          </label>
        )}
      </header>

      {error && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {!tasks && !error && (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner /> Cargando tareas…
        </p>
      )}
      {tasks && visible.length === 0 && (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          {onlyMine ? 'No tienes nada pendiente.' : 'No hay tareas pendientes.'} Todo al día.
        </p>
      )}

      {stale.length > 0 && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/60 p-6">
          <h3 className="font-semibold text-amber-900">
            {countLabel(stale.length, 'lleva', 'llevan')} más de {STALE_AFTER_DAYS / 7} semanas sin moverse
          </h3>
          <p className="mt-1 text-sm text-amber-900/80">
            No pasa nada, pero quizá toque repasarlas en la próxima reunión o darlas por cerradas.
          </p>
          <TaskList tasks={stale} onToggleDone={toggleDone} now={now} />
        </section>
      )}

      {recent.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-semibold text-slate-900">Más recientes ({recent.length})</h3>
          <TaskList tasks={recent} onToggleDone={toggleDone} now={now} />
        </section>
      )}
    </div>
  );
}

function TaskList({
  tasks,
  onToggleDone,
  now,
}: {
  tasks: PendingTask[];
  onToggleDone: (task: Task) => Promise<void>;
  now: Date;
}) {
  return (
    <ul className="mt-3 divide-y divide-slate-200/70">
      {tasks.map((task) => {
        const days = daysSinceUpdate(task, now);
        return (
          <TaskRow key={task.id} task={task} onToggleDone={onToggleDone} now={now}>
            <span className="text-slate-500">
              {days === 0 ? 'de hoy' : `hace ${countLabel(days, 'día', 'días')}`} ·{' '}
              <button
                type="button"
                onClick={() => goTo({ page: 'meeting', meetingId: task.meeting.id })}
                className="text-indigo-700 hover:underline"
              >
                {task.meeting.title}
              </button>{' '}
              ({formatDateOnly(task.meeting.createdAt)})
            </span>
          </TaskRow>
        );
      })}
    </ul>
  );
}
