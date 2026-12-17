import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { STUDIO_KINDS, type NotebookItem, type StudioKind } from '../../../domain/notebook';
import { errorMessage } from '../../errors';
import { gsap, useGsap } from '../../motion';
import { useServices } from '../../services';
import { MindmapIcon, PlusIcon, TrashIcon } from '../icons';
import { KIND_INFO, timeAgo } from './studio-kinds';
import type { NotebookItems } from './use-notebook';

interface StudioPanelProps {
  meetingId: string;
  notebook: NotebookItems;
  hasDiagram: boolean;
  onOpen: (item: NotebookItem) => void;
  onShowMindmap: () => void;
}

export function StudioPanel({ meetingId, notebook, hasDiagram, onOpen, onShowMindmap }: StudioPanelProps) {
  const { items, generating, error, create, remove } = notebook;
  const [writingNote, setWritingNote] = useState(false);

  async function handleCreate(kind: StudioKind) {
    const item = await create(kind);
    if (item) onOpen(item);
  }

  function handleDelete(item: NotebookItem) {
    if (window.confirm(`¿Eliminar «${item.title}» del cuaderno? No se puede deshacer.`)) void remove(item.id);
  }

  return (
    // Con sitio, más columnas y cada botón explica qué es
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="px-5 pt-4 pb-3">
        <h2 className="font-display text-xl font-semibold">Studio</h2>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        <div className="grid grid-cols-2 gap-2 @xl:grid-cols-3 @4xl:grid-cols-4">
          {STUDIO_KINDS.map((kind) => (
            <StudioTile
              key={kind}
              kind={kind}
              busy={generating.includes(kind)}
              onClick={() => void handleCreate(kind)}
            />
          ))}
          {hasDiagram && (
            <button
              type="button"
              onClick={onShowMindmap}
              title="El esquema de la reunión, en el resumen"
              style={{ '--tile': 'var(--color-menta)' } as CSSProperties}
              className={`${TILE} bg-[color-mix(in_oklab,var(--tile)_9%,white)] ring-1 ring-[color-mix(in_oklab,var(--tile)_25%,white)] hover:-translate-y-0.5 hover:shadow-md`}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                <MindmapIcon className="size-[18px]" />
              </span>
              <TileText label="Mapa mental" hint="El esquema de la reunión, en el resumen" />
            </button>
          )}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          La IA lo escribe a partir de la transcripción y se guarda en el cuaderno de esta reunión.
        </p>

        {error && (
          <p role="alert" className="mt-3 rounded-2xl bg-rose-50 p-3 text-sm text-rose-900 ring-1 ring-rose-200">
            {error}
          </p>
        )}

        <ul className="mt-5 grid gap-1.5 border-t border-slate-200 pt-4 @3xl:grid-cols-2 @3xl:gap-x-4">
          {generating.map((kind) => (
            <li key={`creando-${kind}`}>
              <div
                style={{ '--radiant-fill': 'var(--color-slate-50)' } as CSSProperties}
                className="radiant-border flex items-center gap-3 rounded-2xl px-3 py-2.5"
              >
                <KindBadge kind={kind} />
                <span className="text-sm font-semibold text-slate-700">{KIND_INFO[kind].creating}…</span>
              </div>
            </li>
          ))}
          {items?.map((item) => (
            <li key={item.id} className="group relative">
              <button
                type="button"
                onClick={() => onOpen(item)}
                className="flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 pr-10 text-left transition hover:bg-slate-100"
              >
                <KindBadge kind={item.kind} />
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm leading-snug font-semibold text-slate-900">{item.title}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">
                    {KIND_INFO[item.kind].label}, {timeAgo(item.createdAt)}
                  </span>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Eliminar «${item.title}»`}
                onClick={() => handleDelete(item)}
                className="absolute top-2 right-1.5 rounded-full p-1.5 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-700 focus-visible:opacity-100"
              >
                <TrashIcon className="size-4" />
              </button>
            </li>
          ))}
          {items === null && <li className="px-3 text-sm text-slate-500 @3xl:col-span-2">Cargando el cuaderno…</li>}
          {items?.length === 0 && generating.length === 0 && (
            <li className="px-1 text-sm text-slate-500 @3xl:col-span-2">
              Todavía no has creado nada. Empieza por la presentación: cuenta la reunión en un par de minutos de
              lectura.
            </li>
          )}
        </ul>

        {writingNote ? (
          <NoteForm
            meetingId={meetingId}
            onSaved={(note) => {
              notebook.add(note);
              setWritingNote(false);
              onOpen(note);
            }}
            onCancel={() => setWritingNote(false)}
          />
        ) : (
          <button
            type="button"
            onClick={() => setWritingNote(true)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
          >
            <PlusIcon className="size-4" />
            Escribir una nota
          </button>
        )}
      </div>
    </div>
  );
}

function StudioTile({ kind, busy, onClick }: { kind: StudioKind; busy: boolean; onClick: () => void }) {
  const info = KIND_INFO[kind];
  const ref = useRef<HTMLButtonElement>(null);

  // Al pulsar, el botón responde con un pequeño latido
  useGsap(
    ref,
    ({ reduced }) => {
      if (!busy || reduced || !ref.current) return;
      gsap.fromTo(ref.current, { scale: 0.94 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.45)' });
    },
    [busy],
  );

  return (
    <button
      ref={ref}
      type="button"
      disabled={busy}
      onClick={onClick}
      title={info.hint}
      style={{ '--tile': info.color, '--radiant-fill': `color-mix(in oklab, ${info.color} 9%, white)` } as CSSProperties}
      className={`${TILE} disabled:cursor-progress ${
        busy
          ? 'radiant-border'
          : 'bg-[color-mix(in_oklab,var(--tile)_9%,white)] ring-1 ring-[color-mix(in_oklab,var(--tile)_25%,white)] hover:-translate-y-0.5 hover:shadow-md hover:shadow-[color-mix(in_oklab,var(--tile)_25%,transparent)]'
      }`}
    >
      <span
        style={{ color: info.ink, background: info.badge ?? info.color }}
        className="flex size-8 shrink-0 items-center justify-center rounded-xl"
      >
        <info.Icon className="size-[18px]" />
      </span>
      <TileText label={info.label} hint={info.hint} />
    </button>
  );
}

const TILE =
  'flex min-w-0 items-center gap-2 rounded-2xl p-2 text-left text-sm font-semibold text-slate-800 transition @2xl:items-start @2xl:gap-3 @2xl:p-3';

// La explicación se lee siempre con lector de pantalla y se ve cuando hay sitio
function TileText({ label, hint }: { label: string; hint: string }) {
  return (
    <span className="min-w-0 leading-tight">
      {label}
      <span className="sr-only">. </span>
      <span className="sr-only @2xl:not-sr-only @2xl:mt-1 @2xl:block @2xl:text-xs @2xl:leading-snug @2xl:font-normal @2xl:text-slate-500">
        {hint}
      </span>
    </span>
  );
}

export function KindBadge({ kind }: { kind: NotebookItem['kind'] }) {
  const info = KIND_INFO[kind];
  return (
    <span
      aria-hidden="true"
      style={{ background: info.badge ?? info.color, color: info.ink }}
      className="flex size-8 shrink-0 items-center justify-center rounded-xl"
    >
      <info.Icon className="size-[18px]" />
    </span>
  );
}

function NoteForm({
  meetingId,
  onSaved,
  onCancel,
}: {
  meetingId: string;
  onSaved: (note: NotebookItem) => void;
  onCancel: () => void;
}) {
  const { saveNote } = useServices();
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await saveNote.execute(meetingId, title, text));
    } catch (saveError) {
      setError(errorMessage(saveError));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="mt-3 space-y-2 rounded-2xl bg-slate-100 p-3">
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Título (opcional)"
        aria-label="Título de la nota"
        className="w-full rounded-xl bg-white px-3 py-2 text-sm font-semibold ring-1 ring-slate-200 outline-none focus:ring-2 focus:ring-indigo-400"
      />
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={4}
        autoFocus
        placeholder="Lo que quieras recordar de esta reunión"
        aria-label="Texto de la nota"
        className="w-full resize-y rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200 outline-none focus:ring-2 focus:ring-indigo-400"
      />
      {error && <p className="text-sm text-rose-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-200">
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving || !text.trim()}
          className="rounded-full bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {saving ? 'Guardando…' : 'Guardar nota'}
        </button>
      </div>
    </form>
  );
}
