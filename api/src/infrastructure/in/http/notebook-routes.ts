import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AskMeetingUseCase } from '../../../application/ports/in/ask-meeting.js';
import type { ClearChatUseCase } from '../../../application/ports/in/clear-chat.js';
import type { CreateStudioItemUseCase } from '../../../application/ports/in/create-studio-item.js';
import type { DeleteNotebookItemUseCase } from '../../../application/ports/in/delete-notebook-item.js';
import type { GetChatUseCase } from '../../../application/ports/in/get-chat.js';
import type { ListNotebookItemsUseCase } from '../../../application/ports/in/list-notebook-items.js';
import type { SaveNoteUseCase } from '../../../application/ports/in/save-note.js';
import { STUDIO_KINDS } from '../../../domain/notebook.js';
import { TIMESTAMP_PATTERN } from '../../../domain/timestamp.js';

const meetingParams = z.object({ id: z.uuid() });
const itemParams = z.object({ id: z.uuid(), itemId: z.uuid() });
const askBody = z.object({ question: z.string().trim().min(1).max(2000) });
const studioBody = z.object({ kind: z.enum(STUDIO_KINDS) });
const noteBody = z.object({
  title: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(20_000),
  citations: z
    .array(z.object({ minuto: z.string().regex(TIMESTAMP_PATTERN), texto: z.string() }))
    .max(20)
    .default([]),
});

// El cuaderno de la reunión: preguntarle (chat) y crear materiales a partir de ella (Studio).
// Las respuestas y los materiales los escribe la IA, así que tardan unos segundos.
export function registerNotebookRoutes(
  app: FastifyInstance,
  useCases: {
    askMeeting: AskMeetingUseCase;
    getChat: GetChatUseCase;
    clearChat: ClearChatUseCase;
    listNotebookItems: ListNotebookItemsUseCase;
    createStudioItem: CreateStudioItemUseCase;
    saveNote: SaveNoteUseCase;
    deleteNotebookItem: DeleteNotebookItemUseCase;
  },
): void {
  app.get('/meetings/:id/chat', async (request) => {
    const { id } = meetingParams.parse(request.params);
    return useCases.getChat.execute(id);
  });

  // Devuelve la pregunta y la respuesta ya guardadas
  app.post('/meetings/:id/chat', async (request) => {
    const { id } = meetingParams.parse(request.params);
    const { question } = askBody.parse(request.body);
    return useCases.askMeeting.execute(id, question);
  });

  app.delete('/meetings/:id/chat', async (request, reply) => {
    const { id } = meetingParams.parse(request.params);
    await useCases.clearChat.execute(id);
    return reply.status(204).send();
  });

  app.get('/meetings/:id/studio', async (request) => {
    const { id } = meetingParams.parse(request.params);
    return useCases.listNotebookItems.execute(id);
  });

  app.post('/meetings/:id/studio', async (request, reply) => {
    const { id } = meetingParams.parse(request.params);
    const { kind } = studioBody.parse(request.body);
    return reply.status(201).send(await useCases.createStudioItem.execute(id, kind));
  });

  app.post('/meetings/:id/notes', async (request, reply) => {
    const { id } = meetingParams.parse(request.params);
    const note = noteBody.parse(request.body);
    return reply.status(201).send(await useCases.saveNote.execute(id, note));
  });

  app.delete('/meetings/:id/studio/:itemId', async (request, reply) => {
    const { id, itemId } = itemParams.parse(request.params);
    await useCases.deleteNotebookItem.execute(id, itemId);
    return reply.status(204).send();
  });
}
