import { useEffect, useRef, useState } from 'react';
import type { NotebookContents } from '../../../domain/notebook';
import { gsap, prefersReducedMotion } from '../../motion';
import { ChevronLeftIcon, ChevronRightIcon, ShuffleIcon } from '../icons';
import { JumpToButton } from '../jump-to-button';

interface FlashcardsViewProps {
  content: NotebookContents['fichas'];
  onJumpTo: (seconds: number) => void;
}

// Una tarjeta cada vez: se le da la vuelta con un clic (o Espacio) y se pasa con las flechas
export function FlashcardsView({ content, onJumpTo }: FlashcardsViewProps) {
  const [order, setOrder] = useState(() => content.fichas.map((_, index) => index));
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const card = content.fichas[order[position] ?? 0];
  const total = order.length;

  useEffect(() => rootRef.current?.focus(), []);

  useEffect(() => {
    if (!innerRef.current) return;
    const tween = gsap.to(innerRef.current, {
      rotateY: flipped ? 180 : 0,
      duration: prefersReducedMotion() ? 0 : 0.7,
      ease: 'back.out(1.4)',
    });
    return () => {
      tween.kill();
    };
  }, [flipped]);

  function go(next: number) {
    if (next < 0 || next >= total || !cardRef.current) return;
    const direction = next > position ? 1 : -1;
    const reduced = prefersReducedMotion();
    gsap
      .timeline()
      .to(cardRef.current, { x: -60 * direction, rotate: -3 * direction, opacity: 0, duration: reduced ? 0 : 0.18, ease: 'power2.in' })
      .add(() => {
        setFlipped(false);
        if (innerRef.current) gsap.set(innerRef.current, { rotateY: 0 });
        setPosition(next);
      })
      .fromTo(
        cardRef.current,
        { x: 60 * direction, rotate: 3 * direction, opacity: 0 },
        { x: 0, rotate: 0, opacity: 1, duration: reduced ? 0 : 0.35, ease: 'power3.out' },
      );
  }

  function shuffle() {
    const shuffled = [...order];
    for (let index = shuffled.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[other]] = [shuffled[other] ?? 0, shuffled[index] ?? 0];
    }
    setOrder(shuffled);
    setFlipped(false);
    setPosition(0);
  }

  if (!card) return null;

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') go(position + 1);
        else if (event.key === 'ArrowLeft') go(position - 1);
        else if ((event.key === ' ' || event.key === 'Enter') && event.target === rootRef.current) {
          event.preventDefault();
          setFlipped(!flipped);
        }
      }}
      className="flex flex-col items-center outline-none"
    >
      <div className="mb-4 flex w-full max-w-xl items-center gap-3 text-sm font-semibold text-slate-600">
        <span className="tabular-nums">
          {position + 1} de {total}
        </span>
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
          <span
            className="block h-full rounded-full bg-lima-500 transition-[width] duration-500 ease-[var(--ease-radiant)]"
            style={{ width: `${((position + 1) / total) * 100}%` }}
          />
        </span>
        <button
          type="button"
          onClick={shuffle}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 hover:bg-slate-100"
        >
          <ShuffleIcon className="size-4" />
          Barajar
        </button>
      </div>

      <div ref={cardRef} className="w-full max-w-xl perspective-[1600px]">
        <div
          ref={innerRef}
          role="button"
          tabIndex={0}
          aria-label={flipped ? `Respuesta: ${card.reverso}. Pulsa para ver la pregunta` : `Pregunta: ${card.anverso}. Pulsa para ver la respuesta`}
          onClick={() => setFlipped(!flipped)}
          onKeyDown={(event) => {
            if (event.key === ' ' || event.key === 'Enter') {
              event.preventDefault();
              setFlipped(!flipped);
            }
          }}
          className="relative grid aspect-[3/2] w-full cursor-pointer transform-3d"
        >
          <div className="absolute inset-0 flex flex-col justify-between rounded-[2rem] bg-gradient-to-br from-lima-200 via-lima-300 to-lima-400 p-7 shadow-xl shadow-lima-800/20 backface-hidden sm:p-9">
            <span className="text-sm font-bold text-slate-900/60">Pregunta</span>
            <p className="font-display text-[clamp(1.4rem,3.4vw,2.2rem)] leading-tight font-semibold text-balance text-slate-950">
              {card.anverso}
            </p>
            <span className="text-sm font-semibold text-slate-900/60">Pulsa para darle la vuelta</span>
          </div>
          <div className="absolute inset-0 flex rotate-y-180 flex-col justify-between rounded-[2rem] bg-white p-7 shadow-xl shadow-acento-900/10 ring-1 ring-slate-200 backface-hidden sm:p-9">
            <span className="text-sm font-bold text-lima-800">Respuesta</span>
            <p className="text-[clamp(1.1rem,2.4vw,1.45rem)] leading-snug text-pretty text-slate-900">{card.reverso}</p>
            <span onClick={(event) => event.stopPropagation()}>
              <JumpToButton minute={card.minuto} onJumpTo={onJumpTo} />
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          disabled={position === 0}
          onClick={() => go(position - 1)}
          aria-label="Tarjeta anterior"
          className="flex size-12 items-center justify-center rounded-full bg-white ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-40"
        >
          <ChevronLeftIcon />
        </button>
        <button
          type="button"
          onClick={() => setFlipped(!flipped)}
          className="rounded-full bg-slate-900 px-6 py-3 font-semibold text-white hover:bg-slate-800"
        >
          {flipped ? 'Ver la pregunta' : 'Ver la respuesta'}
        </button>
        <button
          type="button"
          disabled={position === total - 1}
          onClick={() => go(position + 1)}
          aria-label="Tarjeta siguiente"
          className="flex size-12 items-center justify-center rounded-full bg-white ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-40"
        >
          <ChevronRightIcon />
        </button>
      </div>
      <p className="mt-3 text-xs text-slate-500">Con el teclado: flechas para pasar, Espacio para darle la vuelta.</p>
    </div>
  );
}
