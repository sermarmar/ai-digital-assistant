import { useState } from 'react';
import { formatDay } from '../../application/format';
import {
  byPriority,
  isAssignedTo,
  personKey,
  responsibleNames,
  type Task,
  type TaskPriority,
} from '../../domain/meeting';
import { useServices } from '../services';
import { CardCarousel, CarouselCard } from './card-carousel';
import { DoneCheckbox } from './done-checkbox';
import { JumpToButton } from './jump-to-button';

// La prioridad va siempre escrita; el color solo ayuda a verla de un vistazo
const PRIORITY_STYLES: Record<TaskPriority, string> = {
  alta: 'bg-alerta-50 text-alerta-700',
  media: 'bg-lima-50 text-lima-900',
  baja: 'bg-slate-100 text-slate-600',
};

interface TaskCardsProps {
  tasks: Task[];
  onJumpTo?: (seconds: number) => void;
  /** Marca la tarea como hecha o la vuelve a dejar pendiente. */
  onToggleDone: (task: Task) => Promise<void>;
}

// "Lo que te toca a ti": quien elige su nombre ve primero solo sus tareas, y las del resto
// solo si las pide. El nombre se recuerda en el navegador para las demás reuniones.
export function TaskCards({ tasks, onJumpTo, onToggleDone }: TaskCardsProps) {
  const { rememberPerson } = useServices();
  const [me, setMe] = useState<string | null>(() => rememberPerson.current());
  const [showOthers, setShowOthers] = useState(false);

  const names = responsibleNames(tasks);
  // Si vienes de otra reunión con tu nombre elegido y aquí no tienes tareas, tu nombre sigue en la lista
  const options = me && !names.some((name) => personKey(name) === personKey(me)) ? [...names, me] : names;
  const sorted = byPriority(tasks);
  const mine = me ? sorted.filter((task) => isAssignedTo(task, me)) : [];
  const others = me ? sorted.filter((task) => !isAssignedTo(task, me)) : sorted;

  function choose(name: string) {
    rememberPerson.execute(name || null);
    setMe(name || null);
    setShowOthers(false);
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900">{me ? 'Lo que te toca a ti' : 'Tareas'}</h3>
        {options.length > 0 && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            Soy
            <select
              value={me ?? ''}
              onChange={(event) => choose(event.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm text-slate-800 focus:border-acento-500 focus:outline-none"
            >
              <option value="">— elige tu nombre —</option>
              {options.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {tasks.length === 0 && <p className="mt-3 text-sm text-slate-500">No se acordó ninguna tarea.</p>}
      {!me && names.length > 0 && (
        <p className="mt-1 text-sm text-slate-500">Elige tu nombre para ver primero solo tus tareas.</p>
      )}

      {me &&
        tasks.length > 0 &&
        (mine.length > 0 ? (
          <TaskCarousel
            label={`Tareas de ${me}`}
            tasks={mine}
            onJumpTo={onJumpTo}
            onToggleDone={onToggleDone}
          />
        ) : (
          <p className="mt-3 text-sm text-slate-600">En esta reunión no te ha tocado ninguna tarea.</p>
        ))}

      {me && others.length > 0 && (
        <button
          type="button"
          onClick={() => setShowOthers(!showOthers)}
          className="mt-3 text-sm font-medium text-acento-700 hover:underline"
        >
          {showOthers ? 'Ocultar las del resto' : `Ver las del resto (${others.length})`}
        </button>
      )}
      {(!me || showOthers) && others.length > 0 && (
        <TaskCarousel
          label={me ? 'Tareas del resto' : 'Tareas'}
          title={me ? 'Las del resto' : undefined}
          tasks={others}
          onJumpTo={onJumpTo}
          onToggleDone={onToggleDone}
        />
      )}
    </section>
  );
}

function TaskCarousel({
  label,
  title,
  tasks,
  onJumpTo,
  onToggleDone,
}: {
  label: string;
  title?: string;
  tasks: Task[];
  onJumpTo?: (seconds: number) => void;
  onToggleDone: (task: Task) => Promise<void>;
}) {
  return (
    <CardCarousel label={label} title={title}>
      {tasks.map((task) => {
        const done = task.status === 'hecha';
        return (
          <CarouselCard key={task.id}>
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                  done ? 'bg-slate-100 text-slate-400' : PRIORITY_STYLES[task.prioridad]
                }`}
              >
                Prioridad {task.prioridad}
              </span>
              <JumpToButton minute={task.minuto} onJumpTo={onJumpTo} />
            </div>
            <p className={`mt-2 font-medium ${done ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
              {task.descripcion}
            </p>
            {task.contexto && !done && <p className="mt-1 line-clamp-3 text-sm text-slate-600">{task.contexto}</p>}
            <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-xs">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                {task.responsable ?? 'Sin responsable'}
              </span>
              {task.fechaLimite && (
                <span className="rounded bg-acento-50 px-1.5 py-0.5 text-acento-800">Para el {formatDay(task.fechaLimite)}</span>
              )}
              <span className="ml-auto">
                <DoneCheckbox task={task} onToggle={onToggleDone} />
              </span>
            </div>
          </CarouselCard>
        );
      })}
    </CardCarousel>
  );
}
