import { TextBiggerIcon, TextSmallerIcon } from './icons';

// Botones para agrandar o reducir el texto de lectura (el caso de uso AdjustTextSize dice si se puede)
export function TextSizeControl({
  canShrink,
  canGrow,
  onChange,
}: {
  canShrink: boolean;
  canGrow: boolean;
  onChange: (step: 1 | -1) => void;
}) {
  return (
    <div role="group" aria-label="Tamaño del texto" className="flex shrink-0 items-center rounded-full bg-slate-100 p-0.5 ring-1 ring-slate-200">
      <button
        type="button"
        disabled={!canShrink}
        onClick={() => onChange(-1)}
        aria-label="Texto más pequeño"
        title="Texto más pequeño"
        className="rounded-full p-1.5 text-slate-700 hover:bg-white disabled:opacity-35"
      >
        <TextSmallerIcon className="size-4" />
      </button>
      <button
        type="button"
        disabled={!canGrow}
        onClick={() => onChange(1)}
        aria-label="Texto más grande"
        title="Texto más grande"
        className="rounded-full p-1.5 text-slate-700 hover:bg-white disabled:opacity-35"
      >
        <TextBiggerIcon className="size-5" />
      </button>
    </div>
  );
}
