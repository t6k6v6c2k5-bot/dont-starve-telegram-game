#!/usr/bin/env python3
"""Estimated word timings (no voice yet) in words.py format: python3 make_est.py > out/est_words.json
Overall ~16 chars/s incl. pauses, as measured on past eleven_v4 voices (ep13/ep17/ep25), pauses on punctuation."""
import json, os
txt = open(os.path.join(os.path.dirname(__file__) or '.', 'voice_text.txt'), encoding='utf8').read()
toks = [w for w in txt.replace('—', ' ').split() if w]
CPS, t, out = 18.0, 0.12, []
for w in toks:
    d = (len(w) + 1) / CPS
    out.append([w, round(t, 2), round(t + d - 0.04, 2)])
    t += d
    if w[-1] in '.!?': t += 0.20
    elif w[-1] in ',:;': t += 0.07
print(json.dumps(out, ensure_ascii=False))
