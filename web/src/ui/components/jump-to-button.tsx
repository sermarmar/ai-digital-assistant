import { formatClock } from '../../application/format';
import { parseTimestamp } from '../../domain/timestamp';

interface JumpToButtonProps {
  /** Minuto tal como lo devuelve la IA ("m:ss"). */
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
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-acento-50 px-2 py-0.5 text-xs font-bold text-acento-700 tabular-nums ring-1 ring-acento-100 transition hover:bg-acento-100 hover:ring-acento-300"
    >
      <span aria-hidden="true" className="text-[0.7em]">▶</span>
      {formatClock(seconds)}
    </button>
  );
}
