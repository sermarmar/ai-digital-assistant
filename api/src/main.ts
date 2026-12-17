// Raíz de composición: el único sitio que conoce todas las piezas y las conecta.
import type { Logger } from './application/ports/out/logger.js';
import type { TextGenerator } from './application/ports/out/text-generator.js';
import { DiagramGenerator } from './application/services/diagram-generator.js';
import { MeetingAnalyzer } from './application/services/meeting-analyzer.js';
import { MeetingChat } from './application/services/meeting-chat.js';
import { MeetingSummarizer } from './application/services/meeting-summarizer.js';
import { MeetingTitler } from './application/services/meeting-titler.js';
import { StudioWriter } from './application/services/studio-writer.js';
import { SummaryRewriter } from './application/services/summary-rewriter.js';
import { AskMeeting } from './application/use-cases/ask-meeting.js';
import { CheckHealth } from './application/use-cases/check-health.js';
import { ClearChat } from './application/use-cases/clear-chat.js';
import { CreateStudioItem } from './application/use-cases/create-studio-item.js';
import { DeleteMeeting } from './application/use-cases/delete-meeting.js';
import { DeleteNotebookItem } from './application/use-cases/delete-notebook-item.js';
import { FailInterruptedMeetings } from './application/use-cases/fail-interrupted-meetings.js';
import { NameProvisionalMeetings } from './application/use-cases/name-provisional-meetings.js';
import { FixDiagram } from './application/use-cases/fix-diagram.js';
import { GetChat } from './application/use-cases/get-chat.js';
import { GetMeeting } from './application/use-cases/get-meeting.js';
import { ListMeetings } from './application/use-cases/list-meetings.js';
import { ListNotebookItems } from './application/use-cases/list-notebook-items.js';
import { ListPendingTasks } from './application/use-cases/list-pending-tasks.js';
import { ProcessMeeting } from './application/use-cases/process-meeting.js';
import { ResumeMeeting } from './application/use-cases/resume-meeting.js';
import { RewriteSummary } from './application/use-cases/rewrite-summary.js';
import { SaveNote } from './application/use-cases/save-note.js';
import { TranscribeLiveAudio } from './application/use-cases/transcribe-live-audio.js';
import { UpdateDiagram } from './application/use-cases/update-diagram.js';
import { UpdateTaskStatus } from './application/use-cases/update-task-status.js';
import { loadEnv, type Env } from './config/env.js';
import { buildHttpServer } from './infrastructure/in/http/server.js';
import { BabelTextGenerator } from './infrastructure/out/babel/babel-text-generator.js';
import { ApiTextGenerator } from './infrastructure/out/claude/api-text-generator.js';
import { SubscriptionTextGenerator } from './infrastructure/out/claude/subscription-text-generator.js';
import { FallbackTextGenerator } from './infrastructure/out/fallback/fallback-text-generator.js';
import { FileAudioStore } from './infrastructure/out/filesystem/file-audio-store.js';
import { ConsoleLogger } from './infrastructure/out/logging/console-logger.js';
import { createDatabase } from './infrastructure/out/sqlite/database.js';
import { runMigrations } from './infrastructure/out/sqlite/migrate.js';
import { SqliteDatabaseProbe } from './infrastructure/out/sqlite/sqlite-database-probe.js';
import { SqliteMeetingRepository } from './infrastructure/out/sqlite/sqlite-meeting-repository.js';
import { SqliteNotebookRepository } from './infrastructure/out/sqlite/sqlite-notebook-repository.js';
import { SttCaptionTranscriber } from './infrastructure/out/stt/stt-caption-transcriber.js';
import { SttTranscriber } from './infrastructure/out/stt/stt-transcriber.js';

const env = loadEnv();

// 1. Adaptadores de salida
const database = createDatabase(env.DATABASE_PATH);
runMigrations(database.db);
const meetingRepository = new SqliteMeetingRepository(database.db);
const notebookRepository = new SqliteNotebookRepository(database.db);
const databaseProbe = new SqliteDatabaseProbe(database.db);
const audioStore = new FileAudioStore(env.UPLOADS_DIR);
const transcriber = new SttTranscriber(env.STT_URL);
const captionTranscriber = new SttCaptionTranscriber(env.STT_URL);
const logger = new ConsoleLogger();
const textGenerator = createTextGenerator(env, logger);

// 2. Servicios de aplicación y casos de uso, que reciben los adaptadores a través de sus puertos
const summarizer = new MeetingSummarizer(textGenerator);
const diagramGenerator = new DiagramGenerator(textGenerator);
const summaryRewriter = new SummaryRewriter(textGenerator);
const meetingChat = new MeetingChat(textGenerator);
const studioWriter = new StudioWriter(textGenerator);
const titler = new MeetingTitler(meetingRepository, textGenerator);
const analyzer = new MeetingAnalyzer(meetingRepository, summarizer, diagramGenerator, titler, logger);

const useCases = {
  checkHealth: new CheckHealth(databaseProbe),
  listMeetings: new ListMeetings(meetingRepository),
  getMeeting: new GetMeeting(meetingRepository),
  deleteMeeting: new DeleteMeeting(meetingRepository),
  processMeeting: new ProcessMeeting(meetingRepository, audioStore, transcriber, analyzer, logger),
  resumeMeeting: new ResumeMeeting(meetingRepository, analyzer),
  fixDiagram: new FixDiagram(meetingRepository, diagramGenerator),
  updateDiagram: new UpdateDiagram(meetingRepository),
  rewriteSummary: new RewriteSummary(meetingRepository, summaryRewriter),
  listPendingTasks: new ListPendingTasks(meetingRepository),
  updateTaskStatus: new UpdateTaskStatus(meetingRepository),
  askMeeting: new AskMeeting(meetingRepository, notebookRepository, meetingChat),
  getChat: new GetChat(meetingRepository, notebookRepository),
  clearChat: new ClearChat(meetingRepository, notebookRepository),
  listNotebookItems: new ListNotebookItems(meetingRepository, notebookRepository),
  createStudioItem: new CreateStudioItem(meetingRepository, notebookRepository, studioWriter),
  saveNote: new SaveNote(meetingRepository, notebookRepository),
  deleteNotebookItem: new DeleteNotebookItem(notebookRepository),
  transcribeLiveAudio: new TranscribeLiveAudio(captionTranscriber),
};

// 3. Adaptador de entrada
const server = buildHttpServer(useCases);

const interrupted = await new FailInterruptedMeetings(meetingRepository, audioStore).execute();
if (interrupted > 0) server.log.warn(`${interrupted} reunión(es) a medio procesar marcadas como error`);
server.log.info(describeTextGenerator(env));

// Solo desde este ordenador: la web llega a través del proxy de Vite
await server.listen({ host: '127.0.0.1', port: env.API_PORT });

// En segundo plano, para no retrasar el arranque: la IA pone título a las reuniones que aún tienen uno provisional
void new NameProvisionalMeetings(meetingRepository, titler)
  .execute()
  .then((named) => {
    if (named > 0) server.log.info(`La IA ha puesto título a ${named} reunión(es)`);
  })
  .catch((error: unknown) =>
    logger.error('No se ha podido poner título a las reuniones con título provisional; se intentará en el próximo arranque', error),
  );

// Babel primero y Claude de respaldo; con CLAUDE_ENABLED=false, solo Babel; sin Babel, solo Claude
function createTextGenerator(env: Env, logger: Logger): TextGenerator {
  if (!usesBabel(env) && !env.CLAUDE_ENABLED) {
    throw new Error(
      'No hay ninguna IA activa: pon BABEL_BASE_URL y BABEL_API_KEY en el .env, o vuelve a activar Claude con CLAUDE_ENABLED=true',
    );
  }
  if (!usesBabel(env)) return createClaudeGenerator(env);

  const babel = new BabelTextGenerator({
    baseUrl: env.BABEL_BASE_URL ?? '',
    apiKey: env.BABEL_API_KEY ?? '',
    model: env.BABEL_MODEL,
  });
  if (!env.CLAUDE_ENABLED) return babel;
  return new FallbackTextGenerator(
    { name: 'Babel', generator: babel },
    { name: 'Claude', generator: createClaudeGenerator(env) },
    logger,
  );
}

function describeTextGenerator(env: Env): string {
  if (!usesBabel(env)) return `IA: Claude (${env.CLAUDE_PROVIDER})`;
  return env.CLAUDE_ENABLED
    ? `IA: Babel (${env.BABEL_MODEL}), con Claude (${env.CLAUDE_PROVIDER}) de respaldo`
    : `IA: solo Babel (${env.BABEL_MODEL}). Claude está desactivado (CLAUDE_ENABLED=false): si Babel falla, no hay respaldo`;
}

function createClaudeGenerator({ CLAUDE_PROVIDER, ANTHROPIC_API_KEY, MODEL_FAST, MODEL_MAIN }: Env): TextGenerator {
  const models = { fast: MODEL_FAST, main: MODEL_MAIN };
  if (CLAUDE_PROVIDER === 'subscription') return new SubscriptionTextGenerator(models);
  if (!ANTHROPIC_API_KEY) throw new Error('CLAUDE_PROVIDER=api necesita ANTHROPIC_API_KEY en el .env');
  return new ApiTextGenerator(ANTHROPIC_API_KEY, models);
}

function usesBabel({ BABEL_BASE_URL, BABEL_API_KEY }: Env): boolean {
  return Boolean(BABEL_BASE_URL && BABEL_API_KEY);
}

async function shutdown(): Promise<void> {
  await server.close();
  database.close();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
