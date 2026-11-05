// Raíz de composición: el único sitio que conoce todas las piezas y las conecta.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DeleteMeeting } from './application/use-cases/delete-meeting';
import { ExportMeeting } from './application/use-cases/export-meeting';
import { GetLastPending } from './application/use-cases/get-last-pending';
import { GetMeeting } from './application/use-cases/get-meeting';
import { GetSummaryInTone } from './application/use-cases/get-summary-in-tone';
import { ListMeetings } from './application/use-cases/list-meetings';
import { ListPendingTasks } from './application/use-cases/list-pending-tasks';
import { PrepareDiagram } from './application/use-cases/prepare-diagram';
import { RememberPerson } from './application/use-cases/remember-person';
import { RenderDiagram } from './application/use-cases/render-diagram';
import { ResumeMeeting } from './application/use-cases/resume-meeting';
import { SaveDiagram } from './application/use-cases/save-diagram';
import { SetTaskStatus } from './application/use-cases/set-task-status';
import { StartRecording } from './application/use-cases/start-recording';
import { UploadMeeting } from './application/use-cases/upload-meeting';
import { BrowserAudioCapture } from './infrastructure/browser-audio-capture';
import { BrowserFileSaver } from './infrastructure/browser-file-saver';
import { HttpMeetingGateway } from './infrastructure/http-meeting-gateway';
import { LocalStoragePersonStore } from './infrastructure/local-storage-person-store';
import { MermaidDiagramRenderer } from './infrastructure/mermaid-diagram-renderer';
import './index.css';
import { App } from './ui/app';
import { ServicesProvider, type AppServices } from './ui/services';

// 1. Adaptadores de salida
const gateway = new HttpMeetingGateway();
const audioCapture = new BrowserAudioCapture();
const renderer = new MermaidDiagramRenderer();
const fileSaver = new BrowserFileSaver();
const personStore = new LocalStoragePersonStore();

// 2. Casos de uso, que reciben los adaptadores a través de sus puertos
const services: AppServices = {
  listMeetings: new ListMeetings(gateway),
  getMeeting: new GetMeeting(gateway),
  deleteMeeting: new DeleteMeeting(gateway),
  uploadMeeting: new UploadMeeting(gateway),
  resumeMeeting: new ResumeMeeting(gateway),
  startRecording: new StartRecording(audioCapture),
  prepareDiagram: new PrepareDiagram(renderer, gateway),
  renderDiagram: new RenderDiagram(renderer),
  saveDiagram: new SaveDiagram(renderer, gateway),
  exportMeeting: new ExportMeeting(renderer, fileSaver),
  getSummaryInTone: new GetSummaryInTone(gateway),
  rememberPerson: new RememberPerson(personStore),
  setTaskStatus: new SetTaskStatus(gateway),
  listPendingTasks: new ListPendingTasks(gateway),
  getLastPending: new GetLastPending(gateway),
};

// 3. Adaptador de entrada: la interfaz React
const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Falta el elemento #root en index.html');

createRoot(rootElement).render(
  <StrictMode>
    <ServicesProvider services={services}>
      <App />
    </ServicesProvider>
  </StrictMode>,
);
