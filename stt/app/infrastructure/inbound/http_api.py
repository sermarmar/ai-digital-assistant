import logging
from typing import Annotated

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.responses import JSONResponse

from app.application.ports.inbound.transcribe_audio import TranscribeAudioUseCase
from app.application.ports.inbound.transcribe_window import TranscribeWindowUseCase
from app.domain.caption import CaptionWord
from app.domain.errors import EmptyAudioError, NoAudioTrackError, UnreadableAudioError
from app.domain.transcript import Transcript

_WINDOW_PATH = "/transcribe-window"


def create_http_app(
    transcribe_audio: TranscribeAudioUseCase, transcribe_window: TranscribeWindowUseCase, model_name: str
) -> FastAPI:
    app = FastAPI(title="stt")
    # Mientras se graba llega una ventana cada pocos segundos: sin esto, llenarían la terminal
    logging.getLogger("uvicorn.access").addFilter(_SkipPath(_WINDOW_PATH))

    async def bad_audio(_request: Request, error: Exception) -> JSONResponse:
        return JSONResponse(status_code=400, content={"error": str(error)})

    app.add_exception_handler(EmptyAudioError, bad_audio)
    app.add_exception_handler(UnreadableAudioError, bad_audio)
    app.add_exception_handler(NoAudioTrackError, bad_audio)

    @app.get("/health")
    def health() -> dict:
        return {"ok": True, "model": model_name}

    # Función síncrona a propósito: FastAPI la ejecuta en un hilo aparte
    # y Whisper no bloquea el resto de peticiones (por ejemplo /health)
    @app.post("/transcribe")
    def transcribe(
        audio: Annotated[UploadFile, File()],
        language: Annotated[str | None, Form()] = None,
    ) -> dict:
        # audio.file es un archivo temporal en disco: no se lee entero en memoria, que un vídeo puede pesar varios GB
        transcript = transcribe_audio.execute(audio.file, language)
        return _to_json(transcript)

    # Subtítulos en directo: una ventana corta de audio (WAV de unos segundos) y el texto dicho
    # justo antes. Devuelve las palabras con sus tiempos desde el principio de la ventana.
    @app.post(_WINDOW_PATH)
    def transcribe_short_window(
        audio: Annotated[UploadFile, File()],
        language: Annotated[str | None, Form()] = None,
        prompt: Annotated[str | None, Form()] = None,
    ) -> dict:
        words = transcribe_window.execute(audio.file, language, prompt)
        return {"words": [_word_to_json(word) for word in words]}

    return app


class _SkipPath(logging.Filter):
    def __init__(self, path: str) -> None:
        super().__init__()
        self._path = path

    def filter(self, record: logging.LogRecord) -> bool:
        return self._path not in record.getMessage()


def _word_to_json(word: CaptionWord) -> dict:
    return {"startSeconds": word.start_seconds, "endSeconds": word.end_seconds, "text": word.text}


# Mismo formato (camelCase) que el tipo Transcript del servicio api
def _to_json(transcript: Transcript) -> dict:
    return {
        "text": transcript.text,
        "language": transcript.language,
        "durationSeconds": transcript.duration_seconds,
        "segments": [
            {"startSeconds": s.start_seconds, "endSeconds": s.end_seconds, "text": s.text}
            for s in transcript.segments
        ],
    }
