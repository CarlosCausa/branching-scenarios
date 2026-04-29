from __future__ import annotations
import os
from dotenv import load_dotenv

load_dotenv()

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_TRANSCRIBE_MODEL = os.getenv("OPENAI_TRANSCRIBE_MODEL", "gpt-4o-transcribe")
DEFAULT_LANGUAGE = os.getenv("DEFAULT_LANGUAGE", "es")
LOUDNORM = os.getenv("LOUDNORM", "true").lower() == "true"
CHUNK_MAX_SECS = float(os.getenv("CHUNK_MAX_SECS", "45"))

# CRM
CRM_BASE = os.getenv("CRM_BASE", "").rstrip("/")
CRM_EMAIL = os.getenv("CRM_EMAIL", "")
CRM_PASS = os.getenv("CRM_PASS", "")

TMP_DIR = os.path.abspath(os.getenv("TMP_DIR", "./_tmp"))
os.makedirs(TMP_DIR, exist_ok=True)
