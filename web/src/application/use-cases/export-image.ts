import type { ElementSnapshot } from '../ports/element-snapshot';
import type { FileSaver } from '../ports/file-saver';

// Descarga como PNG la infografía tal como se ve en pantalla
export class ExportInfographic {
  constructor(
    private readonly snapshot: ElementSnapshot,
    private readonly fileSaver: FileSaver,
  ) {}

  async execute(element: HTMLElement, title: string): Promise<void> {
    this.fileSaver.save(`${fileBaseName(title)}-infografia.png`, await this.snapshot.toPng(element));
  }
}

// "Nueva solución técnica" → "nueva-solucion-tecnica"
function fileBaseName(title: string): string {
  const slug = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'reunion';
}
