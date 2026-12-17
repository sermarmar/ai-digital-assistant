from typing import BinaryIO, Protocol

from app.domain.caption import CaptionWord


class TranscribeWindowUseCase(Protocol):
    def execute(self, audio: BinaryIO, language: str | None = None, prompt: str | None = None) -> list[CaptionWord]:
        """Las palabras de una ventana corta de audio, para los subtítulos en directo.
        Si no se indica idioma, se usa el idioma por defecto del servicio."""
        ...
