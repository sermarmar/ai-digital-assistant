export class MeetingNotFoundError extends Error {
  constructor(public readonly meetingId: string) {
    super(`No existe la reunión ${meetingId}`);
    this.name = 'MeetingNotFoundError';
  }
}

export class MeetingNotResumableError extends Error {
  constructor() {
    super('Esta reunión no se puede continuar: ya está terminada, se está procesando o no tiene transcripción.');
    this.name = 'MeetingNotResumableError';
  }
}

export class TaskNotFoundError extends Error {
  constructor(public readonly taskId: string) {
    super(`No existe la tarea ${taskId}`);
    this.name = 'TaskNotFoundError';
  }
}

export class SummaryNotReadyError extends Error {
  constructor() {
    super('Esta reunión todavía no tiene resumen.');
    this.name = 'SummaryNotReadyError';
  }
}

export class EmptyAudioError extends Error {
  constructor() {
    super('El archivo de audio está vacío.');
    this.name = 'EmptyAudioError';
  }
}

export class NoSpeechDetectedError extends Error {
  constructor() {
    super('No se ha detectado voz en el audio.');
    this.name = 'NoSpeechDetectedError';
  }
}
