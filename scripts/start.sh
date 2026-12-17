#!/usr/bin/env bash
# Arranca la app en local: stt (Whisper), api y web. Ctrl+C los para los tres.
set -euo pipefail
cd "$(dirname "$0")/.."

# En Windows, venv deja los ejecutables en Scripts/ en lugar de bin/
VENV_BIN=stt/.venv/bin
[[ -d stt/.venv/Scripts ]] && VENV_BIN=stt/.venv/Scripts

[[ -f .env ]] || { echo "Falta .env: ejecuta antes scripts/setup.sh"; exit 1; }
# Se comprueba uvicorn y no solo la carpeta, porque el entorno puede existir sin los paquetes instalados
[[ -x "$VENV_BIN/uvicorn" ]] || { echo "Falta el entorno de Python de stt: ejecuta antes scripts/setup.sh"; exit 1; }

# stt lee su configuración (WHISPER_*) del entorno; api la lee él mismo con --env-file
set -a
source .env
set +a

npm run build --prefix api

# Los procesos en segundo plano no reciben Ctrl+C, así que se paran aquí al salir
trap 'kill $(jobs -p) 2>/dev/null' EXIT INT TERM

# Los puertos salen de .env: el de stt, del final de STT_URL (http://127.0.0.1:8001)
STT_PORT="${STT_URL##*:}"
API_PORT="${API_PORT:-3000}"

# Espera a que un servicio responda. Si su proceso termina antes, lo dice y sale (y el trap para el resto)
wait_for() {
  local name=$1 pid=$2 url=$3
  until curl -s -o /dev/null "$url"; do
    if ! kill -0 "$pid" 2>/dev/null; then
      echo "$name se ha parado al arrancar: el motivo está en los mensajes de arriba."
      exit 1
    fi
    sleep 1
  done
}

# La primera vez descarga el modelo de Whisper a data/models, y tarda unos minutos
HF_HOME="$PWD/data/models" "$VENV_BIN/uvicorn" app.main:app --app-dir stt --host 127.0.0.1 --port "$STT_PORT" &
STT_PID=$!
# NODE_USE_SYSTEM_CA: api usa los certificados de confianza del sistema, como el navegador.
# La red de la empresa inspecciona el tráfico (Netskope) y firma los certificados con su propia
# CA, que TI instala en el sistema pero que Node no trae; sin esto, Babel falla con
# SELF_SIGNED_CERT_IN_CHAIN. Las versiones de Node que no la conocen la ignoran.
NODE_USE_SYSTEM_CA=1 node --env-file=.env api/dist/main.js &
API_PID=$!

# La web va la última, cuando api y stt ya responden. Si no, una pestaña que siga abierta
# pide datos a api antes de tiempo: Vite llena la terminal de ECONNREFUSED y la página se
# queda con el error hasta que la recargas.
echo "Esperando a que arranquen api y stt (la primera vez stt descarga el modelo de Whisper y tarda unos minutos)…"
wait_for api "$API_PID" "http://127.0.0.1:$API_PORT/health"
wait_for stt "$STT_PID" "http://127.0.0.1:$STT_PORT/health"

# Vite redirige /api a esta dirección (ver web/vite.config.ts)
API_URL="http://127.0.0.1:$API_PORT" npm run dev --prefix web &

echo "Listo. Abre en Chrome o Edge la dirección que muestra Vite (normalmente http://localhost:5173). Ctrl+C para parar."
wait
