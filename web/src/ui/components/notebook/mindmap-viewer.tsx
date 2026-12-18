import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Diagram } from '../../../domain/meeting';
import { parseMindmap } from '../../../domain/mindmap';
import { gsap, useGsap } from '../../motion';
import { useServices } from '../../services';
import { CloseIcon, RestartIcon } from '../icons';
import { MindmapCanvas } from './mindmap-canvas';
import { InfoBadge, MINDMAP_INFO } from './studio-kinds';

interface MindmapViewerProps {
  open: boolean;
  diagram: Diagram | null;
  meetingTitle: string;
  /** La IA está dibujando uno nuevo. */
  creating: boolean;
  error: string | null;
  onRecreate: () => void;
  onClose: () => void;
  /** Cierra el visor y le pregunta a la IA por ese tema en Conversar. */
  onAsk: (label: string) => void;
}

export function MindmapViewer({ open, diagram, meetingTitle, creating, error, onRecreate, onClose, onAsk }: MindmapViewerProps) {
  const { exportImage } = useServices();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // El lienzo se monta cuando el diálogo ya está abierto, porque necesita medir sus nodos
  const [shown, setShown] = useState(false);
  const root = useMemo(() => (diagram ? parseMindmap(diagram.mermaidCode) : null), [diagram]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    setShown(open);
  }, [open]);

  useGsap(
    panelRef,
    ({ reduced }) => {
      if (!shown || reduced || !panelRef.current) return;
      gsap.from(panelRef.current, { y: 36, scale: 0.97, opacity: 0, duration: 0.6, ease: 'expo.out' });
    },
    [shown],
  );

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      aria-label={root ? `Mapa mental: ${root.label}` : 'Mapa mental'}
      className="m-0 h-full max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm sm:m-auto sm:h-[min(92vh,60rem)] sm:w-[min(96vw,86rem)]"
    >
      {shown && (
        <div
          ref={panelRef}
          className="flex h-full flex-col overflow-hidden bg-white sm:rounded-[2rem] sm:shadow-2xl sm:shadow-acento-950/30"
        >
          <header className="flex items-start gap-3 border-b border-slate-200 px-4 py-3 sm:px-7 sm:py-4">
            <span className="max-sm:hidden">
              <InfoBadge info={MINDMAP_INFO} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-lima-800">{MINDMAP_INFO.label}</p>
              <h2 className="font-display text-xl leading-tight font-semibold text-balance sm:text-2xl">{root?.label ?? meetingTitle}</h2>
              <p className="mt-0.5 text-sm text-slate-500 max-sm:hidden">
                Pulsa un tema para preguntarle a la IA por él. El número de cada círculo dice cuántos temas hay dentro.
              </p>
            </div>
            <button
              type="button"
              disabled={creating}
              onClick={onRecreate}
              title="La IA dibuja otro mapa a partir del resumen"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-50 sm:px-3.5"
            >
              <RestartIcon className={`size-4 ${creating ? 'animate-spin' : ''}`} />
              {/* En el móvil solo el icono, para que el título tenga sitio */}
              <span className="max-sm:sr-only">{creating ? 'Dibujando…' : 'Crear de nuevo'}</span>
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

          {error && (
            <p role="alert" className="border-b border-alerta-200 bg-alerta-50 px-7 py-2.5 text-sm text-alerta-900">
              {error}
            </p>
          )}

          <div className="relative min-h-0 flex-1">
            {root && diagram ? (
              <MindmapCanvas
                // Un mapa nuevo empieza de cero: plegado como al abrirlo y encajado en la pantalla
                key={diagram.mermaidCode}
                root={root}
                onAsk={onAsk}
                onDownload={(element) => exportImage.execute(element, `mapa mental ${meetingTitle}`)}
              />
            ) : (
              <div className="flex h-full items-center justify-center p-8 text-center text-slate-600">
                {creating ? 'La IA está dibujando el mapa mental…' : 'Este mapa mental no se puede dibujar. Pulsa «Crear de nuevo» para que la IA haga otro.'}
              </div>
            )}
            {creating && root && (
              <div
                style={{ '--radiant-fill': 'white' } as CSSProperties}
                className="radiant-border absolute top-4 right-4 rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-md"
              >
                {MINDMAP_INFO.creating}…
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
