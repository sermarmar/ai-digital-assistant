import { toBlob } from 'html-to-image';
import type { ElementSnapshot } from '../application/ports/element-snapshot';

// Copia el elemento con sus estilos y sus fuentes y lo dibuja en un canvas, todo en el navegador
export class HtmlElementSnapshot implements ElementSnapshot {
  async toPng(element: HTMLElement): Promise<Blob> {
    const blob = await toBlob(element, {
      // El doble de píxeles, para que se lea bien al ampliarla o imprimirla
      pixelRatio: 2,
      backgroundColor: getComputedStyle(document.body).backgroundColor,
      filter: (node) => !(node instanceof HTMLElement && node.hasAttribute('data-export-ignore')),
    });
    if (!blob) throw new Error('No se ha podido crear la imagen.');
    return blob;
  }
}
