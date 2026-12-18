import { useMemo } from 'react';
import { formatClock } from '../../../application/format';
import { parseRichText, type Citation, type Inline } from '../../../domain/notebook';
import { parseTimestamp } from '../../../domain/timestamp';

interface RichTextProps {
  text: string;
  citations: Citation[];
  /** Lleva al momento citado de la transcripción. Sin él, las citas solo se pueden leer. */
  onJumpTo?: (seconds: number) => void;
}

// Una respuesta de la IA: párrafos, listas, negritas y citas [n] que llevan a la transcripción
export function RichText({ text, citations, onJumpTo }: RichTextProps) {
  const blocks = useMemo(() => parseRichText(text), [text]);

  const renderInlines = (inlines: Inline[]) =>
    inlines.map((inline, index) => {
      if (inline.type === 'text') return <span key={index}>{inline.text}</span>;
      if (inline.type === 'bold') {
        return (
          <strong key={index} className="font-bold text-slate-950">
            {inline.text}
          </strong>
        );
      }
      const citation = citations[inline.number - 1];
      return citation ? (
        <CitationChip key={index} number={inline.number} citation={citation} onJumpTo={onJumpTo} />
      ) : null;
    });

  return (
    <div className="space-y-3">
      {blocks.map((block, index) =>
        block.type === 'paragraph' ? (
          <p key={index}>{renderInlines(block.inlines)}</p>
        ) : (
          <ul key={index} className="space-y-1.5 pl-1">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-[0.7em] size-1.5 shrink-0 rounded-full bg-acento-500" />
                <span>{renderInlines(item)}</span>
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

interface CitationChipProps {
  number: number;
  citation: Citation;
  onJumpTo?: (seconds: number) => void;
}

// El número de la cita; al pasar por encima (o al enfocarlo con el teclado) enseña lo que se dijo
export function CitationChip({ number, citation, onJumpTo }: CitationChipProps) {
  const seconds = parseTimestamp(citation.minuto);
  const clock = seconds === null ? citation.minuto : formatClock(seconds);

  return (
    <span className="group relative ml-0.5 inline-block align-[0.15em]">
      <button
        type="button"
        disabled={seconds === null || !onJumpTo}
        onClick={() => seconds !== null && onJumpTo?.(seconds)}
        aria-label={`Cita ${number}, minuto ${clock}: «${citation.texto}». Ir a ese momento de la transcripción`}
        className="inline-flex size-[1.35em] items-center justify-center rounded-full bg-marcador text-[0.72em] leading-none font-bold text-slate-900 tabular-nums ring-1 ring-lima-500/60 transition hover:scale-110 hover:bg-lima-400 disabled:cursor-default disabled:hover:scale-100"
      >
        {number}
      </button>
      <span
        role="presentation"
        className="pointer-events-none invisible absolute bottom-full left-1/2 z-30 mb-2 w-72 -translate-x-1/2 translate-y-1 rounded-2xl bg-slate-900 p-3 text-left text-sm leading-snug font-normal text-white opacity-0 shadow-xl shadow-acento-950/20 transition group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100"
      >
        <span className="mb-1 block text-xs font-bold text-marcador tabular-nums">Minuto {clock}</span>
        <span className="line-clamp-4">«{citation.texto}»</span>
      </span>
    </span>
  );
}
