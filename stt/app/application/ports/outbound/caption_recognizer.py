from typing import BinaryIO, Protocol

from app.domain.caption import CaptionPhrase


class CaptionRecognizer(Protocol):
    def recognize_phrases(self, audio: BinaryIO, language: str | None, prompt: str | None) -> list[CaptionPhrase]:
        """Transcribe una ventana corta de audio (unos segundos), deprisa y con los tiempos de cada palabra.
        prompt es el texto que se dijo justo antes, para que Whisper siga el hilo.
        Lanza UnreadableAudioError si no puede decodificar el audio."""
        ...
