import { useEffect, useState } from 'react';
import { countLabel } from '../../application/format';
import { isStale, STALE_AFTER_DAYS } from '../../domain/task-tracking';
import { goTo } from '../routing';
import { useServices } from '../services';

interface PendingTasksLinkProps {
  selected: boolean;
  /** Cambia cuando se marca una tarea o se crea o borra una reunión, para volver a contar. */
  refreshKey: number;
  disabled: boolean;
}

// Acceso al panel de pendientes desde la barra lateral, con cuántas hay y un aviso suave
// si alguna lleva semanas sin moverse
export function PendingTasksLink({ selected, refreshKey, disabled }: PendingTasksLinkProps) {
  const { listPendingTasks } = useServices();
  const [counts, setCounts] = useState<{ total: number; stale: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    listPendingTasks
      .execute()
      .then((tasks) => {
        const now = new Date();
        if (!cancelled) setCounts({ total: tasks.length, stale: tasks.filter((task) => isStale(task, now)).length });
      })
      // Si falla, el enlace sigue funcionando, solo que sin cifras
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [listPendingTasks, refreshKey]);

  return (
    <button
      type="button"
      disabled={disabled}
      title={disabled ? 'Termina la grabación antes de cambiar de pantalla' : undefined}
      onClick={() => goTo({ page: 'pending' })}
      className={`w-full rounded-xl px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
        selected ? 'bg-white shadow-sm ring-1 ring-indigo-200' : 'hover:bg-white/70'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-800">Tareas pendientes</span>
        {counts && (
          <span className="rounded-full bg-white px-2 py-0.5 ring-1 ring-slate-200 text-xs font-medium text-slate-700 tabular-nums">
            {counts.total}
          </span>
        )}
      </span>
      {counts && counts.stale > 0 && (
        <span className="mt-0.5 block text-xs text-amber-700">
          {countLabel(counts.stale, 'lleva', 'llevan')} más de {STALE_AFTER_DAYS / 7} semanas sin moverse
        </span>
      )}
    </button>
  );
}
