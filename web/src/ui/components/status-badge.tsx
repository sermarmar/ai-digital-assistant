import type { MeetingStatus } from '../../domain/meeting';

const STYLES: Record<MeetingStatus, { label: string; className: string }> = {
  transcribiendo: { label: 'Transcribiendo', className: 'bg-acento-50 text-acento-700' },
  resumiendo: { label: 'Resumiendo', className: 'bg-acento-100 text-acento-800' },
  listo: { label: 'Lista', className: 'bg-lima-300 text-slate-950' },
  error: { label: 'Error', className: 'bg-alerta-600 text-white' },
};

export function StatusBadge({ status }: { status: MeetingStatus }) {
  const { label, className } = STYLES[status];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>{label}</span>;
}
