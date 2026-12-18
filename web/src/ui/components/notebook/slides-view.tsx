import { useEffect, useRef, useState } from 'react';
import type { NotebookContents } from '../../../domain/notebook';
import { gsap, useGsap } from '../../motion';
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from '../icons';
import { JumpToButton } from '../jump-to-button';

// Tiempo por diapositiva al reproducir: lo justo para leerla con calma
const SECONDS_PER_SLIDE = 9;
const GLOWS = [
  ['var(--color-acento-600)', 'var(--color-acento-800)'],
  ['var(--color-lima-300)', 'var(--color-lima-500)'],
  ['var(--color-acento-800)', 'var(--color-acento-400)'],
  ['var(--color-lima-400)', 'var(--color-acento-600)'],
  ['var(--color-acento-400)', 'var(--color-lima-300)'],
] as const;

interface SlidesViewProps {
  title: string;
  content: NotebookContents['presentacion'];
  onJumpTo: (seconds: number) => void;
}

export function SlidesView({ title, content, onJumpTo }: SlidesViewProps) {
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const slides = content.diapositivas;
  const slide = slides[position];
  const [glowA, glowB] = GLOWS[position % GLOWS.length] ?? GLOWS[0];
  const last = slides.length - 1;

  useEffect(() => stageRef.current?.focus(), []);

  // Cada diapositiva entra por partes: el halo, el título y los puntos uno detrás de otro
  useGsap(
    stageRef,
    ({ reduced }) => {
      if (reduced) return;
      gsap
        .timeline()
        .fromTo('[data-glow]', { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.1, ease: 'expo.out' })
        .from('[data-slide-title]', { y: 34, opacity: 0, duration: 0.7, ease: 'power4.out' }, 0.1)
        .from('[data-slide-point]', { y: 18, opacity: 0, duration: 0.5, stagger: 0.14, ease: 'power3.out' }, 0.35);
    },
    [position],
  );

  // Al reproducir, la barra se llena y al acabar pasa a la siguiente
  useEffect(() => {
    if (!playing || !progressRef.current) return;
    const tween = gsap.fromTo(
      progressRef.current,
      { scaleX: 0 },
      {
        scaleX: 1,
        duration: SECONDS_PER_SLIDE,
        ease: 'none',
        onComplete: () => {
          if (position < last) setPosition(position + 1);
          else setPlaying(false);
        },
      },
    );
    return () => {
      tween.kill();
    };
  }, [playing, position, last]);

  const go = (next: number) => setPosition(Math.min(last, Math.max(0, next)));

  function toggleFullscreen() {
    const stage = stageRef.current;
    if (!stage) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.requestFullscreen?.();
  }

  if (!slide) return null;

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={stageRef}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight' || event.key === 'PageDown') go(position + 1);
          else if (event.key === 'ArrowLeft' || event.key === 'PageUp') go(position - 1);
          else if (event.key === ' ') {
            event.preventDefault();
            setPlaying(!playing);
          }
        }}
        aria-roledescription="presentación"
        aria-label={title}
        className="@container relative isolate flex aspect-video w-full flex-col justify-end overflow-hidden rounded-[2rem] bg-slate-950 p-[6%] text-white outline-none fullscreen:rounded-none"
      >
        <span
          data-glow
          aria-hidden="true"
          style={{ background: `radial-gradient(circle at 30% 40%, ${glowA}, transparent 60%), radial-gradient(circle at 75% 65%, ${glowB}, transparent 55%)` }}
          className="absolute -top-1/4 -right-1/4 -z-10 size-[95%] rounded-full opacity-90 blur-3xl"
        />
        <span aria-hidden="true" className="absolute top-[6%] left-[6%] text-sm font-bold text-white/60 tabular-nums">
          {position + 1} / {slides.length}
        </span>

        <div key={position} className="max-w-[80%]" aria-live="polite">
          <h3
            data-slide-title
            className="font-display text-[clamp(1.5rem,5.2cqw,4.5rem)] leading-[1.02] font-bold text-balance"
          >
            {slide.titulo}
          </h3>
          {slide.puntos.length > 0 && (
            <ul className="mt-[3%] space-y-2">
              {slide.puntos.map((point) => (
                <li data-slide-point key={point} className="flex gap-3 text-[clamp(1rem,2.3cqw,1.9rem)] leading-snug text-white/90">
                  <span aria-hidden="true" className="mt-[0.55em] h-[3px] w-5 shrink-0 rounded-full" style={{ background: glowB }} />
                  {point}
                </li>
              ))}
            </ul>
          )}
        </div>

        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-white/10">
          <span
            ref={progressRef}
            className="block h-full origin-left bg-spectrum"
            style={{ transform: playing ? undefined : `scaleX(${slides.length > 1 ? position / last : 1})` }}
          />
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => go(position - 1)}
            disabled={position === 0}
            aria-label="Diapositiva anterior"
            className="flex size-11 items-center justify-center rounded-full bg-white ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!playing && position === last) setPosition(0);
              setPlaying(!playing);
            }}
            className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 font-semibold text-white hover:bg-slate-800"
          >
            {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
            {playing ? 'Pausar' : 'Reproducir'}
          </button>
          <button
            type="button"
            onClick={() => go(position + 1)}
            disabled={position === last}
            aria-label="Diapositiva siguiente"
            className="flex size-11 items-center justify-center rounded-full bg-white ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronRightIcon />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <JumpToButton minute={slide.minuto} onJumpTo={onJumpTo} />
          <button
            type="button"
            onClick={toggleFullscreen}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
          >
            Pantalla completa
          </button>
        </div>
      </div>

      <ol className="flex gap-1.5" aria-label="Diapositivas">
        {slides.map((item, index) => (
          <li key={index} className="flex-1">
            <button
              type="button"
              onClick={() => go(index)}
              aria-label={`Diapositiva ${index + 1}: ${item.titulo}`}
              aria-current={index === position ? 'step' : undefined}
              className={`block h-2 w-full rounded-full transition-colors ${index === position ? 'bg-acento-600' : index < position ? 'bg-acento-600/35' : 'bg-slate-200 hover:bg-slate-300'}`}
            />
          </li>
        ))}
      </ol>
    </div>
  );
}
