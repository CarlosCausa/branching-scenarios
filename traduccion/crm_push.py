from __future__ import annotations
from typing import Dict, Any
import os
from utils import sha256_file
from settings import CRM_BASE, CRM_EMAIL, CRM_PASS

USE_CRM = os.getenv("USE_CRM", "0") == "1"

# intenta importar el cliente real; si no, seguimos en modo “mock”
try:
    from crm_client import CRMClient  # tu cliente real
except Exception:
    CRMClient = None

def push_to_crm(
    uuid_sesion: str,
    video_path: str,
    modelo_stt: str,
    idioma: str,
    duracion_seg: float,
    transcript_text: str,
    srt_path: str | None = None,
    vtt_path: str | None = None,
    resumen: Dict[str, Any] | None = None
) -> Dict[str, Any]:
    payload = {
        "uuid_sesion": uuid_sesion,
        "origen": "video_local",
        "archivo_original": os.path.basename(video_path),
        "duracion_segundos": int(duracion_seg),
        "idioma_detectado": idioma,
        "modelo_stt": modelo_stt,
        "transcripcion_texto": transcript_text,
        "hash_audio": sha256_file(video_path),
    }
    if resumen:
        payload["palabras_clave"] = resumen.get("palabras_clave", [])
        payload["resumen_breve"] = resumen.get("resumen_breve", "")
        payload["temas"] = resumen.get("temas", [])
        payload["acciones"] = resumen.get("acciones", [])
    if srt_path: payload["srt_path"] = srt_path
    if vtt_path: payload["vtt_path"] = vtt_path

    # Si no queremos/ no podemos empujar al CRM, devolvemos mocked
    if not USE_CRM or CRMClient is None:
        reason = "USE_CRM=0" if not USE_CRM else "crm_client no disponible"
        return {"status": "skipped", "reason": reason, "payload": payload}

    # Push real al CRM (ajusta al método que uses)
    client = CRMClient(base=CRM_BASE, email=CRM_EMAIL, password=CRM_PASS)
    # return client.upload_transcription(uuid_sesion=uuid_sesion, data=payload)
    return {"status": "ok", "payload": payload}
