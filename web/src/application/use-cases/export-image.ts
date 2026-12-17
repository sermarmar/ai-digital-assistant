import type { ElementSnapshot } from '../ports/element-snapshot';
import type { FileSaver } from '../ports/file-saver';

// Descarga como PNG una parte de la página tal como se ve (la infografía, el mapa mental)
export class ExportImage {
  constructor(
    private readonly snapshot: ElementSnapshot,
    private readonly fileSaver: FileSaver,
  ) {}

  /** name da el nombre del archivo: «Mapa mental de la migración» → mapa-mental-de-la-migracion.png */
  async execute(element: HTMLElement, name: string): Promise<void> {
    this.fileSaver.save(`${fileBaseName(name)}.png`, await this.snapshot.toPng(element));
  }
}

function fileBaseName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'imagen';
}
