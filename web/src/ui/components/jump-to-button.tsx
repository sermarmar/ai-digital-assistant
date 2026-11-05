import { formatClock } from '../../application/format';
import { parseTimestamp } from '../../domain/timestamp';

interface JumpToButtonProps {
  /** Minuto tal como lo devuelve Claude ("m:ss"). */
  minute: string | null;
  /** Si no hay transcripción a la que saltar, no se pinta nada. */
  onJumpTo?: (seconds: number) => void;
}

// Un minuto de la reunión que, al pulsarlo, lleva a ese momento de la transcripción
export function JumpToButton({ minute, onJumpTo }: JumpToButtonProps) {
  const seconds = minute === null ? null : parseTimestamp(minute);
  if (seconds === null || !onJumpTo) return null;
  return (
    <button
      type="button"
      title="Ir a este momento de la transcripción"
      onClick={() => onJumpTo(seconds)}
      className="rounded px-1 font-mono text-xs text-indigo-700 tabular-nums hover:bg-indigo-50 hover:underline"
    >
      ▸ {formatClock(seconds)}
    </button>
  );
}
