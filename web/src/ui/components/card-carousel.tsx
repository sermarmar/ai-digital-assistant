import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface CardCarouselProps {
  /** Para lectores de pantalla. */
  label: string;
  /** Texto pequeño encima de las tarjetas, a la izquierda de las flechas. */
  title?: string;
  children: ReactNode;
}

// Una fila de tarjetas que se desliza en horizontal: con el dedo, con la rueda del ratón
// (con Mayúsculas) o con las flechas, que solo aparecen si no caben todas.
export function CardCarousel({ label, title, children }: CardCarouselProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ atStart: true, atEnd: true });

  const updateEdges = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    setEdges({
      atStart: list.scrollLeft <= 1,
      atEnd: list.scrollLeft + list.clientWidth >= list.scrollWidth - 1,
    });
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, [updateEdges, children]);

  function scroll(direction: 1 | -1) {
    const list = listRef.current;
    list?.scrollBy({ left: direction * list.clientWidth * 0.8, behavior: 'smooth' });
  }

  const fits = edges.atStart && edges.atEnd;

  return (
    <div className="mt-3">
      {(title || !fits) && (
        <div className="mb-2 flex items-center justify-between gap-3">
          <span className="text-sm font-medium text-slate-500">{title}</span>
          {!fits && (
            <div className="flex gap-1">
              <ArrowButton label="Ver las anteriores" disabled={edges.atStart} onClick={() => scroll(-1)}>
                ←
              </ArrowButton>
              <ArrowButton label="Ver las siguientes" disabled={edges.atEnd} onClick={() => scroll(1)}>
                →
              </ArrowButton>
            </div>
          )}
        </div>
      )}
      <ul
        ref={listRef}
        aria-label={label}
        onScroll={updateEdges}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
      >
        {children}
      </ul>
    </div>
  );
}

export function CarouselCard({ children }: { children: ReactNode }) {
  return (
    <li className="flex w-72 shrink-0 snap-start flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      {children}
    </li>
  );
}

function ArrowButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-8 items-center justify-center rounded-full border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30"
    >
      {children}
    </button>
  );
}
