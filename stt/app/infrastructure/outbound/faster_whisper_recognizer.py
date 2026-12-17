from typing import BinaryIO

import av
from faster_whisper import WhisperModel

from app.domain.caption import CaptionPhrase, CaptionWord
from app.domain.errors import NoAudioTrackError, UnreadableAudioError
from app.domain.transcript import Transcript, TranscriptSegment


class FasterWhisperRecognizer:
    def __init__(self, model_size: str, device: str, compute_type: str) -> None:
        # La primera vez descarga el modelo de Hugging Face a HF_HOME (scripts/start.sh lo apunta a data/models)
        self._model = WhisperModel(model_size, device=device, compute_type=compute_type)

    def recognize(self, audio: BinaryIO, language: str | None) -> Transcript:
        try:
            # Un vídeo puede no traer audio, y Whisper fallaría con un error poco claro
            with av.open(audio, mode="r", metadata_errors="ignore") as container:
                if not container.streams.audio:
                    raise NoAudioTrackError()
            audio.seek(0)
            # vad_filter salta los silencios, que es donde Whisper suele inventarse frases
            segments, info = self._model.transcribe(audio, language=language, vad_filter=True)
            # segments es un generador: la transcripción ocurre al recorrerlo
            segments = [
                TranscriptSegment(start_seconds=s.start, end_seconds=s.end, text=s.text.strip())
                for s in segments
            ]
        except av.error.FFmpegError as error:  # av (PyAV) viene con faster-whisper y decodifica el audio
            raise UnreadableAudioError() from error

        return Transcript(
            text=" ".join(s.text for s in segments),
            language=info.language,
            duration_seconds=info.duration,
            segments=segments,
        )

    # Subtítulos en directo: el mismo modelo, ajustado para tardar poco en ventanas de unos segundos
    def recognize_phrases(self, audio: BinaryIO, language: str | None, prompt: str | None) -> list[CaptionPhrase]:
        try:
            segments, _info = self._model.transcribe(
                audio,
                language=language,
                initial_prompt=prompt,
                # Búsqueda voraz y sin reintentos a otra temperatura: más rápido y, sobre todo, la
                # misma respuesta para el mismo audio, que es lo que necesita la web para confirmar el texto
                beam_size=1,
                temperature=0.0,
                condition_on_previous_text=False,
                # Los tiempos de cada palabra le sirven a la web para no repetir lo que ya ha mostrado
                word_timestamps=True,
                # Sin voz, no hay nada que transcribir (y Whisper no se inventa frases); las pausas
                # de medio segundo ya separan frases
                vad_filter=True,
                vad_parameters={"min_silence_duration_ms": 500},
            )
            phrases = [
                CaptionPhrase(
                    words=[
                        CaptionWord(start_seconds=w.start, end_seconds=w.end, text=w.word.strip())
                        for w in (s.words or [])
                        if w.word.strip()
                    ]
                )
                for s in segments
            ]
        except av.error.FFmpegError as error:
            raise UnreadableAudioError() from error
        return [phrase for phrase in phrases if phrase.words]
