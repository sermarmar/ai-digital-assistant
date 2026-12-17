import multipart from '@fastify/multipart';
import Fastify, { type FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { InvalidModelResponseError } from '../../../application/errors.js';
import type { AskMeetingUseCase } from '../../../application/ports/in/ask-meeting.js';
import type { CheckHealthUseCase } from '../../../application/ports/in/check-health.js';
import type { ClearChatUseCase } from '../../../application/ports/in/clear-chat.js';
import type { CreateStudioItemUseCase } from '../../../application/ports/in/create-studio-item.js';
import type { DeleteMeetingUseCase } from '../../../application/ports/in/delete-meeting.js';
import type { DeleteNotebookItemUseCase } from '../../../application/ports/in/delete-notebook-item.js';
import type { FixDiagramUseCase } from '../../../application/ports/in/fix-diagram.js';
import type { GetChatUseCase } from '../../../application/ports/in/get-chat.js';
import type { GetMeetingUseCase } from '../../../application/ports/in/get-meeting.js';
import type { ListMeetingsUseCase } from '../../../application/ports/in/list-meetings.js';
import type { ListNotebookItemsUseCase } from '../../../application/ports/in/list-notebook-items.js';
import type { ListPendingTasksUseCase } from '../../../application/ports/in/list-pending-tasks.js';
import type { ProcessMeetingUseCase } from '../../../application/ports/in/process-meeting.js';
import type { ResumeMeetingUseCase } from '../../../application/ports/in/resume-meeting.js';
import type { RewriteSummaryUseCase } from '../../../application/ports/in/rewrite-summary.js';
import type { SaveNoteUseCase } from '../../../application/ports/in/save-note.js';
import type { TranscribeLiveAudioUseCase } from '../../../application/ports/in/transcribe-live-audio.js';
import type { UpdateDiagramUseCase } from '../../../application/ports/in/update-diagram.js';
import type { UpdateTaskStatusUseCase } from '../../../application/ports/in/update-task-status.js';
import { TextGenerationError, UsageLimitError } from '../../../application/ports/out/text-generator.js';
import { TranscriptionError } from '../../../application/ports/out/transcriber.js';
import {
  EmptyAudioError,
  MeetingNotFoundError,
  MeetingNotResumableError,
  NotebookItemNotFoundError,
  SummaryNotReadyError,
  TaskNotFoundError,
  TranscriptNotReadyError,
} from '../../../domain/errors.js';
import { registerHealthRoutes } from './health-routes.js';
import { registerLiveRoutes } from './live-routes.js';
import { registerMeetingRoutes } from './meeting-routes.js';
import { registerNotebookRoutes } from './notebook-routes.js';
import { registerTaskRoutes } from './task-routes.js';

// Da para vídeos de reuniones largas. La web comprueba el mismo límite antes de subir (upload-meeting.ts)
const MAX_AUDIO_GB = 4;
const MAX_AUDIO_BYTES = MAX_AUDIO_GB * 1024 ** 3;

export interface HttpUseCases {
  checkHealth: CheckHealthUseCase;
  listMeetings: ListMeetingsUseCase;
  getMeeting: GetMeetingUseCase;
  deleteMeeting: DeleteMeetingUseCase;
  processMeeting: ProcessMeetingUseCase;
  resumeMeeting: ResumeMeetingUseCase;
  fixDiagram: FixDiagramUseCase;
  updateDiagram: UpdateDiagramUseCase;
  rewriteSummary: RewriteSummaryUseCase;
  listPendingTasks: ListPendingTasksUseCase;
  updateTaskStatus: UpdateTaskStatusUseCase;
  askMeeting: AskMeetingUseCase;
  getChat: GetChatUseCase;
  clearChat: ClearChatUseCase;
  listNotebookItems: ListNotebookItemsUseCase;
  createStudioItem: CreateStudioItemUseCase;
  saveNote: SaveNoteUseCase;
  deleteNotebookItem: DeleteNotebookItemUseCase;
  transcribeLiveAudio: TranscribeLiveAudioUseCase;
}

export function buildHttpServer(useCases: HttpUseCases): FastifyInstance {
  const app = Fastify({ logger: true });
  app.register(multipart, { limits: { fileSize: MAX_AUDIO_BYTES, files: 1 } });

  // Traduce los errores de dominio, de aplicación y de validación a códigos HTTP
  app.setErrorHandler((error, request, reply) => {
    if (
      error instanceof MeetingNotFoundError ||
      error instanceof TaskNotFoundError ||
      error instanceof NotebookItemNotFoundError
    ) {
      return reply.status(404).send({ error: error.message });
    }
    if (
      error instanceof MeetingNotResumableError ||
      error instanceof SummaryNotReadyError ||
      error instanceof TranscriptNotReadyError
    ) {
      return reply.status(409).send({ error: error.message });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({ error: 'Petición no válida', detalles: error.issues });
    }
    if (error instanceof EmptyAudioError) {
      return reply.status(400).send({ error: error.message });
    }
    if (error instanceof app.multipartErrors.RequestFileTooLargeError) {
      return reply.status(413).send({ error: `El archivo pesa más de ${MAX_AUDIO_GB} GB, que es el máximo.` });
    }
    if (error instanceof UsageLimitError) {
      return reply.status(429).send({ error: error.message });
    }
    if (
      error instanceof TextGenerationError ||
      error instanceof InvalidModelResponseError ||
      error instanceof TranscriptionError
    ) {
      return reply.status(502).send({ error: error.message });
    }
    // Errores propios de Fastify con código 4xx (JSON mal formado, archivo demasiado grande...)
    if (
      error instanceof Error &&
      'statusCode' in error &&
      typeof error.statusCode === 'number' &&
      error.statusCode < 500
    ) {
      return reply.status(error.statusCode).send({ error: error.message });
    }
    request.log.error(error);
    return reply.status(500).send({ error: 'Error interno del servidor' });
  });

  registerHealthRoutes(app, useCases.checkHealth);
  registerMeetingRoutes(app, useCases);
  registerTaskRoutes(app, useCases);
  registerNotebookRoutes(app, useCases);
  registerLiveRoutes(app, useCases);

  return app;
}
