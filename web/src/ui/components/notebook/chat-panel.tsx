import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { plainText, type ChatMessage, type NotebookItem } from '../../../domain/notebook';
import { errorMessage } from '../../errors';
import { gsap, prefersReducedMotion, useGsap } from '../../motion';
import { useServices } from '../../services';
import { CheckIcon, CopyIcon, PinIcon, SendIcon, TrashIcon } from '../icons';
import { RichText } from './rich-text';
import type { MeetingChat } from './use-notebook';

interface ChatPanelProps {
  meetingId: string;
  chat: MeetingChat;
  suggestions: string[];
  onJumpTo: (seconds: number) => void;
  onNoteSaved: (note: NotebookItem) => void;
}

export function ChatPanel({ meetingId, chat, suggestions, onJumpTo, onNoteSaved }: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const { messages, pending, error, failedQuestion, ask, clear } = chat;
  // Las respuestas que ya estaban al abrir no se animan; solo las que llegan después
  const initialCount = useRef<number | null>(null);
  if (messages && initialCount.current === null) initialCount.current = messages.length;
  const count = messages?.length ?? 0;

  // Mientras piensa, se baja hasta el final. Cuando llega la respuesta, la pregunta queda arriba
  // para leer la respuesta desde el principio. Al abrir, se ve lo último sin animación.
  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
    const fresh = count > (initialCount.current ?? count);
    const lastQuestion = [...element.querySelectorAll<HTMLElement>('[data-question]')].at(-1);
    if (!pending && !error && fresh && lastQuestion) {
      element.scrollTo({ top: lastQuestion.offsetTop - 16, behavior });
    } else {
      element.scrollTo({ top: element.scrollHeight, behavior: fresh || pending ? behavior : 'auto' });
    }
  }, [count, pending, error]);

  // Las sugerencias que ya se han preguntado no se vuelven a ofrecer
  const asked = new Set(messages?.filter((message) => message.role === 'usuario').map((message) => message.text));
  const remaining = suggestions.filter((suggestion) => !asked.has(suggestion));

  useGsap(
    listRef,
    ({ reduced }) => {
      if (reduced || count <= (initialCount.current ?? count)) return;
      gsap.from('[data-fresh] [data-reveal] > *', {
        opacity: 0,
        y: 10,
        duration: 0.5,
        ease: 'power3.out',
        stagger: 0.07,
      });
    },
    [count],
  );

  const handleClear = () => {
    if (window.confirm('¿Borrar toda la conversación? Las notas que hayas guardado se quedan.')) void clear();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-y-auto px-5 sm:px-8">
        {messages === null ? (
          <p className="py-10 text-center text-sm text-slate-500">Cargando la conversación…</p>
        ) : messages.length === 0 && !pending ? (
          <EmptyChat suggestions={suggestions} onAsk={(question) => void ask(question)} />
        ) : (
          <div ref={listRef} className="text-reading mx-auto max-w-[44rem] space-y-7 py-6">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <TrashIcon className="size-4" />
                Borrar conversación
              </button>
            </div>
            {messages.map((message, index) =>
              message.role === 'usuario' ? (
                <Question key={message.id} text={message.text} />
              ) : (
                <Answer
                  key={message.id}
                  meetingId={meetingId}
                  answer={message}
                  question={messages[index - 1]?.text ?? ''}
                  fresh={index === messages.length - 1 && messages.length > (initialCount.current ?? messages.length)}
                  onJumpTo={onJumpTo}
                  onNoteSaved={onNoteSaved}
                />
              ),
            )}
            {pending && (
              <>
                <Question text={pending} />
                <Thinking />
              </>
            )}
            {error && (
              <div role="alert" className="rounded-2xl bg-alerta-50 p-4 text-sm text-alerta-900 ring-1 ring-alerta-200">
                <p>{error}</p>
                {failedQuestion && (
                  <button
                    type="button"
                    onClick={() => void ask(failedQuestion)}
                    className="mt-2 font-bold text-alerta-800 underline underline-offset-2"
                  >
                    Volver a preguntar
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-[46rem] px-4 pt-2 pb-4 sm:px-8">
        {messages !== null && messages.length > 0 && !pending && remaining.length > 0 && (
          <SuggestionChips suggestions={remaining} onAsk={(question) => void ask(question)} compact />
        )}
        <QuestionComposer busy={pending !== null} onAsk={(question) => void ask(question)} />
        <p className="mt-2 text-center text-xs text-slate-500">
          Las respuestas salen de la transcripción automática, que puede tener errores: comprueba las citas.
        </p>
      </div>
    </div>
  );
}

function EmptyChat({ suggestions, onAsk }: { suggestions: string[]; onAsk: (question: string) => void }) {
  return (
    <div className="mx-auto flex max-w-[36rem] flex-col items-start py-10">
      <span aria-hidden="true" className="bg-spectrum mb-5 h-1.5 w-16 rounded-full" />
      <h3 className="font-display text-3xl leading-tight font-semibold text-balance">
        Pregunta lo que no llegaste a oír
      </h3>
      <p className="mt-3 text-slate-600">
        Las respuestas salen de la transcripción y cada dato lleva un número. Pulsa el número para ver en qué momento se
        dijo.
      </p>
      <SuggestionChips suggestions={suggestions} onAsk={onAsk} />
    </div>
  );
}

export function SuggestionChips({
  suggestions,
  onAsk,
  compact = false,
}: {
  suggestions: string[];
  onAsk: (question: string) => void;
  compact?: boolean;
}) {
  return (
    <div className={compact ? '-mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1' : 'mt-6 flex flex-col gap-2 self-stretch'}>
      {suggestions.map((suggestion) => (
        <button
          key={suggestion}
          type="button"
          onClick={() => onAsk(suggestion)}
          className={`rounded-2xl bg-white text-left text-slate-800 ring-1 ring-slate-200 transition hover:bg-acento-50 hover:ring-acento-300 ${
            compact ? 'shrink-0 px-3 py-1.5 text-sm' : 'px-4 py-3'
          }`}
        >
          {suggestion}
        </button>
      ))}
    </div>
  );
}

function Question({ text }: { text: string }) {
  return (
    <div data-question className="flex justify-end">
      <p className="max-w-[85%] rounded-3xl rounded-br-lg bg-acento-600 px-4 py-2.5 whitespace-pre-line text-white">
        {text}
      </p>
    </div>
  );
}

interface AnswerProps {
  meetingId: string;
  answer: ChatMessage;
  question: string;
  fresh: boolean;
  onJumpTo: (seconds: number) => void;
  onNoteSaved: (note: NotebookItem) => void;
}

function Answer({ meetingId, answer, question, fresh, onJumpTo, onNoteSaved }: AnswerProps) {
  const { saveNote } = useServices();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setActionError(null);
    try {
      onNoteSaved(await saveNote.fromAnswer(meetingId, question, answer));
      setSaved(true);
    } catch (saveError) {
      setActionError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(plainText(answer.text));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionError('El navegador no ha dejado copiar el texto.');
    }
  }

  return (
    <article data-fresh={fresh || undefined} className="flex gap-3">
      <span aria-hidden="true" className="bg-spectrum mt-1.5 size-3 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1">
        <div data-reveal className="text-slate-800">
          <RichText text={answer.text} citations={answer.citations} onJumpTo={onJumpTo} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-1 text-sm">
          <button
            type="button"
            disabled={saving || saved}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-70 disabled:hover:bg-transparent"
          >
            {saved ? <CheckIcon className="size-4 text-lima-700" /> : <PinIcon className="size-4" />}
            {saved ? 'Guardada en Studio' : saving ? 'Guardando…' : 'Guardar en nota'}
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold text-slate-600 hover:bg-slate-100"
          >
            {copied ? <CheckIcon className="size-4 text-lima-700" /> : <CopyIcon className="size-4" />}
            {copied ? 'Copiada' : 'Copiar'}
          </button>
        </div>
        {actionError && <p className="mt-2 text-sm text-alerta-700">{actionError}</p>}
      </div>
    </article>
  );
}

// Mientras la IA lee la transcripción, tres puntos del espectro que laten
function Thinking() {
  const ref = useRef<HTMLDivElement>(null);
  useGsap(
    ref,
    ({ reduced }) => {
      if (reduced) return;
      gsap.to('[data-dot]', {
        y: -6,
        scale: 1.25,
        duration: 0.45,
        ease: 'sine.inOut',
        stagger: { each: 0.15, repeat: -1, yoyo: true },
      });
    },
    [],
  );
  return (
    <div ref={ref} role="status" className="flex items-center gap-3 text-slate-500">
      <span className="flex gap-1.5" aria-hidden="true">
        <span data-dot className="size-2.5 rounded-full bg-acento-400" />
        <span data-dot className="size-2.5 rounded-full bg-acento-600" />
        <span data-dot className="size-2.5 rounded-full bg-acento-800" />
      </span>
      <span className="text-sm">Leyendo la transcripción…</span>
    </div>
  );
}

interface QuestionComposerProps {
  busy: boolean;
  onAsk: (question: string) => void;
  placeholder?: string;
}

// La caja para preguntar: Enter envía y Mayúsculas + Enter salta de línea
export function QuestionComposer({ busy, onAsk, placeholder = 'Pregunta sobre la reunión…' }: QuestionComposerProps) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();

  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, 180)}px`;
    // La barra de desplazamiento solo cuando el texto ya no cabe (si no, Windows pinta sus flechas)
    element.style.overflowY = element.scrollHeight > 180 ? 'auto' : 'hidden';
  }, [text]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!text.trim() || busy) return;
    onAsk(text);
    setText('');
  }

  return (
    <form
      onSubmit={submit}
      className="flex items-end gap-2 rounded-[1.75rem] bg-white p-2 pl-5 shadow-lg shadow-acento-900/5 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-acento-400"
    >
      <label className="sr-only" htmlFor={inputId}>
        Pregunta sobre la reunión
      </label>
      <textarea
        id={inputId}
        ref={textareaRef}
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) submit(event);
        }}
        placeholder={placeholder}
        className="max-h-44 min-h-7 flex-1 resize-none self-center overflow-hidden bg-transparent py-1.5 text-slate-900 outline-none placeholder:text-slate-400"
      />
      <button
        type="submit"
        disabled={!text.trim() || busy}
        aria-label="Enviar pregunta"
        className="bg-spectrum flex size-11 shrink-0 items-center justify-center rounded-full text-white shadow-md shadow-acento-800/30 transition hover:scale-105 disabled:bg-none disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:hover:scale-100"
      >
        <SendIcon className="size-5" strokeWidth={2.4} />
      </button>
    </form>
  );
}
