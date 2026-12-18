import type { ReactNode } from 'react';
import { formatDay } from '../../application/format';
import type { Task } from '../../domain/meeting';
import { isOverdue } from '../../domain/task-tracking';
import { DoneCheckbox } from './done-checkbox';

interface TaskRowProps {
  task: Task;
  onToggleDone: (task: Task) => Promise<void>;
  now: Date;
  /** Lo que se añade debajo (de qué reunión viene, cuánto lleva sin moverse...). */
  children?: ReactNode;
}

// Una tarea en una lista con casilla para marcarla como hecha. La usan el panel de pendientes
// y el recordatorio de "Nueva reunión".
export function TaskRow({ task, onToggleDone, now, children }: TaskRowProps) {
  const done = task.status === 'hecha';
  const overdue = isOverdue(task, now);

  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="pt-0.5">
        <DoneCheckbox task={task} onToggle={onToggleDone} compact />
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-sm ${done ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{task.descripcion}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
            {task.responsable ?? 'Sin responsable'}
          </span>
          {task.fechaLimite && (
            <span
              className={`rounded px-1.5 py-0.5 ${overdue ? 'bg-alerta-600 text-white' : 'bg-acento-50 text-acento-800'}`}
            >
              {overdue ? `Venció el ${formatDay(task.fechaLimite)}` : `Para el ${formatDay(task.fechaLimite)}`}
            </span>
          )}
          {task.prioridad === 'alta' && !done && (
            <span className="rounded bg-alerta-50 px-1.5 py-0.5 text-alerta-700">Prioridad alta</span>
          )}
          {children}
        </div>
      </div>
    </li>
  );
}
