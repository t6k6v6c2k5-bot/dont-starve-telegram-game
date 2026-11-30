"""Тайминги слов озвучки бесплатно (faster-whisper, локально) вместо ElevenLabs Scribe.
python3 whisper_starts.py epNN/out/voice.mp3  → печатает starts=[...] и слова; сверяй число слов со сценарием
(mktl: сумма кусков = числу слов). Если числа не сходятся (цифры, «Wi-Fi»), правь куски или бери Scribe."""
import subprocess, sys, numpy as np
from faster_whisper import WhisperModel
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
                     capture_output=True, check=True).stdout
audio = np.frombuffer(raw, np.int16).astype(np.float32) / 32768  # без av.open: у установленной av другой API
segs, _ = WhisperModel("small", device="cpu", compute_type="int8").transcribe(audio, language="ru", word_timestamps=True)
words = [(w.word.strip(), round(float(w.start), 2)) for s in segs for w in s.words if w.word.strip() not in ("—", "-")]
print("words", len(words)); print(" ".join(w for w, _ in words))
print("starts=" + str([t for _, t in words]))
