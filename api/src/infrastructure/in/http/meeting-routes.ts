import type { MultipartFile } from '@fastify/multipart';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { CreateMindmapUseCase } from '../../../application/ports/in/create-mindmap.js';
import type { DeleteMeetingUseCase } from '../../../application/ports/in/delete-meeting.js';
import type { GetMeetingUseCase } from '../../../application/ports/in/get-meeting.js';
import type { ListMeetingsUseCase } from '../../../application/ports/in/list-meetings.js';
import type { ProcessMeetingUseCase } from '../../../application/ports/in/process-meeting.js';
import type { ResumeMeetingUseCase } from '../../../application/ports/in/resume-meeting.js';
import type { RewriteSummaryUseCase } from '../../../application/ports/in/rewrite-summary.js';
import type { Meeting } from '../../../domain/meeting.js';
import { REWRITTEN_TONES } from '../../../domain/summary.js';

const meetingParams = z.object({ id: z.uuid() });
const rewriteSummaryBody = z.object({ tone: z.enum(REWRITTEN_TONES) });

export function registerMeetingRoutes(
  app: FastifyInstance,
  useCases: {
    listMeetings: ListMeetingsUseCase;
    getMeeting: GetMeetingUseCase;
    deleteMeeting: DeleteMeetingUseCase;
    processMeeting: ProcessMeetingUseCase;
    resumeMeeting: ResumeMeetingUseCase;
    createMindmap: CreateMindmapUseCase;
    rewriteSummary: RewriteSummaryUseCase;
  },
): void {
  app.get('/meetings', async () => useCases.listMeetings.execute());

  // multipart/form-data con "title" y "series" (opcionales) y el archivo de audio o vídeo en "audio".
  // El archivo se va guardando según llega, sin cargarlo en memoria, así que "title" y "series"
  // tienen que ir antes que "audio" en el formulario.
  // Responde 202 con la reunión recién creada; el procesado sigue en segundo plano.
  app.post('/meetings', async (request, reply) => {
    let title: string | undefined;
    let series: string | undefined;
    let meeting: Meeting | undefined;
    for await (const part of request.parts()) {
      if (part.type === 'field') {
        if (part.fieldname === 'title') title = String(part.value);
        if (part.fieldname === 'series') series = String(part.value);
      } else if (part.fieldname === 'audio') {
        meeting = await useCases.processMeeting.execute({
          title,
          series,
          audio: { stream: wholeFile(part, app), filename: part.filename, mimeType: part.mimetype },
        });
      } else {
        part.file.resume();
      }
    }
    if (!meeting) {
      return reply.status(400).send({ error: 'Falta el archivo de audio (campo "audio").' });
    }
    return reply.status(202).send(meeting);
  });

  app.get('/meetings/:id', async (request) => {
    const { id } = meetingParams.parse(request.params);
    return useCases.getMeeting.execute(id);
  });

  // Sigue con una reunión que se quedó a medias después de transcribir, sin volver a subir el audio.
  // Responde 202 como al crearla: el resumen sigue en segundo plano.
  app.post('/meetings/:id/resume', async (request, reply) => {
    const { id } = meetingParams.parse(request.params);
    return reply.status(202).send(await useCases.resumeMeeting.execute(id));
  });

  app.delete('/meetings/:id', async (request, reply) => {
    const { id } = meetingParams.parse(request.params);
    await useCases.deleteMeeting.execute(id);
    return reply.status(204).send();
  });

  // El mapa mental, cuando se pide desde Studio. Si ya había uno, lo sustituye (tarda unos segundos)
  app.post('/meetings/:id/diagram', async (request) => {
    const { id } = meetingParams.parse(request.params);
    return useCases.createMindmap.execute(id);
  });

  // El resumen en otro tono. Si no se había pedido antes, lo genera Claude (tarda unos segundos)
  app.post('/meetings/:id/summary/tone', async (request) => {
    const { id } = meetingParams.parse(request.params);
    const { tone } = rewriteSummaryBody.parse(request.body);
    return { tone, text: await useCases.rewriteSummary.execute(id, tone) };
  });
}

// Al pasar del límite de tamaño, busboy corta el archivo sin dar error en el stream.
// Este error hace que se descarte en vez de procesar un audio a medias.
async function* wholeFile(part: MultipartFile, app: FastifyInstance): AsyncIterable<Uint8Array> {
  yield* part.file;
  if (part.file.truncated) throw new app.multipartErrors.RequestFileTooLargeError();
}
