import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { formatDate } from '../../../application/format';
import type { NotebookContents, NotebookItem } from '../../../domain/notebook';
import { gsap, useGsap } from '../../motion';
import { CheckIcon, ChevronDownIcon, CloseIcon, SearchIcon, TrashIcon } from '../icons';
import { JumpToButton } from '../jump-to-button';
import { FlashcardsView } from './flashcards-view';
import { InfographicView } from './infographic-view';
import { QuizView } from './quiz-view';
import { RichText } from './rich-text';
import { SlidesView } from './slides-view';
import { KIND_INFO } from './studio-kinds';
import { KindBadge } from './studio-panel';

interface StudioViewerProps {
  item: NotebookItem | null;
  /** La reunión, para la cabecera de la infografía. */
  meetingTitle: string;
  meetingDate: Date;
  onClose: () => void;
  onDelete: (item: NotebookItem) => void;
  /** Cierra el visor y lleva a ese momento de la transcripción. */
  onJumpTo: (seconds: number) => void;
}

export function StudioViewer({ item, meetingTitle, meetingDate, onClose, onDelete, onJumpTo }: StudioViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (item && !dialog.open) dialog.showModal();
    if (!item && dialog.open) dialog.close();
  }, [item]);

  useGsap(
    panelRef,
    ({ reduced }) => {
      if (!item || reduced || !panelRef.current) return;
      gsap.from(panelRef.current, { y: 36, scale: 0.97, opacity: 0, duration: 0.6, ease: 'expo.out' });
      gsap.from('[data-viewer-body] > *', { y: 14, opacity: 0, duration: 0.5, delay: 0.12, stagger: 0.05, ease: 'power3.out' });
    },
    [item?.id],
  );

  const jump = (seconds: number) => {
    onClose();
    onJumpTo(seconds);
  };

  const info = item ? KIND_INFO[item.kind] : null;
  const wide = item?.kind === 'presentacion' || item?.kind === 'infografia';

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      aria-label={item ? `${info?.label}: ${item.title}` : undefined}
      className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm sm:m-auto sm:h-fit sm:max-h-[min(92vh,62rem)] sm:w-[min(94vw,var(--viewer-width))] sm:p-0"
      style={{ '--viewer-width': wide ? '68rem' : '52rem' } as CSSProperties}
    >
      {item && info && (
        <div
          ref={panelRef}
          className="flex h-full flex-col overflow-hidden bg-slate-50 sm:h-auto sm:max-h-[min(92vh,62rem)] sm:rounded-[2rem] sm:shadow-2xl sm:shadow-acento-950/30"
        >
          <header className="flex items-start gap-3 border-b border-slate-200 bg-white px-5 py-4 sm:px-7">
            <KindBadge kind={item.kind} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold" style={{ color: info.text ?? info.color }}>
                {info.label}
              </p>
              <h2 className="font-display text-2xl leading-tight font-semibold text-balance">{item.title}</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {formatDate(item.createdAt)}
                {item.model && `, escrito con ${item.model}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDelete(item)}
              aria-label="Eliminar del cuaderno"
              className="rounded-full p-2 text-slate-400 hover:bg-alerta-50 hover:text-alerta-700"
            >
              <TrashIcon />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              autoFocus
              className="rounded-full bg-slate-100 p-2 text-slate-700 hover:bg-slate-200"
            >
              <CloseIcon />
            </button>
          </header>

          <div data-viewer-body className="text-reading min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-9 sm:py-8">
            <ItemBody item={item} meetingTitle={meetingTitle} meetingDate={meetingDate} onJumpTo={jump} />
          </div>
        </div>
      )}
    </dialog>
  );
}

interface ItemBodyProps {
  item: NotebookItem;
  meetingTitle: string;
  meetingDate: Date;
  onJumpTo: (seconds: number) => void;
}

function ItemBody({ item, meetingTitle, meetingDate, onJumpTo }: ItemBodyProps) {
  switch (item.kind) {
    case 'infografia':
      return (
        <InfographicView
          title={item.title}
          meetingTitle={meetingTitle}
          meetingDate={meetingDate}
          content={item.content}
          onJumpTo={onJumpTo}
        />
      );
    case 'presentacion':
      return <SlidesView title={item.title} content={item.content} onJumpTo={onJumpTo} />;
    case 'fichas':
      return <FlashcardsView content={item.content} onJumpTo={onJumpTo} />;
    case 'cuestionario':
      return <QuizView content={item.content} onJumpTo={onJumpTo} />;
    case 'informe':
      return <ReportView content={item.content} />;
    case 'faq':
      return <FaqView content={item.content} onJumpTo={onJumpTo} />;
    case 'glosario':
      return <GlossaryView content={item.content} onJumpTo={onJumpTo} />;
    case 'nota':
      return (
        <div className="mx-auto max-w-[42rem] text-slate-800">
          <RichText text={item.content.texto} citations={item.content.citas} onJumpTo={onJumpTo} />
        </div>
      );
  }
}

function ReportView({ content }: { content: NotebookContents['informe'] }) {
  return (
    <article className="mx-auto max-w-[42rem] text-slate-800">
      <p className="text-[1.15em] leading-relaxed text-slate-900">{content.introduccion}</p>
      {content.secciones.map((section) => (
        <section key={section.titulo} className="mt-8">
          <h3 className="font-display text-[1.45em] leading-tight font-semibold text-slate-950">{section.titulo}</h3>
          {section.parrafos.map((paragraph) => (
            <p key={paragraph} className="mt-3">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      {content.conclusiones.length > 0 && (
        <section className="mt-10 rounded-3xl bg-gradient-to-br from-acento-400/10 via-white to-acento-600/10 p-6 ring-1 ring-acento-400/25">
          <h3 className="font-display text-[1.3em] font-semibold text-slate-950">Lo que hay que recordar</h3>
          <ul className="mt-3 space-y-2.5">
            {content.conclusiones.map((conclusion) => (
              <li key={conclusion} className="flex gap-3">
                <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-acento-400 text-white">
                  <CheckIcon className="size-4" />
                </span>
                {conclusion}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function FaqView({ content, onJumpTo }: { content: NotebookContents['faq']; onJumpTo: (seconds: number) => void }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <ul className="mx-auto max-w-[44rem] space-y-2.5">
      {content.preguntas.map((faq, index) => {
        const isOpen = open === index;
        return (
          <li key={faq.pregunta} className={`rounded-3xl bg-white ring-1 transition ${isOpen ? 'ring-lima-700/50 shadow-md shadow-lima-700/10' : 'ring-slate-200'}`}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : index)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-slate-900"
            >
              {faq.pregunta}
              <ChevronDownIcon className={`size-5 shrink-0 text-lima-700 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            <div className={`grid transition-[grid-template-rows] duration-300 ease-[var(--ease-radiant)] ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="overflow-hidden">
                <div className="flex flex-col items-start gap-2 px-5 pb-5 text-slate-700">
                  <p>{faq.respuesta}</p>
                  <JumpToButton minute={faq.minuto} onJumpTo={onJumpTo} />
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function GlossaryView({ content, onJumpTo }: { content: NotebookContents['glosario']; onJumpTo: (seconds: number) => void }) {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const needle = fold(query.trim());
    const terms = content.terminos
      .filter((term) => !needle || fold(`${term.termino} ${term.definicion}`).includes(needle))
      .sort((a, b) => a.termino.localeCompare(b.termino, 'es'));
    const byLetter = new Map<string, typeof terms>();
    for (const term of terms) {
      const letter = fold(term.termino.charAt(0)).toUpperCase() || '#';
      byLetter.set(letter, [...(byLetter.get(letter) ?? []), term]);
    }
    return [...byLetter.entries()];
  }, [content.terminos, query]);

  return (
    <div className="mx-auto max-w-[44rem]">
      <label className="mb-6 flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-slate-500 ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-acento-400/60">
        <SearchIcon className="size-4" />
        <span className="sr-only">Buscar en el glosario</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar un término"
          className="min-w-0 flex-1 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400"
        />
      </label>
      {groups.length === 0 && <p className="text-slate-500">Ningún término coincide con «{query}».</p>}
      {groups.map(([letter, terms]) => (
        <section key={letter} className="mb-6 grid grid-cols-[2.5rem_1fr] gap-x-4">
          <span aria-hidden="true" className="font-display text-4xl leading-none font-bold text-acento-600">
            {letter}
          </span>
          <dl className="space-y-4">
            {terms.map((term) => (
              <div key={term.termino}>
                <dt className="flex flex-wrap items-center gap-2 font-bold text-slate-950">
                  {term.termino}
                  <JumpToButton minute={term.minuto} onJumpTo={onJumpTo} />
                </dt>
                <dd className="mt-1 text-slate-700">{term.definicion}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
