# audio_utils.py
from __future__ import annotations
import subprocess, os, wave, contextlib
from settings import TMP_DIR, LOUDNORM
from utils import ensure_dir

def _run_ffmpeg(args: list) -> None:
    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"] + args
    subprocess.run(cmd, check=True)

def extract_wav_mono16k(src_video: str, dst_wav: str) -> None:
    ensure_dir(os.path.dirname(dst_wav) or ".")
    args = ["-i", src_video]
    if LOUDNORM:
        args += ["-af", "loudnorm=I=-16:TP=-1.5:LRA=11"]
    args += ["-ac", "1", "-ar", "16000", "-vn", "-acodec", "pcm_s16le", dst_wav]
    _run_ffmpeg(args)

def get_wav_duration(path: str) -> float:
    with contextlib.closing(wave.open(path, 'r')) as f:
        frames = f.getnframes()
        rate = f.getframerate()
        return frames / float(rate)

def cut_wav_segment(src_wav: str, start: float, end: float, dst_wav: str) -> None:
    duration = max(0.01, end - start)
    _run_ffmpeg(["-ss", f"{start:.3f}", "-t", f"{duration:.3f}", "-i", src_wav,
                 "-ac", "1", "-ar", "16000", "-acodec", "pcm_s16le", dst_wav])
