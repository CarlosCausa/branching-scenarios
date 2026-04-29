#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
transcribe_and_push.py — Video/Audio → STT OpenAI → TXT/SRT/VTT → CRM
- SIN diarización (no requiere Hugging Face).
- Chunking con solapamiento (evita cortar palabras).
- Prompt = léxico (lexicon.txt) + reglas fonéticas (canon_map.txt) → mejor precisión.
- Post-corrección con canon_map para blindar la salida.
- Enriquecimiento (resumen/keywords) y push al CRM (mock/real).
- Debug opcional: --debug_lexicon guarda el prompt usado en out/_prompt_used.txt
"""

from __future__ import annotations
import argparse, os, json, sys, re
from typing import List, Tuple

from settings import (
    TMP_DIR,
    CHUNK_MAX_SECS,
    DEFAULT_LANGUAGE,
    OPENAI_TRANSCRIBE_MODEL,
)
from audio_utils import (
    extract_wav_mono16k,
    get_wav_duration,
    cut_wav_segment,
)
from srt_utils import write_srt, write_vtt
from stt_openai import transcribe_chunk_bytes
from enrich import enrich_transcript
from crm_push import push_to_crm
from tqdm import tqdm


# ——————————————————————————————————————————————————————————
# Helpers
# ——————————————————————————————————————————————————————————
def _read_bytes(path: str) -> bytes:
    with open(path, "rb") as f:
        return f.read()

def _ensure_dir(p: str) -> None:
    os.makedirs(p, exist_ok=True)

def _build_time_chunks_with_overlap(
    duration: float,
    max_secs: float,
    overlap: float = 0.5
) -> List[Tuple[float, float]]:
    """
    Divide [0, duration] en ventanas de <= max_secs con solapamiento 'overlap'.
    Ej: max_secs=45 y overlap=0.5 → [0.0-45.0], [44.5-89.5], ...
    """
    chunks: List[Tuple[float, float]] = []
    s = 0.0
    while s < duration:
        e = min(duration, s + max_secs)
        chunks.append((s, e))
        if e >= duration:
            break
        s = max(0.0, e - overlap)
    return chunks

def _load_lexicon_prompt(lexicon_path: str, canon_map_path: str | None = None) -> str | None:
    """
    Construye un prompt combinando:
      1) Vocabulario técnico (lexicon.txt): sesgo suave de términos.
      2) Reglas fonéticas (canon_map.txt): instrucciones explícitas "si oyes X, escribe Y".
    Si no hay nada, devuelve None y no se aplica prompt.
    """
    parts: List[str] = []

    # 1) Vocabulario técnico
    try:
        with open(lexicon_path, "r", encoding="utf-8") as f:
            words = [ln.strip() for ln in f if ln.strip()]
        if words:
            parts.append("Usa este vocabulario técnico y conserva la ortografía exacta: " + ", ".join(words))
    except FileNotFoundError:
        print(f"[AVISO] No se encontró glosario en '{lexicon_path}'. Se continúa sin prompt léxico.", file=sys.stderr)

    # 2) Reglas fonéticas
    if canon_map_path and os.path.exists(canon_map_path):
        try:
            rules_text: List[str] = []
            with open(canon_map_path, "r", encoding="utf-8") as f:
                for ln in f:
                    ln = ln.strip()
                    if not ln or ln.startswith("#") or "=>" not in ln:
                        continue
                    src, dst = [x.strip() for x in ln.split("=>", 1)]
                    # Convierte variantes (separadas por '|') en una instrucción clara:
                    rules_text.append(f"Si escuchas «{src}», escribe exactamente «{dst}».")
            if rules_text:
                parts.append("Reglas de normalización: " + " ".join(rules_text))
        except Exception as e:
            print(f"[AVISO] No se pudieron leer reglas en '{canon_map_path}': {e}", file=sys.stderr)

    prompt = " ".join(parts).strip()
    return prompt or None

def _compile_canon_rules(canon_map_path: str) -> list[tuple[re.Pattern, str]]:
    """
    Compila canon_map.txt como lista de (patrón_regex, reemplazo).
    - Soporta variantes separadas por '|'.
    - Usa \b para límites de palabra y IGNORECASE.
    """
    rules: List[tuple[re.Pattern, str]] = []
    if not canon_map_path or not os.path.exists(canon_map_path):
        return rules
    with open(canon_map_path, "r", encoding="utf-8") as f:
        for ln in f:
            ln = ln.strip()
            if not ln or ln.startswith("#") or "=>" not in ln:
                continue
            src, dst = [x.strip() for x in ln.split("=>", 1)]
            # Nota: permitimos espacios dentro de variantes; el \b cubre bordes de palabra.
            pat = re.compile(rf"\b({src})\b", flags=re.IGNORECASE)
            rules.append((pat, dst))
    return rules

def apply_canonical_map(text: str, rules: list[tuple[re.Pattern, str]]) -> str:
    """
    Aplica todas las reglas (regex → reemplazo) sobre el texto final.
    """
    out = text
    for pat, dst in rules:
        out = pat.sub(dst, out)
    return out


# ——————————————————————————————————————————————————————————
# Main
# ——————————————————————————————————————————————————————————
def main():
    ap = argparse.ArgumentParser(
        description="Transcribe video/audio → TXT/SRT/VTT → CRM (SIN diarización)"
    )
    ap.add_argument("--video", required=True,
                    help="Ruta al archivo local (.mp4/.mov/.mkv/.wav/.mp3).")
    ap.add_argument("--uuid_sesion", required=True,
                    help="UUID de la sesión en el CRM.")
    ap.add_argument("--lang", default=DEFAULT_LANGUAGE,
                    help=f"Hint de idioma para STT (por defecto: {DEFAULT_LANGUAGE}).")
    ap.add_argument("--outdir", default="./out",
                    help="Carpeta de salida (se creará si no existe).")
    ap.add_argument("--overlap", type=float, default=0.5,
                    help="Solapamiento (segundos) entre chunks. Default=0.5")
    ap.add_argument("--lexicon", default="lexicon.txt",
                    help="Ruta a lexicon.txt (una entrada por línea). Si no existe, se omite el prompt.")
    ap.add_argument("--canon_map", default="canon_map.txt",
                    help="Archivo con reglas fonéticas: 'variante(s) => canónico'.")
    ap.add_argument("--temperature", type=float, default=0.0,
                    help="Temperature para STT (0.0 recomendado).")
    ap.add_argument("--debug_lexicon", action="store_true",
                    help="Guarda el prompt aplicado en out/_prompt_used.txt")

    args = ap.parse_args()
    _ensure_dir(args.outdir)

    # 0) Construir prompt combinado (lexicon + canon_map)
    prompt_hint = _load_lexicon_prompt(args.lexicon, args.canon_map)

    # Debug: guardar prompt aplicado
    if args.debug_lexicon and prompt_hint:
        try:
            debug_path = os.path.join(args.outdir, "_prompt_used.txt")
            with open(debug_path, "w", encoding="utf-8") as f:
                f.write(prompt_hint)
            print(f"[DEBUG] Prompt léxico aplicado. Guardado en {debug_path}")
        except Exception as e:
            print(f"[AVISO] No se pudo guardar _prompt_used.txt: {e}", file=sys.stderr)

    # 1) Extraer WAV mono 16k
    wav_path = os.path.join(TMP_DIR, "audio_16k.wav")
    extract_wav_mono16k(args.video, wav_path)
    dur = get_wav_duration(wav_path)

    # 2) Crear chunks por tiempo con solapamiento
    chunks = _build_time_chunks_with_overlap(dur, CHUNK_MAX_SECS, overlap=args.overlap)

    # 3) Transcripción por chunk
    full_texts: List[str] = []
    print(f"Transcribiendo {len(chunks)} chunks con {OPENAI_TRANSCRIBE_MODEL}…")
    for i, (s, e) in enumerate(tqdm(chunks, desc="Chunks"), start=1):
        cpath = os.path.join(TMP_DIR, f"chunk_{i:03d}.wav")
        cut_wav_segment(wav_path, s, e, cpath)
        b = _read_bytes(cpath)

        tr = transcribe_chunk_bytes(
            b,
            filename=f"chunk_{i:03d}.wav",
            language=args.lang,
            prompt=prompt_hint,
            temperature=args.temperature
        )
        text = tr.get("text") or tr.get("text_output") or ""
        full_texts.append(text.strip())

    # 4) Unir texto y post-corregir con canon_map (blindaje)
    full_text = "\n".join(full_texts).strip()
    canon_rules = _compile_canon_rules(args.canon_map)
    if canon_rules:
        full_text = apply_canonical_map(full_text, canon_rules)

    # 5) Enriquecimiento (resumen, temas, palabras clave, acciones)
    enr = enrich_transcript(full_text)

    # 6) Exportar TXT, SRT, VTT
    srt_segments = [
        (s, e, full_texts[idx] if idx < len(full_texts) else "")
        for idx, (s, e) in enumerate(chunks)
    ]
    srt_path = os.path.join(args.outdir, "transcripcion.srt")
    vtt_path = os.path.join(args.outdir, "transcripcion.vtt")
    txt_path = os.path.join(args.outdir, "transcripcion.txt")

    write_srt(srt_segments, srt_path)
    write_vtt(srt_segments, vtt_path)
    with open(txt_path, "w", encoding="utf-8") as f:
        f.write(full_text)

    # 7) Guardar resumen JSON
    with open(os.path.join(args.outdir, "resumen.json"), "w", encoding="utf-8") as f:
        json.dump(enr, f, ensure_ascii=False, indent=2)

    # 8) Subir al CRM (mock o real, según USE_CRM/crm_client)
    resp = push_to_crm(
        uuid_sesion=args.uuid_sesion,
        video_path=args.video,
        modelo_stt=OPENAI_TRANSCRIBE_MODEL,
        idioma=args.lang,
        duracion_seg=dur,
        transcript_text=full_text,
        srt_path=srt_path,
        vtt_path=vtt_path,
        resumen=enr
    )
    with open(os.path.join(args.outdir, "crm_response.json"), "w", encoding="utf-8") as f:
        json.dump(resp, f, ensure_ascii=False, indent=2)

    # 9) Reporte final
    print("\n✅ Listo. Archivos generados en:", os.path.abspath(args.outdir))
    print("   - transcripcion.txt")
    print("   - transcripcion.srt")
    print("   - transcripcion.vtt")
    print("   - resumen.json")
    print("   - crm_response.json")
    if prompt_hint:
        print(f"   (Glosario aplicado desde: {args.lexicon} + reglas: {args.canon_map})")
        if args.debug_lexicon:
            print("   (Archivo de verificación: _prompt_used.txt)")
    else:
        print("   (Sin glosario/reglas; no se aplicó prompt léxico)")

if __name__ == "__main__":
    main()
