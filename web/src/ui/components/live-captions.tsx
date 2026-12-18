import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { LiveCaptions } from '../../application/use-cases/follow-live-captions';
import { gsap, useGsap } from '../motion';
import { useServices } from '../services';
import { ChevronDownIcon } from './icons';
import { TextSizeControl } from './text-size-control';

// La franja que fluye arriba mientras se escucha, en lima (el color de la voz): empieza y acaba en el mismo tono para que el bucle no se note
const SPECTRUM_FLOW: CSSProperties = {
  backgroundImage:
    'linear-gradient(90deg, var(--color-lima-300), var(--color-lima-500), var(--color-lima-200), var(--color-lima-400), var(--color-lima-300))',
  backgroundSize: '200% 100%',
};

// Subtítulos en directo mientras se graba, para seguir la reunión leyendo. Las últimas frases, en
// grande; lo que todavía se está diciendo (puede corregirse) va resaltado con el marcador.
export function LiveCaptionsBox({ captions }: { captions: LiveCaptions }) {
  const { adjustTextSize } = useServices();
  const [textScale, setTextScale] = useState(() => adjustTextSize.current());
  const [following, setFollowing] = useState(true);
  const rootRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { lines, problem, lagging, finished } = captions;
  const live = !finished;
  const newestId = lines.at(-1)?.id;

  // Baja con cada frase nueva, salvo que quien lee haya subido a repasar algo
  useLayoutEffect(() => {
    const box = scrollRef.current;
    if (box && following) box.scrollTop = box.scrollHeight;
  }, [lines, following, textScale]);

  useGsap(
    rootRef,
    ({ reduced }) => {
      if (reduced || !live) return;
      gsap.fromTo(
        '[data-spectrum]',
        { backgroundPosition: '0% 50%' },
        { backgroundPosition: '200% 50%', duration: 7, ease: 'none', repeat: -1 },
      );
    },
    [live],
  );

  // Cada línea nueva sube un poco al aparecer
  useGsap(
    rootRef,
    ({ reduced }) => {
      if (reduced || newestId === undefined) return;
      gsap.from('[data-newest]', { y: 14, opacity: 0, duration: 0.5, ease: 'power3.out' });
    },
    [newestId],
  );

  const handleScroll = () => {
    const box = scrollRef.current;
    if (box) setFollowing(box.scrollHeight - box.scrollTop - box.clientHeight < 32);
  };

  return (
    <section
      ref={rootRef}
      aria-label={live ? 'Subtítulos en directo' : 'Subtítulos de la grabación'}
      style={{ '--text-scale': textScale } as CSSProperties}
      className="overflow-hidden rounded-[1.75rem] bg-slate-950 text-white shadow-lg shadow-acento-950/25 ring-1 ring-white/10"
    >
      <div data-spectrum aria-hidden="true" className="h-1.5" style={SPECTRUM_FLOW} />

      <div className="flex items-center justify-between gap-3 px-5 pt-4 sm:px-7">
        <h4 className="flex items-center gap-2.5 font-display text-lg font-semibold">
          {live && (
            <span aria-hidden="true" className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-lima-300 opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-lima-300" />
            </span>
          )}
          {live ? 'Subtítulos en directo' : 'Subtítulos de la grabación'}
        </h4>
        <TextSizeControl
          canShrink={adjustTextSize.canShrink(textScale)}
          canGrow={adjustTextSize.canGrow(textScale)}
          onChange={(step) => setTextScale(adjustTextSize.execute(step))}
        />
      </div>

      <div className="relative">
        {/* Para quien lee en pantalla; un lector de pantalla no necesita oír lo que ya suena */}
        <div
          ref={scrollRef}
          role="log"
          aria-live="off"
          onScroll={handleScroll}
          className="text-reading h-[clamp(13rem,42vh,26rem)] overflow-y-auto px-5 pt-3 pb-6 sm:px-7"
        >
          {lines.length === 0 ? (
            <p className="text-[1.25em] text-white/65">
              {live
                ? 'Escuchando… Lo que se diga aparecerá aquí a los pocos segundos.'
                : 'No se ha entendido nada que poner en los subtítulos.'}
            </p>
          ) : (
            <div className="space-y-[0.45em] text-[1.45em] leading-[1.45]">
              {lines.map((line, index) => (
                <p
                  key={line.id}
                  data-newest={line.id === newestId || undefined}
                  className={index >= lines.length - 2 ? 'text-white' : 'text-white/60'}
                >
                  {line.confirmed}
                  {line.confirmed && line.pending ? ' ' : null}
                  {line.pending && (
                    <mark className="rounded-md bg-marcador px-1 text-slate-950 box-decoration-clone">
                      {line.pending}
                    </mark>
                  )}
                </p>
              ))}
            </div>
          )}
        </div>
        {!following && (
          <button
            type="button"
            onClick={() => setFollowing(true)}
            className="absolute right-5 bottom-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg hover:bg-slate-100"
          >
            <ChevronDownIcon className="size-4" />
            Ir a lo último
          </button>
        )}
      </div>

      <div className="space-y-1 border-t border-white/10 px-5 py-3 text-sm sm:px-7">
        {problem && <p className="font-semibold text-lima-300">{problem}</p>}
        {!problem && lagging && (
          <p className="font-semibold text-lima-300">Van con algo de retraso: el ordenador está ocupado transcribiendo.</p>
        )}
        <p className="text-white/60">
          {live && <>Lo <mark className="rounded bg-marcador px-1 text-slate-950">resaltado</mark> se está transcribiendo y puede cambiar. </>}
          Son orientativos y no se guardan: la transcripción de la reunión se hace al terminar, con el audio completo.
        </p>
      </div>
    </section>
  );
}
