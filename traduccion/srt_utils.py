from __future__ import annotations
from typing import List, Tuple
import pysrt, webvtt

def write_srt(segments: List[Tuple[float, float, str]], path: str) -> None:
    subs = pysrt.SubRipFile()
    for i, (s, e, t) in enumerate(segments, start=1):
        item = pysrt.SubRipItem()
        item.index = i
        item.start.seconds = int(s)
        item.start.milliseconds = int((s - int(s)) * 1000)
        item.end.seconds = int(e)
        item.end.milliseconds = int((e - int(e)) * 1000)
        item.text = t or ""
        subs.append(item)
    subs.save(path, encoding="utf-8")

def write_vtt(segments: List[Tuple[float, float, str]], path: str) -> None:
    vtt = webvtt.WebVTT()
    for s, e, t in segments:
        vtt.captions.append(webvtt.Caption(
            start=_sec_to_vtt_time(s),
            end=_sec_to_vtt_time(e),
            text=t or ""
        ))
    vtt.save(path)

def _sec_to_vtt_time(x: float) -> str:
    h = int(x // 3600); m = int((x % 3600) // 60); s = int(x % 60)
    ms = int((x - int(x)) * 1000)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"
