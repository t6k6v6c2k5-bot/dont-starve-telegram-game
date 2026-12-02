#!/usr/bin/env python3
"""Сборка вертикального мультика 9:16 из готовых сцен + озвучки + (необязательно) музыки.
Проверенный рецепт (пример «Лисичка і море», tools/neurokadr/static/samples/fox.mp4).

python3 story_build.py spec.json
spec.json:
{
  "dir": "work/ep01",                      # папка с файлами ниже, туда же пишется out.mp4
  "text": "Полный текст озвучки ...",       # ровно те слова, что звучат (для субтитров)
  "voice": "voice.mp3",                    # озвучка
  "words": "words.json",                   # [[слово, start, end], ...] из faster-whisper (см. README) — число = числу слов text
  "music": "music.mp3",                    # необязательно; приглушается под голос (sidechain)
  "scenes": [                              # картинки 16:9 или 9:16 любого размера; смена сцены — на слове start_word
    {"img": "s1.jpg", "start_word": 0,  "pan": [0.38, 0.44]},
    {"img": "s2.jpg", "start_word": 8,  "pan": [0.46, 0.52]}
  ],
  "subs_style": "yellow",                  # yellow | white | neon (render.py из neurokadr)
  "watermark": "",                         # текст в углу или пусто
  "tail": 1.4,                             # секунд после последнего слова
  "out": "out.mp4"
}
pan: доля ширины кадра — центр окна 9:16 в начале и конце сцены (плавный проезд камеры к персонажу).
"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'neurokadr'))
import render as R  # make_ass (субтитры с подсветкой слова) и шрифты Montserrat

spec = json.load(open(sys.argv[1])); D = spec['dir']
p = lambda f: os.path.join(D, f)
words_raw = json.load(open(p(spec['words'])))
toks = spec['text'].split()
assert len(toks) == len(words_raw), f'слов в тексте {len(toks)}, в таймингах {len(words_raw)} — поправь words.json'
words = [(t, w[1], w[2]) for t, w in zip(toks, words_raw)]
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p(spec['voice'])],
                           capture_output=True, text=True).stdout)
total = dur + spec.get('tail', 1.4)
sc = spec['scenes']; n = len(sc); X = 0.5
cuts = [0] + [max(0, words[s['start_word']][1] - 0.3) for s in sc[1:]] + [total]
parts, inp = [], []
for i, s in enumerate(sc):
    iw, ih = map(int, subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height',
                                      '-of', 'csv=p=0', p(s['img'])], capture_output=True, text=True).stdout.strip().split(','))
    d = cuts[i + 1] - cuts[i] + (X if i < n - 1 else 0)
    cw = min(iw, int(ih * 9 / 16)); a, b = s.get('pan', [0.5, 0.5])
    x0 = max(0, min(iw - cw, a * iw - cw / 2)); x1 = max(0, min(iw - cw, b * iw - cw / 2))
    z0, z1 = (1.0, 1.07) if i % 2 == 0 else (1.07, 1.0)
    inp += ['-framerate', '30', '-loop', '1', '-t', f'{d:.3f}', '-i', p(s['img'])]
    parts.append(f"[{i}:v]crop=w={cw}:h={ih}:x='{x0:.1f}+({x1 - x0:.1f})*(1-cos(PI*t/{d:.3f}))/2':y=0,scale=2160:3840,"
                 f"zoompan=z='{z0}+({z1 - z0})*on/({d:.3f}*30)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,"
                 f"setsar=1,format=yuv420p[v{i}]")
cur, off = 'v0', 0
for i in range(1, n):
    off += cuts[i] - cuts[i - 1]
    parts.append(f"[{cur}][v{i}]xfade=transition=fade:duration={X}:offset={off:.3f}[x{i}]"); cur = f'x{i}'
ass = p('subs.ass'); open(ass, 'w').write(R.make_ass(words, 1080, 1920, spec.get('subs_style', 'yellow'), watermark=spec.get('watermark', '')))
parts.append(f"[{cur}]ass='{ass}':fontsdir='{R.FONTS}'[v]")
inp += ['-i', p(spec['voice'])]; vi = n
if spec.get('music'):
    inp += ['-i', p(spec['music'])]
    parts.append(f"[{vi}:a]apad,asplit=2[vo][vk];[{vi + 1}:a]volume=0.22,afade=t=in:d=1.0,afade=t=out:st={total - 2.2:.2f}:d=2.2[mu];"
                 f"[mu][vk]sidechaincompress=threshold=0.05:ratio=4:attack=20:release=400[duck];"
                 f"[duck][vo]amix=inputs=2:normalize=0,loudnorm=I=-15:TP=-1.5[a]")
else:
    parts.append(f"[{vi}:a]apad,loudnorm=I=-15:TP=-1.5[a]")
out = p(spec.get('out', 'out.mp4'))
subprocess.run(['ffmpeg', '-y', '-v', 'error', *inp, '-filter_complex', ';'.join(parts), '-map', '[v]', '-map', '[a]',
                '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-c:a', 'aac', '-b:a', '160k', '-t', f'{total:.2f}',
                '-movflags', '+faststart', out], check=True, timeout=1800)
print('ok', out, f'{total:.1f} c')
