import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { STUDIO_KINDS, type NotebookItem, type StudioKind } from '../../../domain/notebook';
import { errorMessage } from '../../errors';
import { gsap, useGsap } from '../../motion';
import { useServices } from '../../services';
import { PlusIcon, TrashIcon } from '../icons';
import { InfoBadge, KIND_INFO, MINDMAP_INFO, timeAgo, type KindInfo } from './studio-kinds';
import type { Mindmap, NotebookItems } from './use-notebook';

interface StudioPanelProps {
  meetingId: string;
  notebook: NotebookItems;
  mindmap: Mindmap;
  /** El tema principal del mapa mental, si ya está hecho. */
  mindmapTitle: string | null;
  /** El mapa mental sale del resumen: sin resumen no se puede crear. */
  canCreateMindmap: boolean;
  onOpen: (item: NotebookItem) => void;
  /** Abre el mapa mental, y antes lo crea si no existe. */
  onOpenMindmap: () => void;
}

export function StudioPanel({
  meetingId,
  notebook,
  mindmap,
  mindmapTitle,
  canCreateMindmap,
  onOpen,
  onOpenMindmap,
}: StudioPanelProps) {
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
    // Con sitio, más columnas
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="px-5 pt-4 pb-3">
        <h2 className="font-display text-xl font-semibold">Studio</h2>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        <div className="grid auto-rows-fr grid-cols-2 gap-2 @xl:grid-cols-3 @4xl:grid-cols-4">
          <StudioTile
            info={MINDMAP_INFO}
            busy={mindmap.creating}
            disabled={!canCreateMindmap}
            disabledReason="Se puede crear cuando esté el resumen"
            onClick={onOpenMindmap}
          />
          {STUDIO_KINDS.map((kind) => (
            <StudioTile
              key={kind}
              info={KIND_INFO[kind]}
              busy={generating.includes(kind)}
              onClick={() => void handleCreate(kind)}
            />
          ))}
        </div>

        {[error, mindmap.error].filter(Boolean).map((message) => (
          <p key={message} role="alert" className="mt-3 rounded-2xl bg-alerta-50 p-3 text-sm text-alerta-900 ring-1 ring-alerta-200">
            {message}
          </p>
        ))}

        <ul className="mt-5 grid gap-1.5 border-t border-slate-200 pt-4 @3xl:grid-cols-2 @3xl:gap-x-4">
          {[...(mindmap.creating ? [MINDMAP_INFO] : []), ...generating.map((kind) => KIND_INFO[kind])].map((info) => (
            <li key={`creando-${info.label}`}>
              <div
                style={{ '--radiant-fill': 'var(--color-slate-50)' } as CSSProperties}
                className="radiant-border flex items-center gap-3 rounded-2xl px-3 py-2.5"
              >
                <InfoBadge info={info} />
                <span className="text-sm font-semibold text-slate-700">{info.creating}…</span>
              </div>
            </li>
          ))}
          {mindmapTitle && !mindmap.creating && (
            <li>
              <button
                type="button"
                onClick={onOpenMindmap}
                className="flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-slate-100"
              >
                <InfoBadge info={MINDMAP_INFO} />
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm leading-snug font-semibold text-slate-900">{mindmapTitle}</span>
                  <span className="mt-0.5 block text-xs text-slate-500">{MINDMAP_INFO.label}</span>
                </span>
              </button>
            </li>
          )}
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
                className="absolute top-2 right-1.5 rounded-full p-1.5 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-alerta-50 hover:text-alerta-700 focus-visible:opacity-100"
              >
                <TrashIcon className="size-4" />
              </button>
            </li>
          ))}
          {items === null && <li className="px-3 text-sm text-slate-500 @3xl:col-span-2">Cargando el cuaderno…</li>}
          {items?.length === 0 && generating.length === 0 && !mindmapTitle && !mindmap.creating && (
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

interface StudioTileProps {
  info: KindInfo;
  busy: boolean;
  disabled?: boolean;
  /** Por qué todavía no se puede crear; se ve al pasar el ratón. */
  disabledReason?: string;
  onClick: () => void;
}

function StudioTile({ info, busy, disabled = false, disabledReason, onClick }: StudioTileProps) {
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
      disabled={busy || disabled}
      onClick={onClick}
      title={disabled ? disabledReason : undefined}
      className={`${TILE} ${
        busy
          ? 'radiant-border cursor-progress'
          : 'bg-white ring-1 ring-slate-200 hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-55'
      }`}
    >
      <info.Icon aria-hidden="true" className="size-5 shrink-0" style={{ color: info.text ?? info.color }} />
      <span className="min-w-0 leading-tight">{info.label}</span>
    </button>
  );
}

// Todos iguales: lo único que distingue a cada material es su icono, en su color
const TILE =
  'flex min-w-0 items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold text-slate-800 transition @2xl:gap-3 @2xl:px-4 @2xl:py-3';

export function KindBadge({ kind }: { kind: NotebookItem['kind'] }) {
  return <InfoBadge info={KIND_INFO[kind]} />;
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
        className="w-full rounded-xl bg-white px-3 py-2 text-sm font-semibold ring-1 ring-slate-200 outline-none focus:ring-2 focus:ring-acento-400"
      />
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={4}
        autoFocus
        placeholder="Lo que quieras recordar de esta reunión"
        aria-label="Texto de la nota"
        className="w-full resize-y rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-200 outline-none focus:ring-2 focus:ring-acento-400"
      />
      {error && <p className="text-sm text-alerta-700">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-200">
          Cancelar
        </button>
        <button
          type="submit"
          disabled={saving || !text.trim()}
          className="rounded-full bg-acento-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-acento-700 disabled:opacity-50"
        >
          {saving ? 'Guardando…' : 'Guardar nota'}
        </button>
      </div>
    </form>
  );
}
