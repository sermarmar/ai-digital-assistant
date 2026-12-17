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

const FIX_SYSTEM = `Recibes código Mermaid de tipo mindmap que no es válido y el error que da al analizarlo. Devuelves únicamente el código corregido, sin explicaciones ni bloques de código. Mantén el contenido y cambia solo lo necesario para que sea válido. Deja como están las líneas que empiezan por ::: (son las clases de color del nodo anterior).`;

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

    // Si sigue sin entenderse, se guarda tal cual: la web lo valida y pide que lo corrijan
    const mermaidCode = root ? serializeMindmap(withTasksBranch(root, summary.tareas)) : code;
    return { type: 'mindmap', mermaidCode };
  }

  async fix(mermaidCode: string, parseError: string): Promise<Diagram> {
    const { text } = await this.textGenerator.generate({
      tier: 'main',
      system: FIX_SYSTEM,
      prompt: `Error:\n${parseError}\n\nCódigo:\n${mermaidCode}`,
    });
    return { type: 'mindmap', mermaidCode: stripCodeFence(text) };
  }
}
