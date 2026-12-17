// Raíz de composición: el único sitio que conoce todas las piezas y las conecta.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AdjustTextSize } from './application/use-cases/adjust-text-size';
import { AskMeeting } from './application/use-cases/ask-meeting';
import { CreateStudioItem } from './application/use-cases/create-studio-item';
import { DeleteMeeting } from './application/use-cases/delete-meeting';
import { ExportInfographic } from './application/use-cases/export-infographic';
import { ExportMeeting } from './application/use-cases/export-meeting';
import { FollowLiveCaptions } from './application/use-cases/follow-live-captions';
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
import { SaveNote } from './application/use-cases/save-note';
import { SetTaskStatus } from './application/use-cases/set-task-status';
import { StartRecording } from './application/use-cases/start-recording';
import { UploadMeeting } from './application/use-cases/upload-meeting';
import { BrowserAudioCapture } from './infrastructure/browser-audio-capture';
import { BrowserFileSaver } from './infrastructure/browser-file-saver';
import { HtmlElementSnapshot } from './infrastructure/html-element-snapshot';
import { HttpCaptionGateway } from './infrastructure/http-caption-gateway';
import { HttpMeetingGateway } from './infrastructure/http-meeting-gateway';
import { HttpNotebookGateway } from './infrastructure/http-notebook-gateway';
import { LocalStoragePersonStore } from './infrastructure/local-storage-person-store';
import { LocalStorageReadingPreferences } from './infrastructure/local-storage-reading-preferences';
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
const notebookGateway = new HttpNotebookGateway();
const readingPreferences = new LocalStorageReadingPreferences();
const elementSnapshot = new HtmlElementSnapshot();
const captionGateway = new HttpCaptionGateway();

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
  askMeeting: new AskMeeting(notebookGateway),
  createStudioItem: new CreateStudioItem(notebookGateway),
  saveNote: new SaveNote(notebookGateway),
  adjustTextSize: new AdjustTextSize(readingPreferences),
  exportInfographic: new ExportInfographic(elementSnapshot, fileSaver),
  followLiveCaptions: new FollowLiveCaptions(captionGateway),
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
