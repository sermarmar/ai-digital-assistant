import { useEffect, useState } from 'react';
import { formatDateOnly } from '../../application/format';
import type { LastPending } from '../../application/use-cases/get-last-pending';
import type { Task } from '../../domain/meeting';
import { errorMessage } from '../errors';
import { useServices } from '../services';
import { Spinner } from './spinner';
import { TaskRow } from './task-row';

const TYPING_PAUSE_MS = 300;

interface LastPendingReminderProps {
  /** Lo que hay escrito en el campo Serie. */
  series: string;
  knownSeries: string[];
  /** Se llama al marcar una tarea, para que la barra lateral actualice su cuenta. */
  onTasksChanged: () => void;
}

// Antes de empezar otra reunión de la serie: lo que quedó pendiente en la última.
// Lo que ya esté hecho se puede marcar aquí mismo.
export function LastPendingReminder({ series, knownSeries, onTasksChanged }: LastPendingReminderProps) {
  const { getLastPending, setTaskStatus } = useServices();
  const [result, setResult] = useState<LastPending | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const known = knownSeries.find((name) => name.toLowerCase() === series.trim().toLowerCase()) ?? null;

  // Solo se busca cuando lo escrito coincide con una serie que ya existe, y tras una pausa al teclear
  useEffect(() => {
    setResult(null);
    setError(null);
    setLoading(false);
    if (!known) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      getLastPending
        .execute(known)
        .then((found) => {
          if (!cancelled) setResult(found);
        })
        .catch((loadError: unknown) => {
          if (!cancelled) setError(errorMessage(loadError));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, TYPING_PAUSE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [getLastPending, known]);

  async function toggleDone(task: Task) {
    setError(null);
    const status = task.status === 'hecha' ? 'pendiente' : 'hecha';
    try {
      await setTaskStatus.execute(task.id, status);
      setResult(
        (previous) =>
          previous && {
            ...previous,
            tasks: previous.tasks.map((item) => (item.id === task.id ? { ...item, status } : item)),
          },
      );
      onTasksChanged();
    } catch (toggleError) {
      setError(errorMessage(toggleError));
    }
  }

  if (!known) return null;
  if (loading) {
    return (
      <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
        <Spinner /> Buscando lo que quedó pendiente…
      </p>
    );
  }
  if (error) return <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>;
  if (!result) return null;

  const { meeting, tasks } = result;
  const now = new Date();
  return (
    <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/50 p-4">
      <p className="text-sm font-medium text-slate-900">Lo que quedó pendiente la última vez</p>
      <p className="text-xs text-slate-500">
        «{meeting.title}», {formatDateOnly(meeting.createdAt)}
      </p>
      {tasks.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No quedó nada pendiente. Buen punto de partida.</p>
      ) : (
        <ul className="mt-1 divide-y divide-indigo-100">
          {tasks.map((task) => (
            <TaskRow key={task.id} task={task} onToggleDone={toggleDone} now={now} />
          ))}
        </ul>
      )}
    </div>
  );
}
