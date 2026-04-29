# stt_openai.py
from __future__ import annotations
import io
from typing import Dict, Any
from openai import OpenAI
from settings import OPENAI_API_KEY, OPENAI_TRANSCRIBE_MODEL, DEFAULT_LANGUAGE

# Cliente OpenAI con tu API Key desde settings.py
client = OpenAI(api_key=OPENAI_API_KEY)

def transcribe_chunk_bytes(
    b: bytes,
    filename: str,
    language: str = DEFAULT_LANGUAGE,
    prompt: str | None = None,
    temperature: float = 0.0
) -> Dict[str, Any]:
    """
    Transcribe un chunk de audio usando el modelo definido en OPENAI_TRANSCRIBE_MODEL (.env).
    - b: bytes del audio (wav 16k mono)
    - filename: nombre (solo referencia, no importa el contenido)
    - language: idioma esperado (ej. 'es')
    - prompt: glosario/vocabulario de contexto (opcional)
    - temperature: 0.0 = conservador (más exacto), >0 = más creativo
    """
    f = io.BytesIO(b)
    f.name = filename

    tr = client.audio.transcriptions.create(
        file=f,
        model=OPENAI_TRANSCRIBE_MODEL,
        language=language,
        response_format="json",
        prompt=prompt,
        temperature=temperature,
    )
    return tr if isinstance(tr, dict) else tr.model_dump()


def transcribe_chunk_bytes_with_model(
    b: bytes,
    filename: str,
    model: str,
    language: str = DEFAULT_LANGUAGE,
    prompt: str | None = None,
    temperature: float = 0.0
) -> Dict[str, Any]:
    """
    Variante que permite elegir el modelo explícitamente.
    Útil para benchmarks o fallback (ej: probar gpt-4o-transcribe en chunks difíciles).
    """
    f = io.BytesIO(b)
    f.name = filename

    tr = client.audio.transcriptions.create(
        file=f,
        model=model,
        language=language,
        response_format="json",
        prompt=prompt,
        temperature=temperature,
    )
    return tr if isinstance(tr, dict) else tr.model_dump()


def detect_language(_: str, default_lang: str = DEFAULT_LANGUAGE) -> str:
    """
    Placeholder de detección de idioma.
    Por ahora devolvemos default_lang, porque los modelos STT ya autodetectan idioma bastante bien.
    Se puede mejorar con un pase de GPT-4o o langdetect si lo necesitas.
    """
    return default_lang
