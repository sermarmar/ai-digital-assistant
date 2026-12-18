import type { Meeting } from '../../domain/meeting';
import { goTo } from '../routing';
import { useServices } from '../services';
import { FileUploadForm } from './file-upload-form';
import { Recorder } from './recorder';

interface NewMeetingPageProps {
  onMeetingsChanged: () => void;
  onRecordingChange: (recording: boolean) => void;
}

export function NewMeetingPage({ onMeetingsChanged, onRecordingChange }: NewMeetingPageProps) {
  const { startRecording } = useServices();
  const supported = startRecording.isSupported();

  function handleUploaded(meeting: Meeting) {
    onMeetingsChanged();
    goTo({ page: 'meeting', meetingId: meeting.id });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-8">
      <header>
        <h2 className="text-2xl font-semibold text-slate-900">Nueva reunión</h2>
        <p className="mt-1 text-sm text-slate-600">
          Graba el audio de una videollamada o de cualquier pestaña y obtén la transcripción y un resumen. Después, en Studio, la IA te prepara un mapa mental, una infografía y más.
        </p>
      </header>

      {!supported && (
        <div className="rounded-lg border border-lima-200 bg-lima-50 p-4 text-sm text-lima-950">
          Este navegador no permite grabar el audio que se comparte. Usa <strong>Chrome</strong> o <strong>Edge</strong>{' '}
          de escritorio. Mientras tanto puedes subir un archivo de audio o vídeo.
        </div>
      )}

      {supported && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-medium text-slate-900">Grabar</h3>
          <Recorder onUploaded={handleUploaded} onRecordingChange={onRecordingChange} />
          <details className="mt-5 text-sm text-slate-600">
            <summary className="cursor-pointer font-medium text-slate-700">¿Qué elegir al compartir?</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>Pestaña</strong> (recomendado): elige la pestaña de la reunión (Meet, Teams web, Zoom web…) y
                deja marcado <em>«Compartir también el audio de la pestaña»</em>.
              </li>
              <li>
                <strong>Pantalla completa</strong>: solo en Windows; marca <em>«Compartir audio del sistema»</em>. En
                macOS solo se puede grabar el audio de una pestaña.
              </li>
              <li>
                <strong>Ventana</strong>: no sirve, Chrome no comparte el audio de una ventana.
              </li>
              <li>Tu voz se graba con el micrófono, porque lo compartido solo trae las voces de los demás.</li>
            </ul>
          </details>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="font-medium text-slate-900">O sube un archivo de audio o vídeo</h3>
        <FileUploadForm onUploaded={handleUploaded} />
      </section>
    </div>
  );
}
