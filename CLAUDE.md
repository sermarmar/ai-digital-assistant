# Asistente de reuniones con IA (web, en local con SQLite) — Contexto del proyecto

## Reglas de trabajo (importante)

- Conversar y comentar siempre en español.
- Git: se puede hacer `git commit` y `git push`, pero solo cuando Sergio lo autorice explícitamente. Nunca hacerlo por iniciativa propia.
- Antes de añadir una dependencia nueva, comentar brevemente por qué hace falta.
- Las credenciales de la IA (la clave de Babel y la clave de API o el token de la suscripción de Claude) nunca van en el frontend ni en el repositorio: viven en un `.env` (en `.gitignore`) y solo las lee el servicio `api`. Tampoco la URL de Babel, que es de la infraestructura de la empresa: en `.env.example` va vacía.
- **IA generativa: Babel como principal y Claude de respaldo** (resumen, tonos, título, conversación, mapa mental y materiales de Studio). Ningún otro proveedor. Ver la sección "Proveedores de IA" y la excepción de transcripción más abajo.

## Objetivo

Aplicación **web** que corre **en local, sin Docker**. Graba el audio de lo que el usuario comparte (videollamada, página web, chat, reunión de financiación, etc.), lo transcribe y genera:

1. Un **resumen** estructurado.
2. Un **mapa mental** de la reunión, que se crea cuando el usuario lo pide en Studio (ver "Mapa mental").

Mientras graba, el usuario puede ir leyendo lo que se dice en unos **subtítulos en directo** (ver "Subtítulos en directo"). Es, en esencia, un asistente de reunión con IA pensado para poder seguir la reunión leyendo.

## Decisiones tomadas

- Plataforma: **web**, sin Electron ni Tauri. (Se probó una app de escritorio con React Native en la rama `app-react-native`; se abandonó porque en Windows se cerraba al abrirla. La rama se conserva.)
- Ejecución: **en local, sin Docker** (`scripts/setup.sh` la primera vez y `scripts/start.sh` para arrancar). Docker Desktop daba problemas en el Mac de Sergio (Intel, disco casi lleno).
- Base de datos: **SQLite**, un archivo local (`data/reuniones.db`, configurable con `DATABASE_PATH`) a través de `better-sqlite3` y Drizzle. **No se usa Supabase ni Postgres.** El backend propio (`api`) es el único que habla con la base de datos; el navegador nunca accede directamente.
- Qué se guarda: transcripción, resumen, decisiones, tareas, temas, el mapa mental (en código Mermaid), la conversación con la IA y los materiales de Studio. Los subtítulos en directo no se guardan. **El audio no se guarda por defecto** (se descarta tras transcribir); si más adelante se quiere conservar, se guardaría como archivo dentro de `data/`, nunca dentro de la base de datos.
- Subida de audio o vídeo (hasta 4 GB): `api` la escribe según llega en `data/uploads` (puerto `AudioStore`, adaptador `FileAudioStore`), se la manda a `stt` en streaming y la borra al terminar la transcripción; al arrancar borra los restos. `stt` pasa a Whisper el archivo temporal de la subida, sin leerlo en memoria.
- Sin cuentas de usuario por ahora (uso personal en local).
- El resultado también se puede descargar en Markdown y JSON. El mapa mental y la infografía se descargan como PNG desde su visor.
- Colores de la web: paleta **«cuaderno y marcador»** (la eligió Claude; Sergio solo pidió que llevara lima), sin ningún otro color. Papel `#EFF3F8` (`base`, fondo), grafito (`slate`, texto y bordes), tinta azul `#1F53B8` (`acento-600`: acciones, enlaces y foco), marcador lima `#C8FF22` (`lima-300`, el único color llamativo: la voz —grabar, subtítulos, huella de voz y logo—, el resaltado y lo que está bien) y lápiz rojo `#D42B21` (`alerta-600`: solo errores, bloqueos, tareas vencidas y borrar). Las escalas están en `@theme` de `web/src/index.css`, que quita los colores de Tailwind (`--color-*: initial`) para que no se cuele otro; los componentes usan los nombres de rol, así que cambiar la paleta es cambiar esos valores. El lima solo se lee como texto sobre blanco del 700 en adelante. Una paleta anterior con acento violeta `#5936E6` no le gustó a Sergio.
- IA generativa: **Babel** (el LLM de la empresa de Sergio, un proxy LiteLLM con la API de OpenAI, el mismo que usa en OpenCode) **primero, y Claude de respaldo** si Babel no responde o devuelve algo inservible. Sin Babel configurado, solo Claude. De Claude, Sergio tiene el **plan Pro**, así que el modo por defecto es su suscripción mediante el Agent SDK (sin coste por token), con la API de Anthropic (de pago por token) como alternativa intercambiable. Ver la sección "Proveedores de IA".
- El audio que se necesita es el del **sistema completo** (lo que suena por los altavoces), más el micrófono del usuario.

## Decisión pendiente

Definir si es una herramienta personal o un producto para publicar. Por ahora es personal y local; si pasara a producto habría que añadir cuentas, límites de uso, costes por usuario y cumplimiento RGPD.

## Arquitectura

Tres procesos que arranca `scripts/start.sh` en la misma terminal (`Ctrl+C` los para todos):

| Parte | Tecnología | Función |
|---|---|---|
| `web` | React + TypeScript + Vite + Tailwind CSS + GSAP; servidor de desarrollo de Vite (`http://localhost:5173`), que redirige `/api` a `api` | Captura de audio, subtítulos en directo, interfaz y cuaderno de la reunión, mapa mental (lo dibuja la propia web, sin Mermaid), historial de reuniones, descargas. |
| `api` | Node.js + TypeScript + Fastify con `@anthropic-ai/sdk`, Drizzle ORM y `better-sqlite3` (`127.0.0.1:3000`) | Recibe el audio, coordina `stt` y la IA (Babel o Claude), y guarda y lee reuniones en SQLite. Lee las credenciales de la IA del `.env` (`node --env-file=.env`). |
| `stt` | Python + FastAPI + `faster-whisper` en un entorno virtual (`stt/.venv`), servido con uvicorn (`127.0.0.1:8001`) | Transcribe el audio a texto: la grabación completa y, mientras se graba, los trozos cortos de los subtítulos en directo. |

Flujo: navegador graba → envía el audio a `api` → `api` lo pasa a `stt` → texto → `api` llama a la IA (Babel, o Claude si falla) → resumen JSON → `api` lo guarda en SQLite → el navegador lo muestra. El mapa mental y los materiales de Studio se piden después, desde el cuaderno.

Los subtítulos en directo van por su cuenta y no guardan nada: navegador → `api` (`POST /live/captions`) → `stt` (`POST /transcribe-window`) → navegador.

Variables de entorno (`.env`, no versionado; incluir un `.env.example`):
- `BABEL_BASE_URL` (termina en `/v1`) y `BABEL_API_KEY`: con las dos, Babel es la IA principal y Claude el respaldo; vacías, solo Claude. Los valores están en la configuración de OpenCode (`~/.config/opencode/opencode.json`, proveedor `babel-litellm`).
- `BABEL_MODEL=Babel-LLM`
- `CLAUDE_ENABLED=true` (por defecto). Con `false`, Claude no se usa: con Babel configurado, solo Babel y sin respaldo; sin Babel, `api` no arranca porque no habría ninguna IA. Sergio lo tiene a `false` de momento y lo vuelve a activar él a mano.
- `CLAUDE_PROVIDER=subscription` (por defecto) o `api`
- `ANTHROPIC_API_KEY` (solo en modo `api`; **debe estar vacía en modo `subscription`**, porque si existe se usa y se cobra por token)
- `CLAUDE_CODE_OAUTH_TOKEN` (solo en modo `subscription`): token de un año generado con `claude setup-token`. El adaptador de suscripción solo pasa al subproceso de Claude Code una lista mínima de variables, así que `ANTHROPIC_API_KEY` nunca llega a usarse en ese modo.
- `STT_URL=http://127.0.0.1:8001` (`scripts/start.sh` arranca `stt` en el puerto de esta URL). No se usa el 8000 porque es el puerto típico de los servidores de modelos locales y programas como OpenCode lo sondean cada poco (`GET /health` y `/v1/models`).
- `WHISPER_MODEL=small`, `WHISPER_LANGUAGE=es`
- `DATABASE_PATH=./data/reuniones.db` (relativa a la raíz del proyecto, desde donde `scripts/start.sh` arranca `api`)
- `UPLOADS_DIR=./data/uploads` (archivo subido mientras se transcribe)
- `API_PORT=3000`
- `MODEL_FAST=claude-haiku-5-5`
- `MODEL_MAIN=claude-sonnet-5-5`

Notas sobre la base de datos:
- Migraciones versionadas con Drizzle (`drizzle-kit`, dialecto `sqlite`), que se aplican al arrancar `api`.
- SQLite no tiene tipos uuid, fecha ni JSON: los ids son UUID guardados como texto (`crypto.randomUUID()`), las fechas se guardan en milisegundos (`timestamp_ms`) y los campos JSON como texto (`text({ mode: 'json' })`).
- Las claves foráneas (y el borrado en cascada) solo funcionan con `PRAGMA foreign_keys = ON`, que se activa al abrir la conexión junto con `journal_mode = WAL`.
- `better-sqlite3` está fijado a la serie 12: la 13.0.3 provoca un segmentation fault al abrir la base de datos en este Mac (Intel, Node 22.13).
- Todo lo local (base de datos y modelo de Whisper en `data/models`) vive en `data/`, que está en `.gitignore`.
- `api` y `stt` escuchan solo en `127.0.0.1`, y Vite solo en `localhost`.

## Arquitectura hexagonal (obligatoria en todos los servicios)

Todo el código sigue arquitectura hexagonal (puertos y adaptadores). El objetivo es que Sergio pueda entender el proyecto por capas, así que prima la claridad sobre la brevedad.

Regla principal: **las dependencias solo apuntan hacia dentro**.

```
infrastructure  →  application  →  domain
(adaptadores)      (casos de uso     (entidades y reglas,
                    + puertos)        sin dependencias)
```

| Capa | Qué contiene | Qué puede importar |
|---|---|---|
| `domain/` | Entidades, value objects, errores de dominio y reglas de negocio. TypeScript puro. | Nada de fuera de `domain/`. Ni librerías (salvo utilidades del lenguaje), ni Fastify, ni Drizzle, ni SDKs. |
| `application/ports/in/` | Puertos de entrada: interfaces de los casos de uso que la app ofrece. | `domain/` |
| `application/ports/out/` | Puertos de salida: interfaces de lo que la app necesita del exterior (`Transcriber`, `TextGenerator`, `MeetingRepository`...). | `domain/` |
| `application/use-cases/` | Implementaciones de los puertos de entrada: lo que se puede pedir desde fuera. Reciben sus dependencias por constructor. | `domain/`, `application/ports/`, `application/services/` y librerías puras sin E/S (como `zod`) |
| `application/services/` | Lógica de aplicación que usan varios casos de uso (por ejemplo `MeetingSummarizer` y `DiagramGenerator`). Hablan con el exterior solo a través de puertos de salida. | `domain/`, `application/ports/out/` y librerías puras sin E/S |
| `infrastructure/in/` | Adaptadores de entrada (driving): rutas HTTP, CLI... Traducen la petición y llaman a un puerto de entrada. | Todo lo anterior + librerías |
| `infrastructure/out/` | Adaptadores de salida (driven): SQLite, Whisper, Babel, Claude... Implementan un puerto de salida. | Todo lo anterior + librerías |
| `config/` | Lectura y validación de variables de entorno. | Librerías de validación |
| `main.ts` | Raíz de composición: crea los adaptadores, los inyecta en los casos de uso y arranca el servidor. Es el único sitio que conoce todas las piezas. | Todo |

Convenciones:

- Un archivo por puerto y por caso de uso. Los nombres de archivo en `kebab-case`; las interfaces de puerto sin prefijo `I` (`MeetingRepository`, no `IMeetingRepository`).
- Inyección de dependencias manual en `main.ts`, sin contenedores de DI ni decoradores.
- Los adaptadores convierten entre el modelo de dominio y su formato externo (filas de Drizzle, JSON HTTP, respuesta del modelo de IA). Los tipos de Drizzle o de Fastify nunca salen de `infrastructure/`.
- El acceso a la IA es el puerto `TextGenerator`. Los servicios piden un papel (`tier`: `fast` o `main`), no un modelo, y el adaptador devuelve el texto y el modelo que ha contestado. Adaptadores: `BabelTextGenerator`, `SubscriptionTextGenerator` y `ApiTextGenerator` (Claude), y `FallbackTextGenerator`, que prueba Babel y pasa a Claude. `main.ts` los combina según el `.env`. Ver "Proveedores de IA".
- Código (identificadores) en inglés; textos de interfaz, comentarios y mensajes de error de cara al usuario en español. Las claves del JSON que devuelve el modelo (`resumen`, `decisiones`, `tareas`, `temas`) y los estados de reunión se quedan en español.
- `web` sigue la misma idea con `domain/`, `application/`, `infrastructure/` y `ui/`:
  - `ui/` (componentes React) es el único adaptador de entrada. Llama directamente a las clases de `application/use-cases/`, que le llegan por contexto (`ui/services.tsx`); por eso en `web` no hay `ports/in` y los puertos de salida están en `application/ports/` sin subcarpeta.
  - `infrastructure/` tiene los adaptadores de salida: `HttpMeetingGateway`, `HttpNotebookGateway` y `HttpCaptionGateway` (API vía `/api`), `BrowserAudioCapture` (`getDisplayMedia` + micrófono + Web Audio + `MediaRecorder`, y un AudioWorklet que copia la mezcla para los subtítulos), `HtmlElementSnapshot` (PNG de un elemento con `html-to-image`), `BrowserFileSaver`, `LocalStoragePersonStore` y `LocalStorageReadingPreferences`.
  - `main.tsx` es la raíz de composición. Los imports no llevan extensión `.js` (Vite resuelve los módulos), a diferencia de `api`.
  - En desarrollo, Vite redirige `/api` al servicio `api` (`API_URL`, por defecto `http://127.0.0.1:3000`), así que no hace falta CORS. `stt` (Python) usa las mismas tres capas aunque sea pequeño; como `in` es palabra reservada en Python, ahí las carpetas se llaman `ports/inbound`, `ports/outbound`, `infrastructure/inbound` e `infrastructure/outbound`, y los puertos son `typing.Protocol`.

## Modelo de datos inicial (propuesta)

- `meetings`: id (uuid), título, si el título es provisional (migración 0005: se creó sin título y la IA se lo pone al resumir; al arrancar, `api` se lo pone a las que ya están resumidas), serie (opcional; agrupa las reuniones que van seguidas para comparar con la anterior; la web ya no la pide, así que solo la tienen reuniones antiguas, aunque `api` la sigue aceptando al subir), fecha de creación, duración en segundos, idioma, estado (`transcribiendo`, `resumiendo`, `listo`, `error`).
- `transcripts`: id, meeting_id, texto completo, segmentos con timestamps (JSON).
- `summaries`: id, meeting_id, titular (la frase de 10 segundos), palabras clave, semáforo (`verde`, `amarillo`, `rojo` y motivo), resumen, decisiones (JSON con qué, por qué, alternativas descartadas y quién decide), temas (JSON con nombre y minutos), temas abiertos, bloqueos, riesgos, momentos clave, cambios respecto a la reunión anterior de la serie, el resumen en los tonos `breve` y `humor` que ya se han pedido (JSON; el tono `serio` es el resumen), modelo usado. Los resúmenes anteriores a la migración 0001 tienen titular, semáforo y cambios a null.
- `tasks`: una fila por tarea (descripción, responsable o null, fecha límite, prioridad `alta`/`media`/`baja`, contexto, minuto, estado `pendiente`/`hecha` y fecha del último cambio), para poder seguirlas entre reuniones.
- Los minutos que devuelve el modelo van como `m:ss` desde el inicio (`75:04` en reuniones de más de una hora), porque así se le pasa la transcripción. "La reunión en números" se calcula en la web a partir del resumen, no la genera el modelo.
- `diagrams`: id, meeting_id, tipo (hoy siempre `mindmap`; la columna admite también `flowchart` y `timeline`), código Mermaid. Una fila como mucho por reunión: crear el mapa de nuevo la sustituye.
- `chat_messages` (migración 0004): la conversación con la IA sobre la reunión. Rol (`usuario` o `asistente`), texto con marcas `[n]` y citas (JSON con minuto y texto), modelo y fecha.
- `notebook_items` (migración 0004): los materiales de Studio (`presentacion`, `infografia`, `informe`, `fichas`, `cuestionario`, `faq`, `glosario`) y las notas (`nota`). Tipo, título, contenido JSON según el tipo, modelo (null en las notas) y fecha.

Borrar una reunión debe borrar en cascada todo lo asociado. Ofrecer en la interfaz un botón de "eliminar reunión".

## Excepción: la transcripción NO la hace la IA generativa

Babel y Claude trabajan con texto, **no transcriben audio**. Por eso hace falta un componente de voz a texto aparte. Para mantenerlo local, se usa **Whisper en local** (servicio `stt` en Python): no depende de ninguna API de terceros y el audio no sale del ordenador. Es el único componente de IA que no es Babel ni Claude, y solo convierte audio en texto.

- Modelo inicial: `small` o `medium` de Whisper para español; probar `large-v3` si el equipo lo aguanta.
- Corre en la CPU (`WHISPER_DEVICE=cpu`, `int8`), que es lo que hay en el Mac Intel de Sergio. Con GPU NVIDIA se podría usar `cuda`.
- El modelo se descarga de Hugging Face la primera vez a `data/models` (`HF_HOME`, lo fija `scripts/start.sh`).
- Diarización (quién habla): queda fuera del MVP. Si hace falta, valorar `pyannote` más adelante.

## Captura de audio en web (limitaciones reales)

Se usa `navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })`. Funciona porque `localhost` cuenta como contexto seguro. El navegador muestra su propio selector y lo que se puede capturar depende de lo que elija el usuario:

| Lo que elige el usuario | ¿Hay audio? |
|---|---|
| **Pestaña** de Chrome/Edge | Sí, solo el audio de esa pestaña (vale para Meet, Teams web, Zoom web, YouTube...). |
| **Pantalla completa** en Windows | Sí, audio de todo el sistema si marca "Compartir audio del sistema". |
| **Ventana** | **No**. Chrome no da audio al compartir una ventana. |
| macOS | Solo audio de pestaña; el audio del sistema completo no está disponible desde la web. |

Consecuencias de diseño:

- No se puede "elegir una ventana y coger el audio" en web. Hay que guiar al usuario hacia **pestaña** o **pantalla completa**.
- Navegadores soportados: Chrome y Edge de escritorio. Firefox y Safari no sirven para captura de audio.
- Tras la selección, comprobar `stream.getAudioTracks().length`; si es 0, avisar de que no se marcó compartir audio y ofrecer repetir.
- Micrófono aparte con `getUserMedia`, porque el audio compartido solo trae las voces de los demás. Mezclar ambas pistas con Web Audio API (`AudioContext`, `createMediaStreamSource`, `createMediaStreamDestination`) y grabar con `MediaRecorder`.
- Requiere un gesto del usuario (clic) para iniciar.

## Subtítulos en directo

Mientras se graba, la web enseña lo que se va diciendo, para poder seguir la reunión leyendo. Se activan con la casilla «Ver subtítulos en directo mientras grabo», marcada por defecto. No se guarda nada y no pasa por la IA generativa: solo Whisper, en local.

- `BrowserAudioCapture` copia la misma mezcla que graba `MediaRecorder` con un AudioWorklet sin salidas, así que la grabación no cambia.
- `FollowLiveCaptions` (web): cada vez que hay 2 s de audio nuevo y no hay otra petición en curso, manda el audio que aún no está confirmado, en WAV, a `POST /api/live/captions`. `api` (`TranscribeLiveAudio` y `SttCaptionTranscriber`) lo reenvía a `POST /transcribe-window` de `stt`, que usa el modelo ya cargado con `beam_size=1`, `temperature=0`, VAD y tiempos por palabra. Estas rutas no escriben en el log de acceso.
- Para confirmar el texto se usa LocalAgreement, como en whisper_streaming (`web/src/domain/live-captions.ts`): una palabra queda confirmada cuando coinciden dos hipótesis seguidas, y lo que falta por confirmar se pinta con el color `marcador`. El audio confirmado deja de enviarse cuando la ventana pasa de 3 s, y a los 10 s se confirma a la fuerza. El texto confirmado viaja como `previousText` para que Whisper siga el hilo.
- Al pulsar Detener se transcribe lo pendiente y la grabación sigue su camino de siempre: la transcripción que se guarda es la del audio completo.
- Si `stt` falla, la caja lo avisa, lo vuelve a intentar a los 5 s y la grabación sigue. Si los subtítulos van más de 8 s por detrás, avisa del retraso.
- Retraso medido en este portátil: de 3 a 8 s, con algún pico de unos 10 s al principio de una frase larga.
- Archivos: en `stt`, `domain/caption.py`, el puerto y el caso de uso `transcribe_window`, el puerto `caption_recognizer` y `recognize_phrases` en `faster_whisper_recognizer.py`; en `api`, `domain/caption.ts`, `transcribe-live-audio`, `caption-transcriber`, `live-routes.ts` y `stt-caption-transcriber.ts`; en `web`, `domain/live-captions.ts`, `follow-live-captions.ts`, `http-caption-gateway.ts` y `ui/components/live-captions.tsx`.

## Proveedores de IA

### Babel (principal)

El LLM de la empresa, servido por un **proxy LiteLLM** con la API de OpenAI (`POST {BABEL_BASE_URL}/chat/completions`). Adaptador `api/src/infrastructure/out/babel/babel-text-generator.ts`, con el `fetch` de Node (sin dependencias nuevas).

- Un solo modelo, `Babel-LLM`: 256.000 tokens de entrada y 32.000 de salida. Es un modelo de razonamiento: `fast` va con `reasoning_effort: low` y `main` con `high`. El razonamiento cuenta dentro de `max_tokens` (16.000), así que no hay que bajarlo.
- Lo trata como error (y se pasa a Claude): sin conexión o sin VPN, tiempo agotado (3 minutos), respuesta HTTP no 2xx, respuesta cortada (`finish_reason: length`), vacía o con caracteres chinos, japoneses o coreanos (en las pruebas coló alguno en mitad de un texto en español).
- LiteLLM no dice qué modelo hay detrás. Las transcripciones van al proxy de la empresa en Azure (región Germany West Central).
- Certificados: la red de la empresa inspecciona el tráfico con **Netskope**, que firma los certificados con su propia CA (`ca.babel.de.goskope.com`). Windows la tiene, pero Node no, y sin más falla con `SELF_SIGNED_CERT_IN_CHAIN`. Por eso `scripts/start.sh` arranca `api` con `NODE_USE_SYSTEM_CA=1` (Node usa los certificados del sistema; las versiones que no la conocen la ignoran). Nunca usar `NODE_TLS_REJECT_UNAUTHORIZED=0`. Ojo al probar desde Claude Code: su terminal ya trae `NODE_USE_SYSTEM_CA=1`, así que ahí funciona aunque en la de Sergio falle.

### Respaldo (`FallbackTextGenerator`)

- Prueba Babel y, si falla, Claude. Tras un fallo, durante 5 minutos va directo a Claude, para no esperar en cada trozo de una reunión larga a que Babel vuelva a fallar. Cada cambio queda en el log de `api` con el motivo.
- Si Babel devuelve un JSON que no cumple el esquema, o un mapa mental que no se entiende como mindmap, el reintento lo hace Claude (`useFallback` en la petición).
- El resumen guarda el modelo que contestó en el último paso, así que la reunión dice "resumido con Babel-LLM" o con el modelo de Claude.
- Con `CLAUDE_ENABLED=false`, `main.ts` usa `BabelTextGenerator` solo, sin `FallbackTextGenerator`: los reintentos (`useFallback`) los vuelve a hacer Babel y, si Babel falla, la reunión queda en error con su mensaje (se puede continuar después).

### Claude (respaldo, o el único si Babel no está configurado)

El acceso a Claude son dos adaptadores intercambiables según `CLAUDE_PROVIDER`:

1. **`subscription` (por defecto):** usa `@anthropic-ai/claude-agent-sdk` (o `claude -p`) autenticado con la cuenta Pro de Sergio. Según la ayuda oficial, este uso consume los límites de la suscripción y no se cobra por token.
2. **`api`:** usa `@anthropic-ai/sdk` con `ANTHROPIC_API_KEY`, de pago por token. Será la opción obligatoria si algún día la app se publica como producto para otros.

Consideraciones del modo `subscription`:

- Claude Code es un agente completo. Para usarlo como simple generador de texto hay que **desactivar las herramientas y limitar a un turno** (comprobar las opciones exactas en la documentación del SDK). Así no lee archivos ni ejecuta nada.
- Es más lento que una llamada directa a la API. Aceptable para este caso, porque el resumen se genera tras la reunión.
- El plan Pro tiene límites por sesión que se comparten con el chat y con Claude Code. Para no gastarlos de más: Haiku en los trozos, Sonnet solo en el resultado final, y mostrar un error claro si se alcanza el límite, sin reintentos en bucle.
- Autenticación: `CLAUDE_CODE_OAUTH_TOKEN` en `.env` (en una sola línea) o, si está vacío, el inicio de sesión de Claude Code del propio ordenador. El paso a paso está en el `README`.
- La suscripción Pro es de uso individual. No compartir este acceso con otras personas ni usarlo para dar servicio a terceros; para eso, modo `api`.
- Revisar la ayuda oficial antes de decidir, porque las condiciones han cambiado varias veces: `https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan`

## Pipeline de IA

### Modelos

| Papel (`tier`) | Babel | Claude | Uso |
|---|---|---|---|
| `fast` | `Babel-LLM`, razonamiento `low` | `claude-haiku-5-5` | Cada trozo en reuniones largas, el tono breve, el título y la conversación. |
| `main` | `Babel-LLM`, razonamiento `high` | `claude-sonnet-5-5` | Resumen final, tareas, decisiones, mapa mental, materiales de Studio y tono con humor. |

Costes y límites exactos: consultar `https://docs.claude.com` antes de fijar presupuesto, porque cambian.

### Resumen

- Enviar la transcripción al modelo con un prompt que pida **solo JSON** con estas claves: `resumen`, `decisiones`, `tareas` (con `responsable`), `temas`.
- Validar la respuesta con `zod` y reintentar una vez si no cumple el esquema (con Babel de principal, el reintento lo hace Claude).
- Reuniones largas: dividir la transcripción en trozos (por ejemplo por tamaño con algo de solape), resumir cada trozo con el papel `fast` y hacer un resumen final con `main` a partir de los resúmenes parciales.
- Responder siempre en el idioma de la transcripción (por defecto español).

### Mapa mental

- No se crea al resumir. Lo pide el usuario con el botón **Mapa mental** de Studio (`POST /meetings/:id/diagram`, caso de uso `CreateMindmap`), que necesita el resumen (sin él, `409`). **Crear de nuevo**, en el visor, lo sustituye. Por eso una reunión solo se puede continuar si tiene transcripción y le falta el resumen (`canResume`); que no tenga mapa ya no cuenta.
- `DiagramGenerator` pide al modelo (`main`) un **mindmap de Mermaid** a partir del resumen, no de la transcripción completa, y solo el código, sin texto alrededor ni bloques markdown. Si no se entiende como mindmap, lo pide otra vez con `useFallback`; si sigue sin entenderse, lanza `InvalidModelResponseError` y no guarda nada.
- El modelo dibuja la raíz, los temas y las decisiones. La rama de tareas la construye `api/src/domain/mindmap.ts` a partir de los datos (agrupadas por responsable, con fecha límite y "Sin responsable" al final), y después recorta el mapa a 5 ramas en la raíz, 4 hijos por nodo y 3 niveles.
- Colores por responsable: cada persona lleva una clase (`resp-0`, `resp-1`, `resp-2` o `resp-sin`) y el nodo con su nombre, además, `persona`, en una línea aparte debajo del nodo (`:::resp-0 persona`), que es como lo acepta Mermaid. Solo 3 personas con color (tinta azul, lima y grafito, que también se distinguen por lo claros u oscuros que son), porque más colores ya no se distinguen bien. Los mapas anteriores a los colores no traen clases.
- La web **no usa Mermaid**. `web/src/domain/mindmap.ts` lee el código como un árbol, `mindmap-layout.ts` coloca los nodos y `mindmap-canvas.tsx` lo dibuja (con GSAP) a la manera de Gemini Notebook: árbol de izquierda a derecha, raíz y ramas en tinta azul, hojas en lima y curvas azules; un botón redondo en cada rama para plegarla (con el número de hijos si está plegada); arrastrar y acercar; desplegar y plegar todo; y descarga en PNG (`ExportImage` con `HtmlElementSnapshot`). Al pulsar un tema, se le pregunta a la IA por él en Conversar. Los colores de responsable están en `web/src/application/responsible-colors.ts`.
- Ya no hay edición manual del código ni descarga en SVG.

### Prompts base (ajustar al implementar)

- **Sistema (resumen):** "Eres un asistente que resume reuniones. Recibes una transcripción y devuelves únicamente un JSON válido con las claves resumen, decisiones, tareas y temas. No inventes datos que no estén en la transcripción. Si no hay responsable claro en una tarea, usa null."
- **Sistema (mapa mental):** "Recibes el resumen de una reunión y devuelves únicamente código Mermaid válido de tipo mindmap. Sin explicaciones ni bloques de código. Textos cortos, sin caracteres que rompan la sintaxis."

## Aviso legal

Grabar a otras personas en España y la UE exige informarlas y obtener su consentimiento (RGPD). Informarlas es cosa de quien graba: la app no muestra ningún aviso ni pide confirmar el consentimiento antes de grabar o subir un archivo (Sergio quitó la casilla de «Nueva reunión» y no quiere que vuelva). Todo corre en local y el audio no se guarda, pero la transcripción sí se almacena en la base de datos y se envía a la IA para generar el resumen: al proxy de Babel de la empresa y, si falla o no está configurado, a Anthropic. Hay que tenerlo en cuenta con reuniones confidenciales, y por eso conviene poder eliminar reuniones con facilidad.

## Arrancar y comprobar (para Claude Code)

- Primera vez o tras cambiar dependencias: `scripts/setup.sh` (npm en `api` y `web`, `stt/.venv` con `pip`, y `.env` desde `.env.example`).
- Arrancar todo: `scripts/start.sh`, o la configuración `app` de `.claude/launch.json` para verla en el navegador integrado. Compila `api` en cada arranque.
- Comprobar tipos: `npm run typecheck --prefix api` y `npm run typecheck --prefix web`.
- Cambios de esquema: editar `api/src/infrastructure/out/sqlite/schema.ts` y ejecutar `npm run db:generate --prefix api`.
- Docker Desktop puede seguir reteniendo los puertos 3000 y 8000 de la versión anterior aunque su motor no responda; si `api` o `stt` fallan con `EADDRINUSE`, hay que cerrar Docker Desktop.
