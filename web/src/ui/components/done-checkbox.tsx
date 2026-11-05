import { useState } from 'react';
import type { Task } from '../../domain/meeting';

interface DoneCheckboxProps {
  task: Task;
  /** Cambia la tarea de pendiente a hecha o al revés. Debe recoger sus propios errores. */
  onToggle: (task: Task) => Promise<void>;
  /** Sin texto al lado, para las listas donde la casilla ya se entiende sola. */
  compact?: boolean;
}

export function DoneCheckbox({ task, onToggle, compact = false }: DoneCheckboxProps) {
  const [busy, setBusy] = useState(false);
  const done = task.status === 'hecha';

  async function toggle() {
    setBusy(true);
    try {
      await onToggle(task);
    } finally {
      setBusy(false);
    }
  }

  return (
    <label
      className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-600"
      title={done ? 'Volver a dejarla pendiente' : 'Marcar como hecha'}
    >
      <input
        type="checkbox"
        checked={done}
        disabled={busy}
        onChange={() => void toggle()}
        aria-label={`Hecha: ${task.descripcion}`}
        className="size-4 cursor-pointer accent-emerald-600 disabled:cursor-wait"
      />
      {!compact && (done ? 'Hecha' : 'Marcar hecha')}
    </label>
  );
}
