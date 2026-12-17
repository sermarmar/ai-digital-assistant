import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatClock } from '../../../application/format';
import type { KeyMoment, TranscriptSegment } from '../../../domain/meeting';
import { parseTimestamp } from '../../../domain/timestamp';
import { voiceprint, type VoiceBar } from '../../../domain/voiceprint';
import { gsap, useElementWidth, useGsap } from '../../motion';

const HEIGHT = 76;
const GAP = 3;

interface VoiceprintProps {
  segments: TranscriptSegment[];
  durationSeconds: number | null;
  moments: KeyMoment[];
  /** El momento al que se ha saltado por última vez, para marcarlo. */
  focusSeconds: number | null;
  onJumpTo: (seconds: number) => void;
}

// La huella de voz: cuánto se habló a lo largo de la reunión, con los colores del espectro.
// Se pulsa (o se recorre con las flechas y Enter) para ir a ese momento de la transcripción.
export function Voiceprint({ segments, durationSeconds, moments, focusSeconds, onJumpTo }: VoiceprintProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(rootRef);
  // useId puede llevar caracteres que no valen dentro de url(#...)
  const gradientId = `voz${useId().replace(/[^\w-]/g, '')}`;
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const maxBars = width > 0 ? Math.max(24, Math.floor(width / 9)) : 0;
  const bars = useMemo(() => voiceprint(segments, durationSeconds, maxBars), [segments, durationSeconds, maxBars]);
  const total = bars.at(-1)?.endSeconds ?? 0;
  const step = bars.length > 0 ? width / bars.length : 0;

  const markers = useMemo(
    () =>
      moments
        .map((moment) => ({ ...moment, seconds: parseTimestamp(moment.minuto) }))
        .filter((moment): moment is KeyMoment & { seconds: number } => moment.seconds !== null && moment.seconds <= total),
    [moments, total],
  );

  // La única animación que no pide nadie: al abrir la reunión, la voz se levanta en una ola
  useGsap(
    rootRef,
    ({ reduced }) => {
      if (reduced || bars.length === 0 || width === 0) return;
      gsap.from('[data-bar]', {
        scaleY: 0.04,
        transformOrigin: '50% 50%',
        duration: 1.1,
        ease: 'expo.out',
        stagger: { amount: 0.9, from: 'start' },
      });
      gsap.from('[data-glow]', { opacity: 0, duration: 1.6, delay: 0.5, ease: 'power2.out' });
      gsap.from('[data-moment]', { scale: 0, opacity: 0, duration: 0.5, delay: 0.9, stagger: 0.06, ease: 'back.out(3)' });
    },
    [bars.length > 0, width > 0],
  );

  if (segments.length === 0) return <div ref={rootRef} />;

  const indexAt = (clientX: number): number => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect || bars.length === 0) return 0;
    return Math.min(bars.length - 1, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * bars.length)));
  };
  const jumpToBar = (index: number) => {
    const bar = bars[index];
    if (bar) onJumpTo(bar.startSeconds);
  };

  const handlePointerMove = (event: PointerEvent) => setHoverIndex(indexAt(event.clientX));
  const handleKeyDown = (event: KeyboardEvent) => {
    const current = hoverIndex ?? 0;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const delta = (event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? 10 : 1);
      setHoverIndex(Math.min(bars.length - 1, Math.max(0, current + delta)));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      jumpToBar(current);
    }
  };

  const hovered = hoverIndex === null ? null : bars[hoverIndex];
  const focusX = focusSeconds !== null && total > 0 ? (Math.min(focusSeconds, total) / total) * width : null;

  return (
    <div
      ref={rootRef}
      role="slider"
      tabIndex={0}
      aria-label="Huella de voz de la reunión. Flechas para moverte, Enter para ir a ese momento de la transcripción"
      aria-valuemin={0}
      aria-valuemax={Math.round(total)}
      aria-valuenow={Math.round(hovered?.startSeconds ?? 0)}
      aria-valuetext={hovered ? `Minuto ${formatClock(hovered.startSeconds)}` : 'Inicio'}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHoverIndex(null)}
      onClick={(event) => jumpToBar(indexAt(event.clientX))}
      onKeyDown={handleKeyDown}
      onBlur={() => setHoverIndex(null)}
      className="relative h-[76px] w-full cursor-pointer touch-none select-none"
    >
      {width > 0 && (
        <>
          <Bars id={`${gradientId}-glow`} bars={bars} step={step} width={width} className="absolute inset-0 blur-xl saturate-150" glow />
          <Bars id={gradientId} bars={bars} step={step} width={width} className="relative" />
        </>
      )}

      {markers.map((moment) => (
        <span
          key={`${moment.minuto}-${moment.texto}`}
          data-moment
          title={`${formatClock(moment.seconds)}: ${moment.texto}`}
          style={{ left: `${(moment.seconds / total) * 100}%` }}
          className="absolute -top-1.5 size-3 -translate-x-1/2 rounded-full border-2 border-white bg-slate-900 shadow"
        />
      ))}

      {focusX !== null && (
        <span
          aria-hidden="true"
          style={{ left: focusX }}
          className="absolute inset-y-[-6px] w-[3px] -translate-x-1/2 rounded-full bg-slate-900 transition-[left] duration-500 ease-[var(--ease-radiant)]"
        />
      )}

      {hovered && hoverIndex !== null && (
        <span
          aria-hidden="true"
          style={{ left: (hoverIndex + 0.5) * step }}
          className="pointer-events-none absolute -bottom-7 -translate-x-1/2 rounded-full bg-slate-900 px-2 py-0.5 text-xs font-bold text-white tabular-nums"
        >
          {formatClock(hovered.startSeconds)}
        </span>
      )}
    </div>
  );
}

interface BarsProps {
  id: string;
  bars: VoiceBar[];
  step: number;
  width: number;
  className: string;
  glow?: boolean;
}

function Bars({ id, bars, step, width, className, glow = false }: BarsProps) {
  const barWidth = Math.max(2, step - GAP);
  return (
    <svg
      aria-hidden="true"
      data-glow={glow || undefined}
      width={width}
      height={HEIGHT}
      viewBox={`0 0 ${width} ${HEIGHT}`}
      className={`${className} ${glow ? 'opacity-50' : ''}`}
    >
      <defs>
        <linearGradient id={id} x1="0" x2={width} y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--color-coral)' }} />
          <stop offset="24%" style={{ stopColor: 'var(--color-sol)' }} />
          <stop offset="50%" style={{ stopColor: 'var(--color-magenta)' }} />
          <stop offset="76%" style={{ stopColor: 'var(--color-violeta)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-cielo)' }} />
        </linearGradient>
      </defs>
      {bars.map((bar, index) => {
        // Los silencios se ven como una línea fina, no como un hueco
        const height = Math.max(4, bar.intensity * (HEIGHT - 8));
        return (
          <rect
            key={index}
            data-bar={glow ? undefined : true}
            x={index * step + (step - barWidth) / 2}
            y={(HEIGHT - height) / 2}
            width={barWidth}
            height={height}
            rx={barWidth / 2}
            fill={`url(#${id})`}
          />
        );
      })}
    </svg>
  );
}
