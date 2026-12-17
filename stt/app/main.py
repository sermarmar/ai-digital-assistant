# Raíz de composición: el único sitio que conoce todas las piezas y las conecta.
from app.application.use_cases.transcribe_audio import TranscribeAudio
from app.application.use_cases.transcribe_window import TranscribeWindow
from app.config import load_config
from app.infrastructure.inbound.http_api import create_http_app
from app.infrastructure.outbound.faster_whisper_recognizer import FasterWhisperRecognizer

config = load_config()

# 1. Adaptador de salida (carga el modelo de Whisper en memoria al arrancar)
recognizer = FasterWhisperRecognizer(config.model_size, config.device, config.compute_type)

# 2. Casos de uso, que reciben el adaptador a través de sus puertos. Los dos usan el mismo
# modelo ya cargado: la reunión completa y las ventanas cortas de los subtítulos en directo
transcribe_audio = TranscribeAudio(recognizer, config.default_language)
transcribe_window = TranscribeWindow(recognizer, config.default_language)

# 3. Adaptador de entrada (uvicorn sirve este objeto `app`)
app = create_http_app(transcribe_audio, transcribe_window, config.model_size)
