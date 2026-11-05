import type { Decision, MeetingDetail, Summary, Task, Topic, TrafficLight } from '../domain/meeting';
import { meetingStats } from '../domain/meeting-stats';
import { formatClock, formatDate, formatDay, formatDuration } from './format';

const TRAFFIC_LIGHT_LABELS: Record<TrafficLight['estado'], string> = {
  verde: 'verde (todo bien)',
  amarillo: 'amarillo (atención)',
  rojo: 'rojo (bloqueado)',
};

export function meetingToMarkdown(meeting: MeetingDetail): string {
  const lines: string[] = [`# ${meeting.title}`, '', `- Fecha: ${formatDate(meeting.createdAt)}`];
  if (meeting.durationSeconds !== null) lines.push(`- Duración: ${formatDuration(meeting.durationSeconds)}`);
  if (meeting.series) lines.push(`- Serie: ${meeting.series}`);

  const { summary, diagram, transcript } = meeting;
  if (summary) {
    lines.push(...headlineLines(summary), ...statsLines(meeting), ...summaryLines(summary));
  }
  if (diagram) {
    lines.push('', '## Esquema', '', '```mermaid', diagram.mermaidCode, '```');
  }
  if (transcript) {
    lines.push('', '## Transcripción', '');
    lines.push(...transcript.segments.map((s) => `**[${formatClock(s.startSeconds)}]** ${s.text}`));
  }
  return `${lines.join('\n')}\n`;
}

// La reunión en 10 segundos (las reuniones resumidas antes de que existiera no lo tienen)
function headlineLines({ titular, palabrasClave, semaforo }: Summary): string[] {
  const lines: string[] = [];
  if (titular) lines.push('', `> ${titular}`);
  if (palabrasClave.length > 0) lines.push('', `Palabras clave: ${palabrasClave.join(' · ')}`);
  if (semaforo) lines.push('', `Estado: ${TRAFFIC_LIGHT_LABELS[semaforo.estado]}. ${semaforo.motivo}`);
  return lines;
}

function statsLines(meeting: MeetingDetail): string[] {
  const stats = meetingStats(meeting);
  if (!stats) return [];
  const lines = ['', '## La reunión en números', ''];
  if (stats.durationSeconds !== null) lines.push(`- Duración: ${formatDuration(stats.durationSeconds)}`);
  lines.push(`- Decisiones: ${stats.decisionCount}`, `- Tareas: ${stats.taskCount}`);
  if (stats.blockerCount !== null) lines.push(`- Bloqueos: ${stats.blockerCount}`);
  if (stats.topicDurations.length > 0) {
    lines.push(
      '- Tiempo por tema:',
      ...stats.topicDurations.map(({ topic, seconds }) => `  - ${topic}: ${formatDuration(seconds)}`),
    );
  }
  return lines;
}

function summaryLines(summary: Summary): string[] {
  const lines = ['', '## Resumen', '', summary.resumen];
  lines.push('', '## Decisiones', '', ...listOrEmpty(summary.decisiones.map(decisionText)));
  lines.push('', '## Tareas', '', ...(summary.tareas.length > 0 ? summary.tareas.flatMap(taskLines) : ['_Ninguna_']));
  lines.push('', '## Temas', '', ...listOrEmpty(summary.temas.map(topicText)));
  // Estas listas solo salen si tienen algo, porque las reuniones antiguas no las tienen
  lines.push(...optionalSection('Temas abiertos', summary.temasAbiertos));
  lines.push(...optionalSection('Bloqueos', summary.bloqueos));
  lines.push(...optionalSection('Riesgos', summary.riesgos));
  lines.push(...optionalSection('Momentos clave', summary.momentosClave.map((m) => `**[${m.minuto}]** ${m.texto}`)));

  const { cambios } = summary;
  if (cambios) {
    lines.push('', '## Cambios respecto a la reunión anterior');
    lines.push('', '### Qué ha avanzado', '', ...listOrEmpty(cambios.avances));
    lines.push('', '### Qué se ha retrasado', '', ...listOrEmpty(cambios.retrasos));
    lines.push('', '### Qué se repite', '', ...listOrEmpty(cambios.repetidos));
  }
  return lines;
}

function decisionText({ que, porQue, alternativasDescartadas, quienDecide }: Decision): string {
  const details = [
    porQue && `por qué: ${porQue}`,
    alternativasDescartadas.length > 0 && `descartado: ${alternativasDescartadas.join('; ')}`,
    quienDecide && `decide: ${quienDecide}`,
  ].filter(Boolean);
  return details.length > 0 ? `${que} (${details.join(' · ')})` : que;
}

function taskLines(task: Task): string[] {
  const details = [
    task.responsable ?? 'Sin responsable',
    task.fechaLimite && `para el ${formatDay(task.fechaLimite)}`,
    `prioridad ${task.prioridad}`,
    task.minuto && `min. ${task.minuto}`,
  ].filter(Boolean);
  const line = `- [${task.status === 'hecha' ? 'x' : ' '}] ${task.descripcion} (${details.join(' · ')})`;
  return task.contexto ? [line, `  - ${task.contexto}`] : [line];
}

function topicText({ nombre, desde, hasta }: Topic): string {
  return desde && hasta ? `${nombre} (${desde} a ${hasta})` : nombre;
}

function optionalSection(title: string, items: string[]): string[] {
  return items.length > 0 ? ['', `## ${title}`, '', ...items.map((item) => `- ${item}`)] : [];
}

function listOrEmpty(items: string[]): string[] {
  return items.length > 0 ? items.map((item) => `- ${item}`) : ['_Ninguna_'];
}
