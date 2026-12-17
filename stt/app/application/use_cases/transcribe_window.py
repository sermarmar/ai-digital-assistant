from typing import BinaryIO

from app.application.ports.outbound.caption_recognizer import CaptionRecognizer
from app.domain.caption import CaptionWord, is_known_hallucination
from app.domain.errors import EmptyAudioError

# El texto anterior solo da contexto: Whisper admite poco, y uno largo hace que repita frases
_MAX_PROMPT_CHARS = 300


class TranscribeWindow:
    def __init__(self, recognizer: CaptionRecognizer, default_language: str | None) -> None:
        self._recognizer = recognizer
        self._default_language = default_language

    def execute(self, audio: BinaryIO, language: str | None = None, prompt: str | None = None) -> list[CaptionWord]:
        if not audio.read(1):
            raise EmptyAudioError()
        audio.seek(0)
        phrases = self._recognizer.recognize_phrases(
            audio, language or self._default_language, _last_chars(prompt, _MAX_PROMPT_CHARS)
        )
        return [word for phrase in phrases if not is_known_hallucination(phrase) for word in phrase.words]


def _last_chars(text: str | None, limit: int) -> str | None:
    text = (text or "").strip()
    if len(text) <= limit:
        return text or None
    # Se corta por un espacio para no dejar media palabra al principio
    cut = text[-limit:]
    return cut[cut.find(" ") + 1 :] if " " in cut else cut
