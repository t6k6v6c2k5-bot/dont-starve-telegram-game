#!/usr/bin/env python3
"""Тайминги слов озвучки (бесплатно, локально): python3 words.py voice.mp3 uk > words.json  (язык: uk/ru/en)."""
import json, subprocess, sys, numpy as np
from faster_whisper import WhisperModel
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
segs, _ = WhisperModel("small", device="cpu", compute_type="int8").transcribe(a, language=sys.argv[2] if len(sys.argv) > 2 else "uk", word_timestamps=True)
print(json.dumps([[w.word.strip(), round(float(w.start), 2), round(float(w.end), 2)] for s in segs for w in s.words], ensure_ascii=False))
