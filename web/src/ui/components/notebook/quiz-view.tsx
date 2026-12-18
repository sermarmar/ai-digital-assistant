import { useRef, useState, type ReactNode } from 'react';
import type { NotebookContents } from '../../../domain/notebook';
import { gsap, prefersReducedMotion, useGsap } from '../../motion';
import { CheckIcon, CloseIcon, RestartIcon } from '../icons';
import { JumpToButton } from '../jump-to-button';

const SPARK_COLORS = ['var(--color-lima-300)', 'var(--color-acento-400)', 'var(--color-lima-500)', 'var(--color-acento-600)', 'var(--color-acento-800)'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

interface QuizViewProps {
  content: NotebookContents['cuestionario'];
  onJumpTo: (seconds: number) => void;
}

export function QuizView({ content, onJumpTo }: QuizViewProps) {
  const [position, setPosition] = useState(0);
  const [chosen, setChosen] = useState<(number | null)[]>(() => content.preguntas.map(() => null));
  const [finished, setFinished] = useState(false);
  const optionsRef = useRef<HTMLOListElement>(null);
  const total = content.preguntas.length;
  const question = content.preguntas[position];
  const answer = chosen[position] ?? null;
  const score = chosen.filter((choice, index) => choice === content.preguntas[index]?.correcta).length;

  function choose(option: number) {
    if (answer !== null || !question) return;
    setChosen((previous) => previous.map((value, index) => (index === position ? option : value)));
    const button = optionsRef.current?.querySelector<HTMLElement>(`[data-option="${option}"]`);
    if (!button || prefersReducedMotion()) return;
    if (option === question.correcta) burst(button);
    else gsap.fromTo(button, { x: -8 }, { x: 0, duration: 0.5, ease: 'elastic.out(1.2, 0.25)' });
  }

  function restart() {
    setChosen(content.preguntas.map(() => null));
    setPosition(0);
    setFinished(false);
  }

  if (finished) {
    return (
      <QuizResult score={score} total={total} onRestart={restart}>
        <ul className="mt-8 w-full max-w-xl space-y-2 text-left">
          {content.preguntas.map((item, index) => {
            const right = chosen[index] === item.correcta;
            return (
              <li key={index} className="flex items-start gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
                <span
                  className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${
                    right ? 'bg-lima-100 text-lima-800' : 'bg-alerta-100 text-alerta-700'
                  }`}
                >
                  {right ? <CheckIcon className="size-4" /> : <CloseIcon className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-slate-900">{item.pregunta}</span>
                  {!right && (
                    <span className="mt-1 block text-sm text-slate-600">
                      La buena: {item.opciones[item.correcta]}
                    </span>
                  )}
                </span>
                <JumpToButton minute={item.minuto} onJumpTo={onJumpTo} />
              </li>
            );
          })}
        </ul>
      </QuizResult>
    );
  }

  if (!question) return null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col">
      <div className="mb-6 flex items-center gap-1.5" aria-label={`Pregunta ${position + 1} de ${total}`}>
        {content.preguntas.map((item, index) => {
          const state = chosen[index];
          return (
            <span
              key={index}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                state === null || state === undefined
                  ? index === position
                    ? 'bg-acento-800/50'
                    : 'bg-slate-200'
                  : state === item.correcta
                    ? 'bg-lima-400'
                    : 'bg-alerta-400'
              }`}
            />
          );
        })}
      </div>

      <p className="text-sm font-bold text-acento-800">
        Pregunta {position + 1} de {total}
      </p>
      <h3 className="mt-2 font-display text-[clamp(1.35rem,3vw,1.9rem)] leading-tight font-semibold text-balance">
        {question.pregunta}
      </h3>

      <ol ref={optionsRef} className="mt-6 space-y-2.5">
        {question.opciones.map((option, index) => {
          const isRight = index === question.correcta;
          const isChosen = index === answer;
          const revealed = answer !== null;
          return (
            <li key={index}>
              <button
                type="button"
                data-option={index}
                disabled={revealed}
                onClick={() => choose(index)}
                className={`relative flex w-full items-center gap-3 rounded-2xl p-3.5 text-left transition ${
                  revealed && isRight
                    ? 'bg-lima-50 ring-2 ring-lima-400'
                    : revealed && isChosen
                      ? 'bg-alerta-50 ring-2 ring-alerta-400'
                      : revealed
                        ? 'bg-white opacity-60 ring-1 ring-slate-200'
                        : 'bg-white ring-1 ring-slate-200 hover:-translate-y-0.5 hover:ring-acento-800/60 hover:shadow-md'
                }`}
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${
                    revealed && isRight
                      ? 'bg-lima-400 text-slate-950'
                      : revealed && isChosen
                        ? 'bg-alerta-500 text-white'
                        : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {revealed && isRight ? <CheckIcon className="size-4" /> : revealed && isChosen ? <CloseIcon className="size-4" /> : LETTERS[index]}
                </span>
                <span className="text-slate-900">{option}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {answer !== null && (
        <div role="status" className="mt-5 rounded-2xl bg-slate-100 p-4">
          <p className="font-bold text-slate-900">{answer === question.correcta ? '¡Correcto!' : 'No es esa.'}</p>
          <p className="mt-1 text-slate-700">{question.explicacion}</p>
          <div className="mt-2">
            <JumpToButton minute={question.minuto} onJumpTo={onJumpTo} />
          </div>
        </div>
      )}

      <div className="mt-6 flex justify-between gap-3">
        <button
          type="button"
          disabled={position === 0}
          onClick={() => setPosition(position - 1)}
          className="rounded-full px-4 py-2.5 font-semibold text-slate-600 hover:bg-slate-100 disabled:invisible"
        >
          Anterior
        </button>
        <button
          type="button"
          disabled={answer === null}
          onClick={() => (position === total - 1 ? setFinished(true) : setPosition(position + 1))}
          className="rounded-full bg-slate-900 px-6 py-2.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-30"
        >
          {position === total - 1 ? 'Ver el resultado' : 'Siguiente'}
        </button>
      </div>
    </div>
  );
}

function QuizResult({
  score,
  total,
  onRestart,
  children,
}: {
  score: number;
  total: number;
  onRestart: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  // El anillo se llena y la cifra sube hasta la nota
  useGsap(
    ref,
    ({ reduced }) => {
      const counter = { value: 0 };
      gsap.to(counter, {
        value: score,
        duration: reduced ? 0 : 1.2,
        ease: 'power2.out',
        onUpdate: () => setShown(Math.round(counter.value)),
      });
      gsap.fromTo(
        '[data-ring]',
        { strokeDashoffset: circumference },
        { strokeDashoffset: circumference * (1 - score / Math.max(total, 1)), duration: reduced ? 0 : 1.4, ease: 'expo.out' },
      );
    },
    [score, total],
  );

  const message =
    score === total ? 'Te has enterado de todo.' : score >= total * 0.6 ? 'Lo principal lo tienes.' : 'Merece la pena repasar la transcripción.';

  return (
    <div ref={ref} className="flex flex-col items-center text-center">
      <svg viewBox="0 0 140 140" className="size-44" aria-hidden="true">
        <defs>
          <linearGradient id="anillo-cuestionario" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--color-acento-400)' }} />
            <stop offset="50%" style={{ stopColor: 'var(--color-acento-600)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--color-acento-800)' }} />
          </linearGradient>
        </defs>
        <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--color-slate-200)" strokeWidth="12" />
        <circle
          data-ring
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="url(#anillo-cuestionario)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          transform="rotate(-90 70 70)"
        />
        <text x="70" y="80" textAnchor="middle" className="fill-slate-900 font-display text-[34px] font-bold">
          {shown}/{total}
        </text>
      </svg>
      <p className="mt-2 font-display text-2xl font-semibold">{message}</p>
      <button
        type="button"
        onClick={onRestart}
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 font-semibold text-white hover:bg-slate-800"
      >
        <RestartIcon className="size-4" />
        Repetir el cuestionario
      </button>
      {children}
    </div>
  );
}

// Unas chispas del espectro que salen de la respuesta correcta
function burst(origin: HTMLElement) {
  const rect = origin.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `position:fixed;left:${rect.left + rect.width / 2}px;top:${rect.top + rect.height / 2}px;pointer-events:none;z-index:60`;
  // Dentro del <dialog> abierto, para que quede por encima del fondo
  (origin.closest('dialog') ?? document.body).appendChild(layer);

  const sparks = Array.from({ length: 14 }, (_, index) => {
    const spark = document.createElement('span');
    spark.style.cssText = `position:absolute;width:9px;height:9px;border-radius:9999px;background:${SPARK_COLORS[index % SPARK_COLORS.length]}`;
    layer.appendChild(spark);
    return spark;
  });
  gsap.fromTo(origin, { scale: 1 }, { scale: 1.025, duration: 0.15, yoyo: true, repeat: 1, ease: 'power1.out' });
  gsap
    .timeline({ onComplete: () => layer.remove() })
    .to(sparks, {
      x: () => gsap.utils.random(-rect.width * 0.55, rect.width * 0.55),
      y: () => gsap.utils.random(-90, 50),
      scale: () => gsap.utils.random(0.6, 1.4),
      duration: 0.7,
      ease: 'expo.out',
    })
    .to(sparks, { opacity: 0, duration: 0.35 }, '-=0.3');
}
