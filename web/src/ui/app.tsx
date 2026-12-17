import { useCallback, useState } from 'react';
import { ChevronLeftIcon, PlusIcon, SidebarIcon, TasksIcon } from './components/icons';
import { MeetingList } from './components/meeting-list';
import { MeetingPage } from './components/meeting-page';
import { NewMeetingPage } from './components/new-meeting-page';
import { PendingTasksLink } from './components/pending-tasks-link';
import { PendingTasksPage } from './components/pending-tasks-page';
import { goTo, useRoute } from './routing';

const LOCKED_HINT = 'Termina la grabación antes de cambiar de pantalla';

export function App() {
  const route = useRoute();
  const [refreshKey, setRefreshKey] = useState(0);
  const [recording, setRecording] = useState(false);
  // En pantallas estrechas la barra empieza plegada, para dejar sitio al cuaderno
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 1100px)').matches);
  const refreshMeetings = useCallback(() => setRefreshKey((key) => key + 1), []);

  return (
    <div className="flex h-screen">
      {collapsed ? (
        <aside className="flex w-16 shrink-0 flex-col items-center gap-2 border-r border-indigo-100 bg-indigo-50/60 py-4">
          <BrandMark />
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Mostrar la barra lateral"
            title="Mostrar la barra lateral"
            className="mt-3 rounded-xl p-2.5 text-slate-600 hover:bg-white"
          >
            <SidebarIcon />
          </button>
          <button
            type="button"
            disabled={recording}
            onClick={() => goTo({ page: 'new' })}
            aria-label="Nueva reunión"
            title={recording ? LOCKED_HINT : 'Nueva reunión'}
            className="bg-spectrum rounded-xl p-2.5 text-white shadow-md shadow-magenta/25 disabled:opacity-50"
          >
            <PlusIcon />
          </button>
          <button
            type="button"
            disabled={recording}
            onClick={() => goTo({ page: 'pending' })}
            aria-label="Tareas pendientes"
            title={recording ? LOCKED_HINT : 'Tareas pendientes'}
            className={`rounded-xl p-2.5 disabled:opacity-50 ${route.page === 'pending' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:bg-white'}`}
          >
            <TasksIcon />
          </button>
        </aside>
      ) : (
        <aside className="flex w-72 shrink-0 flex-col border-r border-indigo-100 bg-indigo-50/60">
          <div className="flex items-center gap-3 px-4 pt-5 pb-5">
            <BrandMark />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-lg leading-tight font-semibold text-slate-950">Asistente de reuniones</h1>
              <p className="text-xs text-slate-500">Lo que se dijo, por escrito</p>
            </div>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Plegar la barra lateral"
              title="Plegar la barra lateral"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-white hover:text-slate-800"
            >
              <ChevronLeftIcon className="size-4" />
            </button>
          </div>
          <div className="px-4 pb-3">
            <button
              type="button"
              disabled={recording}
              onClick={() => goTo({ page: 'new' })}
              className="bg-spectrum flex w-full items-center justify-center gap-2 rounded-full px-3 py-2.5 text-sm font-bold text-white shadow-md shadow-magenta/25 transition hover:shadow-lg hover:shadow-magenta/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <PlusIcon className="size-4" />
              Nueva reunión
            </button>
          </div>
          <div className="px-2 pb-4">
            <PendingTasksLink selected={route.page === 'pending'} refreshKey={refreshKey} disabled={recording} />
          </div>
          <h2 className="px-4 pb-2 text-sm font-bold text-slate-600">Historial</h2>
          <nav aria-label="Historial de reuniones" className="flex-1 overflow-y-auto pb-4">
            <MeetingList
              selectedId={route.page === 'meeting' ? route.meetingId : null}
              refreshKey={refreshKey}
              disabled={recording}
            />
          </nav>
        </aside>
      )}

      <main className="min-w-0 flex-1 overflow-y-auto">
        {route.page === 'meeting' ? (
          <MeetingPage key={route.meetingId} meetingId={route.meetingId} onMeetingsChanged={refreshMeetings} />
        ) : route.page === 'pending' ? (
          <PendingTasksPage onTasksChanged={refreshMeetings} />
        ) : (
          <NewMeetingPage onMeetingsChanged={refreshMeetings} onRecordingChange={setRecording} />
        )}
      </main>
    </div>
  );
}

// La marca: una huella de voz pequeña con los colores del espectro
function BrandMark() {
  const bars = [0.45, 0.8, 1, 0.6, 0.85, 0.4];
  return (
    <svg viewBox="0 0 36 36" className="size-9 shrink-0" role="img" aria-label="Asistente de reuniones">
      <defs>
        <linearGradient id="marca-espectro" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" style={{ stopColor: 'var(--color-coral)' }} />
          <stop offset="35%" style={{ stopColor: 'var(--color-magenta)' }} />
          <stop offset="70%" style={{ stopColor: 'var(--color-violeta)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-cielo)' }} />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="11" fill="var(--color-slate-950)" />
      {bars.map((height, index) => {
        const barHeight = 22 * height;
        return (
          <rect
            key={index}
            x={6.5 + index * 4.2}
            y={18 - barHeight / 2}
            width="2.6"
            height={barHeight}
            rx="1.3"
            fill="url(#marca-espectro)"
          />
        );
      })}
    </svg>
  );
}
