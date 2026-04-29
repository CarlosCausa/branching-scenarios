from __future__ import annotations
from typing import Dict, Any





from openai import OpenAI
from settings import OPENAI_API_KEY

client = OpenAI(api_key=OPENAI_API_KEY)




SYS = (
  "Eres un asistente que resume transcripciones en español de forma concisa, clara y accionable. "
  "Devuelve JSON con claves: resumen_breve, temas, palabras_clave (5-12), acciones (si aplica)."
)

def enrich_transcript(full_text: str) -> Dict[str, Any]:
    prompt = f"Transcripción en español:\n{full_text}\n\nDevuelve SOLO JSON."
    resp = client.chat.completions.create(
        model="gpt-4o",
        messages=[{"role": "system", "content": SYS},
                  {"role": "user",   "content": prompt}],
        temperature=0.2
    )
    content = resp.choices[0].message.content
    import json
    try:
        return json.loads(content)
    except Exception:
        return {"resumen_breve": content, "temas": [], "palabras_clave": [], "acciones": []}
