import type { Diagram } from '../../domain/diagram.js';
import { MeetingNotFoundError, SummaryNotReadyError } from '../../domain/errors.js';
import type { CreateMindmapUseCase } from '../ports/in/create-mindmap.js';
import type { MeetingRepository } from '../ports/out/meeting-repository.js';
import type { DiagramGenerator } from '../services/diagram-generator.js';

// El mapa mental no se hace al procesar la reunión: lo pide el usuario desde Studio
export class CreateMindmap implements CreateMindmapUseCase {
  constructor(
    private readonly meetings: MeetingRepository,
    private readonly diagramGenerator: DiagramGenerator,
  ) {}

  async execute(meetingId: string): Promise<Diagram> {
    const meeting = await this.meetings.findDetailById(meetingId);
    if (!meeting) throw new MeetingNotFoundError(meetingId);
    if (!meeting.summary) throw new SummaryNotReadyError();

    const diagram = await this.diagramGenerator.generate(meeting.summary, meeting.language);
    await this.meetings.saveDiagram(meetingId, diagram);
    return diagram;
  }
}
