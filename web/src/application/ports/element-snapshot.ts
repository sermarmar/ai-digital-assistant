/**
 * Convierte una parte de la página en imagen (por ejemplo, la infografía para descargarla).
 * Lo que lleva el atributo data-export-ignore (botones, por ejemplo) no sale en la imagen.
 */
export interface ElementSnapshot {
  toPng(element: HTMLElement): Promise<Blob>;
}
