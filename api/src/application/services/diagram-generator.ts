import type { Diagram } from '../../domain/diagram.js';
import {
  MAX_CHILDREN,
  MAX_DEPTH,
  MAX_FIRST_LEVEL,
  parseMindmap,
  serializeMindmap,
  withTasksBranch,
} from '../../domain/mindmap.js';
import type { Summary } from '../../domain/summary.js';
import { InvalidModelResponseError } from '../errors.js';
import type { TextGenerator } from '../ports/out/text-generator.js';
import { stripCodeFence } from './model-output.js';

// El modelo dibuja la raíz, los temas y las decisiones. La rama de tareas la añade el código
// (domain/mindmap.ts) con las fechas y el color de cada responsable, y luego se recorta todo
// a los límites por si el modelo se ha pasado.
const DIAGRAM_SYSTEM = `Recibes el resumen de una reunión en JSON y devuelves únicamente código Mermaid válido de tipo mindmap. Sin explicaciones ni bloques de código.
Reglas:
- La primera línea es exactamente: mindmap
- Un único nodo raíz con el tema principal, con la forma: root((Tema principal))
- Ramas para los temas y para las decisiones. No pongas las tareas: las añade la aplicación.
- Como mucho ${MAX_FIRST_LEVEL - 1} ramas saliendo de la raíz y ${MAX_CHILDREN} hijos por nodo; si hay más, agrupa o quédate con lo más importante.
- Sangría de 2 espacios por nivel y como mucho ${MAX_DEPTH} niveles por debajo de la raíz.
- Textos cortos (6 palabras como mucho) y sin paréntesis, corchetes, llaves, comillas ni dos puntos.`;

export class DiagramGenerator {
  constructor(private readonly textGenerator: TextGenerator) {}

  async generate(summary: Summary, language: string): Promise<Diagram> {
    // Solo lo que dibuja el modelo, para que el prompt sea corto
    const content = {
      resumen: summary.resumen,
      temas: summary.temas.map((topic) => topic.nombre),
      decisiones: summary.decisiones.map((decision) => decision.que),
    };
    const request = {
      tier: 'main',
      system: DIAGRAM_SYSTEM,
      prompt: `Escribe los textos en el idioma del resumen (código: ${language}).\n\nResumen:\n${JSON.stringify(content, null, 2)}`,
    } as const;
    let code = stripCodeFence((await this.textGenerator.generate(request)).text);
    let root = parseMindmap(code);
    // Si no se entiende como mindmap, se pide otra vez, al proveedor de respaldo si lo hay
    if (!root) {
      code = stripCodeFence((await this.textGenerator.generate({ ...request, useFallback: true })).text);
      root = parseMindmap(code);
    }

    // Si sigue sin entenderse, no se guarda: el usuario puede volver a pedirlo desde Studio
    if (!root) throw new InvalidModelResponseError('el mapa mental no tiene la forma de un mindmap de Mermaid');
    return { type: 'mindmap', mermaidCode: serializeMindmap(withTasksBranch(root, summary.tareas)) };
  }
}
