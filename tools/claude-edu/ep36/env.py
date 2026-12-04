#!/usr/bin/env python3
"""Voice RMS envelope per video frame (30 fps) -> out/env.json; drives the drawn waveforms in demo.html."""
import json, subprocess, numpy as np
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", "out/voice.mp3", "-f", "s16le", "-ac", "1", "-ar", "24000", "-"], capture_output=True, check=True).stdout
a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
fr = [float(np.sqrt(np.mean(a[i:i + 800] ** 2))) for i in range(0, len(a), 800)]
m = float(np.percentile(fr, 97))
json.dump([round(min(1.0, x / m), 3) for x in fr], open("out/env.json", "w"))
