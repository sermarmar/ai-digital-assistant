// Preferencias de lectura que se recuerdan en este navegador
export interface ReadingPreferences {
  /** Escala del texto de la transcripción y el chat (1 = tamaño normal). */
  getTextScale(): number;
  setTextScale(scale: number): void;
}
