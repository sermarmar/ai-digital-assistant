import { useCallback, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { MeetingDetail, Transcript } from '../../../domain/meeting';
import { suggestedQuestions, type NotebookItem } from '../../../domain/notebook';
import { prefersReducedMotion } from '../../motion';
import { useServices } from '../../services';
import { ChatIcon, ChevronLeftIcon, SourceIcon, StudioIcon, SummaryIcon, TextBiggerIcon, TextSmallerIcon } from '../icons';
import { ChatPanel, QuestionComposer } from './chat-panel';
import { SourcePanel, type TranscriptFocus } from './source-panel';
import { StudioPanel } from './studio-panel';
import { StudioViewer } from './studio-viewer';
import { useMeetingChat, useNotebookItems } from './use-notebook';
import { Voiceprint } from './voiceprint';

type Tab = 'fuente' | 'resumen' | 'chat' | 'studio';

const TABS: { tab: Tab; label: string; Icon: typeof SourceIcon }[] = [
  { tab: 'fuente', label: 'Fuente', Icon: SourceIcon },
  { tab: 'resumen', label: 'Resumen', Icon: SummaryIcon },
  { tab: 'chat', label: 'Conversar', Icon: ChatIcon },
  { tab: 'studio', label: 'Studio', Icon: StudioIcon },
];

interface MeetingNotebookProps {
  meeting: MeetingDetail & { transcript: Transcript };
  /** El resumen de la reunión (titular, tareas, decisiones, esquema...), con los minutos que llevan a la fuente. */
  renderSummary: (onJumpTo: (seconds: number) => void) => ReactNode;
}

// El cuaderno de la reunión, a la manera de Gemini Notebook, en cuatro pestañas: la fuente
// (la transcripción), el resumen, la conversación con la IA y Studio.
// Las cuatro están siempre montadas y solo se ve una: al volver a una pestaña sigue donde se dejó.
export function MeetingNotebook({ meeting, renderSummary }: MeetingNotebookProps) {
  const { adjustTextSize } = useServices();
  const [tab, setTab] = useState<Tab>('resumen');
  // La pestaña desde la que se saltó a la fuente, para ofrecer la vuelta
  const [returnTab, setReturnTab] = useState<Tab | null>(null);
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const [focus, setFocus] = useState<TranscriptFocus | null>(null);
  const [openItem, setOpenItem] = useState<NotebookItem | null>(null);
  const [textScale, setTextScale] = useState(() => adjustTextSize.current());

  const chat = useMeetingChat(meeting.id);
  const notebook = useNotebookItems(meeting.id);
  const suggestions = useMemo(() => suggestedQuestions(meeting.summary), [meeting.summary]);

  const show = useCallback((next: Tab) => {
    setTab(next);
    setReturnTab(null);
  }, []);

  const jumpTo = useCallback((seconds: number) => {
    setFocus((previous) => ({ seconds, requestId: (previous?.requestId ?? 0) + 1 }));
    if (tabRef.current !== 'fuente') setReturnTab(tabRef.current);
    setTab('fuente');
  }, []);

  const askFromSummary = (question: string) => {
    show('chat');
    void chat.ask(question);
  };

  const showMindmap = () => {
    show('resumen');
    window.requestAnimationFrame(() =>
      document
        .getElementById('mapa-mental')
        ?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }),
    );
  };

  function handleDelete(item: NotebookItem) {
    if (!window.confirm(`¿Eliminar «${item.title}» del cuaderno? No se puede deshacer.`)) return;
    setOpenItem(null);
    void notebook.remove(item.id);
  }

  const returnLabel = TABS.find((entry) => entry.tab === returnTab)?.label;
  const backButton = returnTab && returnLabel && (
    <button
      type="button"
      onClick={() => show(returnTab)}
      className="inline-flex items-center gap-1 rounded-full bg-indigo-600 py-1.5 pr-4 pl-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
    >
      <ChevronLeftIcon className="size-4" />
      Volver a {returnLabel}
    </button>
  );

  return (
    <div style={{ '--text-scale': textScale } as CSSProperties} className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-6 pt-2 pb-6">
        <Voiceprint
          segments={meeting.transcript.segments}
          durationSeconds={meeting.durationSeconds}
          moments={meeting.summary?.momentosClave ?? []}
          focusSeconds={focus?.seconds ?? null}
          onJumpTo={jumpTo}
        />
      </div>

      <div className="flex min-h-[32rem] flex-1 flex-col px-3 pb-3 sm:px-6">
        <div className="mx-auto mb-3 flex w-full max-w-[66rem] items-center gap-2">
          <div role="tablist" aria-label="Partes del cuaderno" className="flex flex-1 gap-1 rounded-full bg-slate-200/70 p-1">
            {TABS.map(({ tab: value, label, Icon }) => (
              <button
                key={value}
                id={`pestana-${value}`}
                type="button"
                role="tab"
                aria-selected={tab === value}
                aria-controls={`panel-${value}`}
                onClick={() => show(value)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-2 py-2 text-sm font-semibold transition ${
                  tab === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="size-4 max-[440px]:hidden" />
                {label}
              </button>
            ))}
          </div>
          <TextSizeControl
            canShrink={adjustTextSize.canShrink(textScale)}
            canGrow={adjustTextSize.canGrow(textScale)}
            onChange={(step) => setTextScale(adjustTextSize.execute(step))}
          />
        </div>

        {/* Las pestañas ocupan la misma celda: las ocultas siguen ahí, sin verse ni recibir el foco */}
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">
          <TabPanel tab="fuente" active={tab}>
            <div className={`mx-auto w-full max-w-[66rem] ${PANEL}`}>
              <SourcePanel
                transcript={meeting.transcript}
                summary={meeting.summary}
                focus={focus}
                tools={backButton}
              />
            </div>
          </TabPanel>

          <TabPanel tab="resumen" active={tab}>
            <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-6">
              <div className="mx-auto max-w-[52rem] space-y-5">{renderSummary(jumpTo)}</div>
            </div>
            <div className="mx-auto w-full max-w-[52rem] px-1 pt-2 pb-1">
              <QuestionComposer
                busy={chat.pending !== null}
                onAsk={askFromSummary}
                placeholder="Pregunta lo que quieras sobre la reunión…"
              />
            </div>
          </TabPanel>

          <TabPanel tab="chat" active={tab}>
            <ChatPanel
              meetingId={meeting.id}
              chat={chat}
              suggestions={suggestions}
              onJumpTo={jumpTo}
              onNoteSaved={notebook.add}
            />
          </TabPanel>

          <TabPanel tab="studio" active={tab}>
            <div className={`mx-auto w-full max-w-[66rem] ${PANEL}`}>
              <StudioPanel
                meetingId={meeting.id}
                notebook={notebook}
                hasDiagram={meeting.status === 'listo' && meeting.diagram !== null}
                onOpen={setOpenItem}
                onShowMindmap={showMindmap}
              />
            </div>
          </TabPanel>
        </div>
      </div>

      <StudioViewer
        item={openItem}
        meetingTitle={meeting.title}
        meetingDate={meeting.createdAt}
        onClose={() => setOpenItem(null)}
        onDelete={handleDelete}
        onJumpTo={jumpTo}
      />
    </div>
  );
}

const PANEL =
  'flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-sm shadow-indigo-950/[0.04] ring-1 ring-slate-200/80';

function TabPanel({ tab, active, children }: { tab: Tab; active: Tab; children: ReactNode }) {
  const visible = tab === active;
  return (
    <section
      id={`panel-${tab}`}
      role="tabpanel"
      aria-labelledby={`pestana-${tab}`}
      inert={!visible}
      className={`flex min-h-0 flex-col [grid-area:1/1] ${visible ? '' : 'invisible'}`}
    >
      {children}
    </section>
  );
}

function TextSizeControl({
  canShrink,
  canGrow,
  onChange,
}: {
  canShrink: boolean;
  canGrow: boolean;
  onChange: (step: 1 | -1) => void;
}) {
  return (
    <div role="group" aria-label="Tamaño del texto" className="flex shrink-0 items-center rounded-full bg-slate-100 p-0.5 ring-1 ring-slate-200">
      <button
        type="button"
        disabled={!canShrink}
        onClick={() => onChange(-1)}
        aria-label="Texto más pequeño"
        title="Texto más pequeño"
        className="rounded-full p-1.5 text-slate-700 hover:bg-white disabled:opacity-35"
      >
        <TextSmallerIcon className="size-4" />
      </button>
      <button
        type="button"
        disabled={!canGrow}
        onClick={() => onChange(1)}
        aria-label="Texto más grande"
        title="Texto más grande"
        className="rounded-full p-1.5 text-slate-700 hover:bg-white disabled:opacity-35"
      >
        <TextBiggerIcon className="size-5" />
      </button>
    </div>
  );
}
