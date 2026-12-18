import { useRef, useState, type ComponentType, type CSSProperties, type SVGProps } from 'react';
import { formatDate } from '../../../application/format';
import type { InfographicIcon, NotebookContents } from '../../../domain/notebook';
import { errorMessage } from '../../errors';
import { gsap, useGsap } from '../../motion';
import { useServices } from '../../services';
import {
  ArrowRightIcon,
  CalendarIcon,
  DecisionIcon,
  DownloadIcon,
  FaqIcon,
  IdeaIcon,
  MoneyIcon,
  PersonIcon,
  RiskIcon,
  SystemIcon,
  TargetIcon,
  TasksIcon,
} from '../icons';
import { JumpToButton } from '../jump-to-button';

const ICONS: Record<InfographicIcon, ComponentType<SVGProps<SVGSVGElement>>> = {
  decision: DecisionIcon,
  tarea: TasksIcon,
  riesgo: RiskIcon,
  idea: IdeaIcon,
  fecha: CalendarIcon,
  persona: PersonIcon,
  sistema: SystemIcon,
  objetivo: TargetIcon,
  pregunta: FaqIcon,
  dinero: MoneyIcon,
};

// Cada cifra y cada bloque toma un tono de la paleta, por orden. Sobre los claros, el icono va en tinta.
interface Hue {
  color: string;
  ink: string;
}

const HUES: [Hue, ...Hue[]] = [
  { color: 'var(--color-acento-600)', ink: 'white' },
  { color: 'var(--color-lima-300)', ink: 'var(--color-slate-950)' },
  { color: 'var(--color-acento-800)', ink: 'white' },
  { color: 'var(--color-lima-500)', ink: 'var(--color-slate-950)' },
  { color: 'var(--color-slate-900)', ink: 'var(--color-lima-300)' },
  { color: 'var(--color-acento-300)', ink: 'var(--color-slate-950)' },
];
const hue = (index: number): Hue => HUES[index % HUES.length] ?? HUES[0];

interface InfographicViewProps {
  title: string;
  meetingTitle: string;
  meetingDate: Date;
  content: NotebookContents['infografia'];
  onJumpTo: (seconds: number) => void;
}

// La reunión en una página: título y la idea principal, las cifras en grande, las ideas clave
// con su dibujo, el plan paso a paso, una frase dicha tal cual y el siguiente paso.
// Se puede descargar como imagen tal como se ve.
export function InfographicView({ title, meetingTitle, meetingDate, content, onJumpTo }: InfographicViewProps) {
  const { exportImage } = useServices();
  const posterRef = useRef<HTMLElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const cifras = content.cifras.slice(0, 4);
  const bloques = content.bloques.slice(0, 6);
  const pasos = content.pasos.slice(0, 5);

  // Se monta por capas: la cabecera se enciende, las cifras cuentan hasta su valor,
  // los bloques aparecen uno tras otro y la línea del plan se dibuja de izquierda a derecha
  useGsap(
    posterRef,
    ({ reduced }) => {
      if (reduced) return;
      const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } });
      timeline
        .from('[data-glow]', { scale: 0.6, opacity: 0, duration: 1.2, ease: 'expo.out' })
        .from('[data-head] > *', { y: 24, opacity: 0, duration: 0.7, stagger: 0.1 }, 0.1)
        .from('[data-figure]', { y: 18, opacity: 0, duration: 0.5, stagger: 0.08 }, 0.45)
        .from('[data-block]', { y: 22, opacity: 0, duration: 0.55, stagger: 0.07 }, 0.65)
        .from('[data-step-line]', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.9, ease: 'power2.inOut' }, 0.9)
        .from('[data-step-dot]', { scale: 0, duration: 0.45, stagger: 0.12, ease: 'back.out(2.5)' }, 1)
        .from('[data-closing]', { y: 16, opacity: 0, duration: 0.6 }, 1.1);

      // Las cifras que son solo un número cuentan desde cero
      posterRef.current?.querySelectorAll<HTMLElement>('[data-count]').forEach((element) => {
        const target = Number(element.dataset.count);
        const counter = { value: 0 };
        timeline.to(
          counter,
          {
            value: target,
            duration: 1.1,
            ease: 'power2.out',
            onUpdate: () => {
              element.textContent = String(Math.round(counter.value));
            },
          },
          0.5,
        );
      });
    },
    [content],
  );

  async function handleDownload() {
    if (!posterRef.current) return;
    setExporting(true);
    setExportError(null);
    try {
      await exportImage.execute(posterRef.current, `${title} infografía`);
    } catch (error) {
      setExportError(errorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="mx-auto max-w-[62rem]">
      <div className="mb-4 flex flex-wrap items-center justify-end gap-3">
        {exportError && <p className="text-sm text-alerta-700">{exportError}</p>}
        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleDownload()}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          <DownloadIcon className="size-4" />
          {exporting ? 'Preparando la imagen…' : 'Descargar como imagen'}
        </button>
      </div>

      <article
        ref={posterRef}
        aria-label={`Infografía: ${title}`}
        className="@container overflow-hidden rounded-[2rem] bg-white text-slate-900 shadow-xl shadow-acento-950/10 ring-1 ring-slate-200"
      >
        <header className="relative isolate overflow-hidden bg-slate-950 px-[6%] pt-10 pb-12 text-white">
          <span
            data-glow
            aria-hidden="true"
            className="absolute -top-1/2 -right-[10%] -z-10 size-[34rem] rounded-full bg-[radial-gradient(circle,var(--color-acento-800),transparent_65%)] opacity-80 blur-2xl"
          />
          <span
            data-glow
            aria-hidden="true"
            className="absolute -bottom-2/3 left-[20%] -z-10 size-[30rem] rounded-full bg-[radial-gradient(circle,var(--color-acento-600),transparent_65%)] opacity-90 blur-2xl"
          />
          <div data-head className="max-w-[44rem]">
            <p className="text-sm font-semibold text-white/65">
              {meetingTitle}, {formatDate(meetingDate)}
            </p>
            <h3 className="mt-3 font-display text-[clamp(2rem,4.6cqw,3.4rem)] leading-[1.02] font-bold text-balance">
              {title}
            </h3>
            <p className="mt-4 text-[1.15em] leading-snug text-pretty text-white/85">{content.subtitulo}</p>
          </div>
          <span aria-hidden="true" className="bg-spectrum absolute inset-x-0 bottom-0 h-1.5" />
        </header>

        {cifras.length > 0 && (
          <section
            aria-label="Las cifras"
            style={{ '--figures': cifras.length } as CSSProperties}
            // Si son impares, la última ocupa toda la fila para que no quede un hueco
            className="grid grid-cols-2 gap-px bg-slate-200 @3xl:grid-cols-[repeat(var(--figures),minmax(0,1fr))] [&>:last-child:nth-child(odd)]:col-span-2 @3xl:[&>:last-child:nth-child(odd)]:col-span-1"
          >
            {cifras.map((figure, index) => {
              const numeric = /^\d{1,4}$/.test(figure.valor.trim());
              return (
                <div key={`${figure.valor}-${index}`} data-figure className="flex flex-col bg-white px-6 pt-5 pb-6">
                  <span aria-hidden="true" className="mb-4 h-1.5 w-10 rounded-full" style={{ background: hue(index).color }} />
                  <span
                    data-count={numeric ? figure.valor.trim() : undefined}
                    className="font-display text-[clamp(2rem,5.4cqw,3.25rem)] leading-none font-bold text-slate-950 tabular-nums"
                  >
                    {figure.valor}
                  </span>
                  <span className="mt-2 text-[0.95em] leading-snug text-slate-600">{figure.etiqueta}</span>
                  <span data-export-ignore className="mt-3">
                    <JumpToButton minute={figure.minuto} onJumpTo={onJumpTo} />
                  </span>
                </div>
              );
            })}
          </section>
        )}

        <section aria-label="Las ideas clave" className="grid gap-4 px-[6%] py-10 @2xl:grid-cols-2 @4xl:grid-cols-3">
          {bloques.map((block, index) => {
            const Icon = ICONS[block.icono] ?? IdeaIcon;
            const { color, ink } = hue(index + cifras.length);
            return (
              <div
                key={`${block.titulo}-${index}`}
                data-block
                style={{ '--tone': color } as CSSProperties}
                className="relative rounded-3xl bg-[color-mix(in_oklab,var(--tone)_7%,white)] p-5 ring-1 ring-[color-mix(in_oklab,var(--tone)_22%,white)]"
              >
                <span
                  aria-hidden="true"
                  style={{ background: color, color: ink }}
                  className="flex size-11 items-center justify-center rounded-2xl shadow-md shadow-[color-mix(in_oklab,var(--tone)_35%,transparent)]"
                >
                  <Icon className="size-6" />
                </span>
                <h4 className="mt-4 font-display text-[1.3em] leading-tight font-semibold text-slate-950">
                  {block.titulo}
                </h4>
                <p className="mt-1.5 leading-snug text-slate-700">{block.texto}</p>
                <span data-export-ignore className="mt-3 block">
                  <JumpToButton minute={block.minuto} onJumpTo={onJumpTo} />
                </span>
              </div>
            );
          })}
        </section>

        {pasos.length > 0 && (
          <section className="bg-slate-50 px-[6%] py-10">
            <h4 className="font-display text-[1.45em] font-semibold text-slate-950">Paso a paso</h4>
            {/* Con sitio, en fila y unidos por una línea; si no, uno debajo de otro */}
            <ol
              style={{ '--steps': pasos.length } as CSSProperties}
              className="relative mt-6 grid gap-5 @3xl:grid-cols-[repeat(var(--steps),minmax(0,1fr))] @3xl:gap-4"
            >
              <span
                data-step-line
                aria-hidden="true"
                className="bg-spectrum absolute top-5 right-[calc(50%/var(--steps))] left-[calc(50%/var(--steps))] hidden h-1 rounded-full @3xl:block"
              />
              {pasos.map((step, index) => (
                <li
                  key={`${step.titulo}-${index}`}
                  className="relative flex items-start gap-4 @3xl:flex-col @3xl:items-center @3xl:gap-0 @3xl:text-center"
                >
                  <span
                    data-step-dot
                    className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-white font-display text-lg font-bold text-slate-950 shadow-md ring-4"
                    style={{ '--tw-ring-color': hue(index).color } as CSSProperties}
                  >
                    {index + 1}
                  </span>
                  <span className="flex flex-col @3xl:mt-3">
                    <span className="leading-tight font-semibold text-slate-950">{step.titulo}</span>
                    {step.detalle && <span className="mt-1 text-[0.9em] leading-snug text-slate-600">{step.detalle}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {content.cita && (
          <figure data-closing className="px-[6%] py-10">
            <span aria-hidden="true" className="block font-display text-7xl leading-[0.6] font-bold text-acento-800">
              “
            </span>
            <blockquote className="mt-2 max-w-[46rem] font-display text-[clamp(1.35rem,2.8cqw,1.9rem)] leading-snug font-medium text-slate-950">
              <span className="box-decoration-clone bg-[linear-gradient(transparent_55%,var(--color-marcador)_55%)] px-1">
                {content.cita.texto}
              </span>
            </blockquote>
            <figcaption className="mt-3 flex items-center gap-2 text-sm text-slate-500">
              Dicho en la reunión
              <span data-export-ignore>
                <JumpToButton minute={content.cita.minuto} onJumpTo={onJumpTo} />
              </span>
            </figcaption>
          </figure>
        )}

        <footer data-closing className="relative flex items-center gap-4 bg-slate-950 px-[6%] pt-8 pb-7 text-white">
          <span aria-hidden="true" className="bg-spectrum absolute inset-x-0 top-0 h-1.5" />
          <span className="bg-spectrum flex size-12 shrink-0 items-center justify-center rounded-full shadow-lg shadow-acento-800/30">
            <ArrowRightIcon className="size-6" />
          </span>
          <div>
            <p className="text-sm font-bold text-white/70">Siguiente paso</p>
            <p className="font-display text-[clamp(1.15rem,2.4cqw,1.5rem)] leading-snug font-semibold">{content.conclusion}</p>
          </div>
        </footer>
      </article>
    </div>
  );
}
