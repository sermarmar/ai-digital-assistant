# Subtítulos en directo: lo que se ha dicho en una ventana corta de audio, palabra a palabra.
# No se guardan; la transcripción de la reunión se hace al final con el audio completo.
from dataclasses import dataclass


@dataclass(frozen=True)
class CaptionWord:
    # Segundos desde el principio de la ventana
    start_seconds: float
    end_seconds: float
    text: str


@dataclass(frozen=True)
class CaptionPhrase:
    """Un tramo seguido de voz, tal como lo separa Whisper."""

    words: list[CaptionWord]

    @property
    def text(self) -> str:
        return " ".join(word.text for word in self.words)


# Frases que Whisper se inventa en español cuando oye ruido o música: vienen de los subtítulos
# con los que se entrenó. En directo confunden mucho a quien lee, así que se quitan.
_KNOWN_HALLUCINATIONS = ("amara.org", "subtítulos realizados por", "subtítulos por la comunidad")


def is_known_hallucination(phrase: CaptionPhrase) -> bool:
    text = phrase.text.lower()
    return any(pattern in text for pattern in _KNOWN_HALLUCINATIONS)
