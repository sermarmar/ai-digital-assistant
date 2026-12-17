# Asistente de reuniones

Graba desde el navegador el audio de una videollamada (o de cualquier pestaña) y lo transcribe con Whisper en tu ordenador. Mientras grabas puedes ir leyendo lo que se dice en unos subtítulos en directo. Al terminar, genera con IA (Babel, el LLM de la empresa, o Claude si Babel no está configurado o no responde):

- un resumen con decisiones, tareas (con responsable, fecha límite y prioridad), temas, bloqueos y riesgos,
- y, cuando los pides en Studio, un mapa mental que se despliega como el de Gemini Notebook, una infografía, una presentación y otros materiales.

Todo corre en local, sin Docker. El audio no sale de tu ordenador y se borra en cuanto se transcribe. La transcripción sí se guarda en una base de datos SQLite local (`data/reuniones.db`) y se envía a la IA para generar el resumen.

## Requisitos

- **Node.js 22** o posterior.
- **Python 3.10** o posterior (probado con 3.12).
- **Chrome o Edge de escritorio** para grabar. Firefox y Safari no permiten capturar el audio que se comparte.
- **Babel** (opcional): la URL y la clave del proxy LiteLLM de la empresa, las mismas que usa OpenCode. Si las pones en `.env`, Babel es la IA principal.
- **Claude**, de respaldo (o como única IA si no usas Babel), una de estas dos opciones:
  - Una suscripción Pro o superior y [Claude Code](https://code.claude.com) instalado. Es la opción por defecto y no se paga por uso.
  - Una clave de API de Anthropic, que se paga por token.
- Unos **2 GB de disco**: dependencias de Node y Python, y medio GB del modelo de Whisper.

## Arrancar en local

Todo se ejecuta desde la carpeta del proyecto, en tu ordenador. No hace falta Docker.

| Cuándo | Qué hacer |
|---|---|
| Solo la primera vez (y cuando cambien las dependencias) | `scripts/setup.sh` y poner el token de Claude en `.env` |
| Cada vez que quieras usar la app | `scripts/start.sh` y abrir http://localhost:5173 |
| Para pararla | `Ctrl+C` en la terminal de `scripts/start.sh` |

### 1. Instalar (solo la primera vez)

1. Instala las dependencias y crea tu `.env`:

   ```bash
   scripts/setup.sh
   ```

   Instala lo que necesitan `api` y `web` (npm), crea un entorno de Python para `stt` en `stt/.venv` y copia `.env.example` a `.env` si no existe.

2. Genera el token de tu suscripción de Claude:

   ```bash
   claude setup-token
   ```

   Se abre el navegador. Entra con tu cuenta y autoriza. La terminal muestra un token que empieza por `sk-ant-oat01-` y dura un año.

   Si en este ordenador ya has iniciado sesión en Claude Code, puedes saltarte este paso y dejar el token vacío: se usa ese inicio de sesión.

3. Pega el token en `.env`, en la línea `CLAUDE_CODE_OAUTH_TOKEN=`, **en una sola línea**. La terminal suele partirlo en dos, así que únelo sin espacios. En macOS puedes copiarlo entero y ejecutar esto desde la carpeta del proyecto, que quita los saltos de línea y lo escribe por ti:

   ```bash
   TOKEN=$(pbpaste | tr -d '[:space:]'); [[ "$TOKEN" == sk-ant-oat01-* ]] && sed -i '' "s|^CLAUDE_CODE_OAUTH_TOKEN=.*|CLAUDE_CODE_OAUTH_TOKEN=$TOKEN|" .env && echo "Token guardado"; unset TOKEN
   ```

   Deja `ANTHROPIC_API_KEY` vacía.

### 2. Arrancar

Desde la carpeta del proyecto:

```bash
scripts/start.sh
```

Arranca en esa misma terminal las tres partes de la app:

| Parte | Qué hace | Dirección |
|---|---|---|
| `stt` | Transcribe el audio con Whisper | http://127.0.0.1:8001 |
| `api` | Coordina Whisper y la IA, y guarda las reuniones | http://127.0.0.1:3000 |
| `web` | La página que usas en el navegador | http://localhost:5173 |

Primero arrancan `stt` y `api`, y la web no arranca hasta que los dos responden. La primera vez `stt` descarga el modelo de Whisper a `data/models` y tarda unos minutos.

Cuando la terminal muestre `Listo`, abre en Chrome o Edge la dirección que aparece junto a `Local:`, normalmente **http://localhost:5173**. Si ese puerto está ocupado, Vite usa el siguiente libre (5174, 5175…).

### 3. Parar

Pulsa `Ctrl+C` en la terminal de `scripts/start.sh`: se paran las tres partes. Las reuniones están guardadas en `data/reuniones.db` y siguen ahí la próxima vez.

### Arrancar cada parte por separado (opcional)

`scripts/start.sh` hace exactamente esto por ti. Arrancarlas a mano sirve para ver los mensajes de cada parte por separado o reiniciar solo una. Abre tres terminales en la carpeta del proyecto, en este orden:

**Terminal 1, `stt`.** El primer comando carga la configuración de `.env` (modelo e idioma de Whisper):

```bash
set -a; source .env; set +a
```

```bash
HF_HOME="$PWD/data/models" stt/.venv/bin/uvicorn app.main:app --app-dir stt --host 127.0.0.1 --port 8001
```

**Terminal 2, `api`.** Primero se compila y después se arranca:

```bash
npm run build --prefix api
```

```bash
NODE_USE_SYSTEM_CA=1 node --env-file=.env api/dist/main.js
```

`NODE_USE_SYSTEM_CA=1` hace que Node se fíe de los mismos certificados que el sistema. Hace falta en la red de la empresa para llegar a Babel (ver «Problemas frecuentes»).

**Terminal 3, `web`:**

```bash
npm run dev --prefix web
```

Para parar, pulsa `Ctrl+C` en cada terminal. Estos comandos usan los puertos por defecto (8001 y 3000); si los has cambiado en `.env`, usa `scripts/start.sh`.

## Uso

### Grabar una reunión

1. Pulsa **Nueva reunión**.
2. Informa a los participantes de que vas a grabar y marca la casilla de consentimiento (lo exige el RGPD).
   Si la reunión sigue a otra (la daily de un proyecto, por ejemplo), escribe en **Serie** el mismo nombre que usaste la otra vez; la app te sugiere las series que ya existen. El resumen contará qué ha avanzado, qué se ha retrasado y qué se repite desde la última reunión de esa serie.
3. Deja marcado **Grabar también mi micrófono** si quieres que salga tu voz: lo que se comparte solo trae la voz de los demás.
4. Deja marcado **Ver subtítulos en directo mientras grabo** si quieres ir leyendo la reunión mientras dura (más abajo, en [Subtítulos en directo](#subtítulos-en-directo)).
5. Pulsa **Empezar a grabar** y elige qué compartir:

   | Qué eliges | ¿Se graba el audio? |
   |---|---|
   | **Pestaña** (recomendado) | Sí, el de esa pestaña. Marca *Compartir también el audio de la pestaña*. Vale para Meet, Teams web, Zoom web, YouTube… |
   | **Pantalla completa** | En Windows sí, si marcas *Compartir audio del sistema*. En macOS no. |
   | **Ventana** | No. Chrome no comparte el audio de una ventana. |

   Si no se comparte audio, la app te avisa y puedes volver a intentarlo.

6. Pulsa **Detener** al acabar. También se para sola si dejas de compartir desde la barra del navegador. Antes de procesar puedes escuchar la grabación, descargarla o descartarla.
7. Si quieres, escribe un título y pulsa **Procesar reunión**.

Si no escribes título, la IA le pone uno corto en cuanto termina el resumen (mientras tanto aparece como «Reunión sin título»). Pasa lo mismo al subir un archivo. Las reuniones que ya tenían el título que ponía antes la app («Reunión del 17 dic 2026, 13:31» o el nombre del archivo) lo reciben de la IA al arrancar `api`.

### Subtítulos en directo

Con la casilla marcada, debajo de la grabación aparece una caja con lo que se va diciendo, en letra grande. Sirve para seguir la reunión leyendo, por ejemplo si oyes mal.

- Las frases salen entre 3 y 8 segundos después de decirse. Si el ordenador va cargado pueden tardar algo más, y la caja avisa del retraso.
- Lo que sale **resaltado en amarillo** todavía se está transcribiendo y puede cambiar. Una palabra se da por buena cuando sale igual en dos pasadas seguidas.
- Si subes para releer algo, la caja deja de bajar sola. **Ir a lo último** te lleva otra vez al final.
- Con **A−** y **A+** cambias el tamaño de la letra. Es el mismo ajuste que el del cuaderno, y la app lo recuerda.
- Si `stt` deja de responder, la caja lo avisa y la grabación sigue igual.
- Son orientativos y no se guardan. La transcripción de la reunión se hace al terminar, con el audio completo, y sale más precisa.

Por dentro: la web copia la misma mezcla de audio que se graba y, cada 2 segundos de audio nuevo, le manda a `api` el trozo que aún no está confirmado. `api` se lo pasa a `stt`, que lo transcribe con el mismo modelo de Whisper en un modo más rápido. No sale nada de tu ordenador.

### Subir un archivo de audio o vídeo

En la misma pantalla puedes subir un audio (webm, mp3, wav, m4a…) o un vídeo (mp4, mov, webm, mkv…) que ya tengas, de hasta 4 GB. Del vídeo solo se usa el audio.

Mientras se transcribe, `api` guarda el archivo en `data/uploads` y `stt` hace otra copia temporal, así que necesitas en el disco algo más del doble de lo que pesa. Las dos se borran al terminar la transcripción.

### El resultado

La reunión pasa por **Transcribiendo** (Whisper) y **Resumiendo** (la IA) hasta quedar **Lista**. La página se actualiza sola, y puedes cerrarla mientras tanto porque el procesado sigue en `api`. Cuando termina verás:

- **La reunión en 10 segundos**: una frase, tres palabras clave, el semáforo (todo bien, atención o bloqueado) y la reunión en números (duración, decisiones, tareas y bloqueos). Si duró 15 minutos o más y salió como mucho una decisión y dos tareas, te avisa de que **podría haber sido un correo**.
- **Resumen** en 3 líneas, con **Leer entero** si es más largo. Puedes cambiarle el tono: **Serio** (el de siempre), **Breve** o **Con humor**. Los dos últimos los escribe la IA la primera vez que los eliges (el breve, con el modelo rápido; el de humor, con el principal, porque con el rápido salía con poca gracia) y quedan guardados, así que no se vuelven a gastar.
- **Lo que te toca a ti**: elige tu nombre en **Soy** y verás primero solo tus tareas; las del resto, si las pides. La app recuerda tu nombre en el navegador.
- **Tarjetas** que se deslizan en horizontal, una por tarea (prioridad, responsable o "Sin responsable", fecha límite y contexto) y otra por decisión (por qué, qué se descartó y quién decidió). Cada tarea se puede **marcar como hecha**.
- **Momentos clave** en una línea de tiempo. Al pulsar uno, o el minuto de una tarea o de un tema, se abre la transcripción en ese punto.
- Cerrado hasta que lo abras: **bloqueos, riesgos y temas abiertos**, **cambios desde la reunión anterior** (si tiene serie) y **temas con el tiempo dedicado** a cada uno.
- **Descargas** en Markdown y JSON. El mapa mental y la infografía se descargan como imagen desde Studio.
- **Eliminar reunión**, que borra la transcripción, el resumen, el mapa mental y el cuaderno.

### El cuaderno de la reunión

Cada reunión con transcripción se abre como un cuaderno, a la manera de Gemini Notebook, pensado para seguir la reunión leyendo. Tiene cuatro pestañas, y al volver a una sigue donde la dejaste:

- **Huella de voz**, arriba: cuánto se habló a lo largo de la reunión, con los momentos clave marcados. Al pulsar (o recorrerla con las flechas y Enter) se va a ese momento de la transcripción.
- **Fuente**: la transcripción con su guía (la frase de 10 segundos y las palabras clave) y un buscador que no distingue acentos. Cada salto a un minuto lo marca en amarillo durante unos segundos, y un botón te devuelve a la pestaña de la que venías. Con **A−** y **A+**, junto a las pestañas, se cambia el tamaño del texto, y la app lo recuerda.
- **Resumen**: lo descrito en el apartado anterior, con una caja para preguntar siempre a mano.
- **Conversar**: preguntas a la IA sobre la reunión. Responde solo con lo que hay en la transcripción y cada dato lleva un número: al pulsarlo se ve la cita y se va a ese minuto. Una respuesta se puede guardar como nota o copiar, y la conversación queda guardada hasta que la borres.
- **Studio**: materiales que prepara la IA y que se quedan en el cuaderno. **Mapa mental** (ver el apartado siguiente), **Presentación** (diapositivas que pasan solas, sin audio), **Infografía** (la reunión en una página, con las cifras en grande, las ideas clave, el plan paso a paso y el siguiente paso; se puede descargar como imagen PNG), **Informe** para quien no estuvo, **Tarjetas** de pregunta y respuesta, **Cuestionario** con explicación de cada respuesta, **Preguntas frecuentes** y **Glosario** (que avisa de las palabras que Whisper parece haber entendido mal). También puedes escribir tus propias notas.

La barra lateral se puede plegar para dejar más sitio.

### El mapa mental

El mapa mental no se hace solo al resumir: lo dibuja la IA a partir del resumen la primera vez que pulsas **Mapa mental** en Studio, y se abre en cuanto está (suele tardar unos segundos). Después aparece en la lista de Studio y se abre al momento. Se parece al de Gemini Notebook:

- Un árbol que crece de izquierda a derecha: el tema de la reunión en lila, las ramas en azul y lo que cuelga de ellas en verde.
- El botón redondo junto a cada tema lo pliega o lo despliega. Plegado, muestra cuántos temas tiene dentro. Al abrirlo se ven la raíz, sus ramas y lo que cuelga de ellas; lo más profundo empieza plegado.
- Al pulsar un tema, la IA te cuenta en **Conversar** qué se dijo de él en la reunión.
- Botones a la izquierda: **Desplegar todo**, **Plegar todo**, acercar, alejar, **Ver el mapa entero** y **Descargar como imagen** (un PNG del mapa tal como lo tengas, con lo plegado plegado).
- El mapa se mueve arrastrando, con la rueda del ratón o con las flechas del teclado. Se acerca y se aleja con Ctrl y la rueda (o pellizcando en el panel táctil) y con las teclas + y −.
- Para que se lea bien, salen como mucho 5 ramas de la raíz, 4 hijos por tema y 3 niveles; lo que sobra se resume en «y N más». Las tareas van agrupadas por responsable, con su fecha límite y un color por persona (como mucho 3 personas con color) y «Sin responsable» en gris. La leyenda está abajo.
- **Crear de nuevo** le pide a la IA otro mapa, que sustituye al anterior. Los mapas que se hicieron antes de este cambio se conservan y se abren igual; los más antiguos no tienen colores por responsable hasta que se crean de nuevo.

### Seguimiento de tareas

- **Tareas pendientes**, en la barra lateral: las de todas las reuniones, con un aviso suave para las que llevan más de 2 semanas sin moverse. Puedes ver solo las tuyas (las de tu nombre en **Soy**) y marcarlas como hechas desde ahí.
- Al preparar una reunión nueva, si escribes en **Serie** el nombre de una que ya existe, verás **lo que quedó pendiente la última vez** y podrás marcar lo que ya esté hecho.

## Babel y Claude

Si en `.env` están `BABEL_BASE_URL` y `BABEL_API_KEY`, la app usa **Babel** para todo (resumen, tonos, conversación, mapa mental y materiales de Studio) y **Claude solo de respaldo**:

- Si Babel no responde (sin red o sin VPN, error del servidor, tiempo agotado) o devuelve algo inservible (vacío, cortado, con caracteres de otro alfabeto o un JSON que no cumple el formato), esa petición la hace Claude.
- Después de un fallo de Babel, durante 5 minutos todo va directo a Claude, para no esperar a que Babel vuelva a fallar en cada trozo de una reunión larga.
- Cada vez que pasa a Claude, la terminal de `scripts/start.sh` lo dice y explica el motivo.
- Debajo del título de la reunión verás qué modelo la resumió: `Babel-LLM` o el de Claude.

Los valores de Babel están en la configuración de OpenCode (`~/.config/opencode/opencode.json`, proveedor `babel-litellm`): `baseURL` va en `BABEL_BASE_URL` y `apiKey` en `BABEL_API_KEY`. Si los dejas vacíos, la app usa solo Claude, como antes.

**Desactivar Claude.** Con `CLAUDE_ENABLED=false` en `.env`, la app usa solo Babel y no hay respaldo: si Babel falla, la reunión queda en error con el motivo, y cuando Babel vuelva puedes pulsar **Continuar** para hacer el resumen sin volver a transcribir. Para activar Claude otra vez, pon `CLAUDE_ENABLED=true` y vuelve a arrancar con `scripts/start.sh`. Al arrancar, la terminal dice qué IA está usando.

## Claude: suscripción o API

| | `subscription` (por defecto) | `api` |
|---|---|---|
| Cómo se paga | Con tu plan de Claude, sin coste por token | Por token, con la clave de API |
| Qué poner en `.env` | `CLAUDE_CODE_OAUTH_TOKEN` (o nada, si usas el inicio de sesión de Claude Code) | `ANTHROPIC_API_KEY` |
| Límites | Los de tu plan, compartidos con el chat y Claude Code | Los de tu cuenta de API |

Para cambiar de modo, edita `CLAUDE_PROVIDER` en `.env` y vuelve a arrancar con `scripts/start.sh`.

Algunas notas:

- En modo `subscription`, `ANTHROPIC_API_KEY` no se usa aunque tenga valor, así que no te cobrarán por error.
- Para gastar poco del plan, las reuniones largas (más de unos 25 minutos) se trocean: Haiku resume cada trozo y Sonnet hace el resumen final. Si llegas al límite del plan, la reunión muestra el aviso y no se reintenta en bucle.
- La suscripción es de uso personal. Si la app la van a usar otras personas, usa el modo `api`.

## Configuración (`.env`)

| Variable | Para qué sirve | Por defecto |
|---|---|---|
| `BABEL_BASE_URL` | Dirección del proxy de Babel, terminada en `/v1`. Vacía: solo Claude | vacía |
| `BABEL_API_KEY` | Clave de Babel | vacía |
| `BABEL_MODEL` | Modelo de Babel | `Babel-LLM` |
| `CLAUDE_ENABLED` | `false` desactiva Claude: con Babel, sin respaldo | `true` |
| `CLAUDE_PROVIDER` | `subscription` o `api` | `subscription` |
| `CLAUDE_CODE_OAUTH_TOKEN` | Token de `claude setup-token` (modo `subscription`) | vacío |
| `ANTHROPIC_API_KEY` | Clave de API (modo `api`) | vacía |
| `MODEL_FAST` | Modelo para los trozos de reuniones largas | `claude-haiku-5-5` |
| `MODEL_MAIN` | Modelo para el resumen final, el mapa mental y Studio | `claude-sonnet-5-5` |
| `STT_URL` | Dirección de `stt`; su puerto es en el que arranca | `http://127.0.0.1:8001` |
| `WHISPER_MODEL` | `small`, `medium` o `large-v3`: más grande es más preciso y más lento | `small` |
| `WHISPER_LANGUAGE` | Idioma del audio; si se deja vacío, se detecta solo | `es` |
| `DATABASE_PATH` | Archivo de SQLite, relativo a la carpeta del proyecto | `./data/reuniones.db` |
| `UPLOADS_DIR` | Carpeta donde espera el archivo subido mientras se transcribe | `./data/uploads` |
| `API_PORT` | Puerto de `api` | `3000` |

`stt` y `api` solo escuchan en `127.0.0.1`, y Vite solo en `localhost`: no se puede acceder desde otros equipos de la red.

## Arquitectura

```
Navegador ──► web (Vite :5173) ──/api──► api (Node + Fastify :3000) ──► stt (Whisper :8001)
                                              │                      └──► Babel, o Claude de respaldo
                                              └──► data/reuniones.db (SQLite)
```

| Parte | Tecnología | Función |
|---|---|---|
| `web` | React, TypeScript, Vite, Tailwind, GSAP | Grabación, subtítulos en directo, resultados, cuaderno, historial y descargas |
| `api` | Node.js, TypeScript, Fastify, Drizzle, SQLite (`better-sqlite3`), SDK de Claude | Coordina la transcripción y la IA, y guarda las reuniones |
| `stt` | Python, FastAPI, faster-whisper | Convierte el audio en texto, en local (también los subtítulos en directo) |

Las tres partes siguen arquitectura hexagonal:

- `domain/`: entidades y reglas, sin dependencias.
- `application/`: casos de uso y puertos, que son las interfaces de lo que se necesita del exterior.
- `infrastructure/`: adaptadores que implementan esos puertos (SQLite, Whisper, Babel, Claude, HTTP…).
- `main.ts` / `main.py` / `main.tsx`: el único sitio donde se conecta todo.

Las reglas detalladas están en [CLAUDE.md](CLAUDE.md).

## Desarrollo

`scripts/start.sh` ya arranca la web con recarga en caliente: los cambios en `web/` se ven al momento. Si cambias `api/` o `stt/`, para con `Ctrl+C` y vuelve a ejecutar `scripts/start.sh` (compila `api` cada vez que arranca). Si las tienes arrancadas por separado, basta con reiniciar la parte que hayas cambiado.

**Comprobar tipos:**

```bash
npm run typecheck --prefix api
```

```bash
npm run typecheck --prefix web
```

**Cambios en la base de datos.** Edita `api/src/infrastructure/out/sqlite/schema.ts` y genera la migración. Se aplica sola al arrancar `api`.

```bash
npm run db:generate --prefix api
```

**Nuevas dependencias.** Tras cambiar `package.json` o `stt/requirements.txt`, vuelve a ejecutar `scripts/setup.sh`.

## Datos y privacidad

- Todo se guarda en la carpeta `data/`: la base de datos (`reuniones.db`), el modelo de Whisper (`models/`) y, solo mientras se transcribe, el archivo subido (`uploads/`).
- **El audio no se guarda**: se borra en cuanto se transcribe. Si `api` se para a medias, se borra al volver a arrancar.
- **Los subtítulos en directo tampoco**: los trozos de audio van de la web a `stt` (en tu ordenador), se transcriben y se descartan. No llegan a la IA.
- La **transcripción se envía a la IA** para generar el resumen: al proxy de Babel de la empresa (en Azure) si está configurado y, si falla o no lo está, a Anthropic. Tenlo en cuenta con reuniones confidenciales y elimina las que no necesites.
- En España y la UE (RGPD) tienes que informar a las personas que grabas y obtener su consentimiento.
- Para **borrar todas las reuniones** de forma irreversible, para la app y borra la base de datos (en el siguiente arranque se crea vacía):

  ```bash
  rm data/reuniones.db*
  ```

## Problemas frecuentes

**«El archivo no tiene pista de audio»**: el vídeo que has subido no tiene sonido (por ejemplo, una grabación de pantalla sin audio).

**Los subtítulos van con retraso**: es normal que salgan entre 3 y 8 segundos después de decirse, porque Whisper necesita oír un poco de cada frase. Si el ordenador va cargado (por ejemplo, con la videollamada y muchas pestañas), la caja avisa y pueden tardar hasta unos 10 segundos. También cuenta `WHISPER_MODEL`: con `medium` o `large-v3` tardan más que con `small`.

**«No se ha compartido audio»**: elegiste una ventana o no marcaste la opción de compartir el audio. Vuelve a grabar eligiendo una pestaña y marcando *Compartir también el audio de la pestaña*.

**No aparece la sección «Grabar»**: el navegador no es compatible. Usa Chrome o Edge de escritorio, o sube un archivo de audio o vídeo.

**En macOS no se oye a los demás**: macOS no deja compartir el audio del sistema desde el navegador. Graba la **pestaña** de la videollamada (Meet, Teams web, Zoom web) en lugar de la aplicación de escritorio.

**«No se ha podido autenticar con la suscripción de Claude»**: el token falta, está incompleto (tiene que estar en una sola línea) o ha caducado. Genera otro con `claude setup-token`, pégalo en `.env` y vuelve a arrancar.

**«Se ha alcanzado el límite de uso de Claude»**: has gastado el límite de tu plan en este periodo. Espera a que se renueve o cambia al modo `api`.

**En la terminal sale «Babel ha fallado; se usa Claude…»**: la app sigue funcionando con Claude, y el motivo va al final del mensaje. «No se ha podido conectar con Babel» suele ser falta de red o de VPN. «Error 401» quiere decir que la clave de `BABEL_API_KEY` no vale: cópiala otra vez de la configuración de OpenCode. Si siempre falla y prefieres no esperar, deja vacías `BABEL_BASE_URL` y `BABEL_API_KEY` y la app usará solo Claude.

**«Node no se fía del certificado» o `SELF_SIGNED_CERT_IN_CHAIN` al llamar a Babel**: la red de la empresa inspecciona el tráfico (Netskope) y firma los certificados con su propia CA. Windows la conoce porque la instala TI, pero Node no. `scripts/start.sh` ya arranca `api` con `NODE_USE_SYSTEM_CA=1` para que use los certificados del sistema; si arrancas `api` a mano, añádelo tú (ver «Arrancar cada parte por separado»). No desactives la comprobación de certificados (`NODE_TLS_REJECT_UNAUTHORIZED=0`): dejaría la conexión al descubierto.

**Con Claude desactivado, la reunión queda en error («No se ha podido conectar con Babel» u otro motivo)**: no hay respaldo, así que el fallo de Babel llega a la reunión. Cuando Babel vuelva, pulsa **Continuar**: hace el resumen sin volver a transcribir. Si quieres respaldo, pon `CLAUDE_ENABLED=true` y vuelve a arrancar.

**La transcripción tarda mucho**: Whisper corre en la CPU. Con el modelo `small` en un Intel Core i7 de 6 núcleos tarda aproximadamente el 70 % de la duración del audio: una reunión de una hora tarda unos 40 minutos. `medium` y `large-v3` son más precisos pero bastante más lentos.

**Al arrancar se queda en «Esperando a que arranquen api y stt»**: la primera vez `stt` descarga el modelo de Whisper y tarda unos minutos. La web no arranca hasta que `api` y `stt` responden; si alguno se cae al arrancar, el script dice cuál, para el resto y el motivo queda en los mensajes de encima.

**El log de `stt` se llena de `GET /health` y `GET /v1/models 404`**: es otro programa buscando un servidor de modelos local, por ejemplo OpenCode. Suelen probar el puerto 8000, por eso `stt` usa el 8001. Si te pasa en otro puerto, cambia el de `STT_URL` en `.env`. No afecta a la transcripción.

**Aparece «Aborted!» en la terminal**: es `stt`, que ha recibido Ctrl+C mientras cargaba el modelo de Whisper. Solo pasa al parar la app mientras arranca; no es un fallo.

**`address already in use` (EADDRINUSE) al arrancar**: otro programa usa el puerto 3000 o el 8001 (por ejemplo, Docker Desktop con los contenedores de la versión anterior retiene el 3000). Cierra ese programa o cambia `API_PORT` o el puerto de `STT_URL` en `.env`. Si el 5173 está ocupado, Vite usa el siguiente libre y te lo dice en la terminal.
