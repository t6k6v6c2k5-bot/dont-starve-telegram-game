"""Сборка «готового ролика»: фон (картинка с плавным наездом / видео / градиент) + озвучка + субтитры
с подсветкой текущего слова (ASS через libass) + необязательный водяной знак. Только ffmpeg."""
import os, subprocess

FONTS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts')
SIZES = {'9:16': (1080, 1920), '1:1': (1080, 1080), '16:9': (1920, 1080)}
STYLES = {  # основной цвет, цвет активного слова (ASS: &HBBGGRR&)
    'yellow': ('&H00FFFFFF&', '&H0000D7FF&'),
    'white': ('&H00FFFFFF&', '&H00FFFFFF&'),
    'neon': ('&H00FFFFFF&', '&H00FFC83C&'),
}
GRADIENTS = {'sunset': ('0xff5a36', '0x2f1b5c'), 'ocean': ('0x0f2027', '0x2c86a8'),
             'mint': ('0x0b3d2e', '0x54c39a'), 'night': ('0x0b0b14', '0x2a2a4a')}


def _ts(t):
    t = max(0.0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f'{h}:{m:02d}:{s:05.2f}'


def _esc(s):
    return s.replace('\\', '\\\\').replace('{', '(').replace('}', ')')


def chunks(words, max_words=3, max_chars=18):
    out, cur = [], []
    for w in words:
        if cur and (len(cur) >= max_words or len(' '.join(x[0] for x in cur + [w])) > max_chars):
            out.append(cur); cur = []
        cur.append(w)
        if w[0][-1:] in '.!?…': out.append(cur); cur = []
    if cur: out.append(cur)
    return out


def ass_color(hex_rgb):
    """'#ffcc00' -> '&H0000CCFF&' (в ASS цвет записан наоборот: синий, зелёный, красный)."""
    h = hex_rgb.lstrip('#')
    return f'&H00{h[4:6]}{h[2:4]}{h[0:2]}&'.upper()


def dark_of(hex_rgb, k=0.22):
    """Тёмный оттенок того же цвета: второй конец градиента для фона «Свой цвет»."""
    h = hex_rgb.lstrip('#')
    return '0x' + ''.join(f'{int(int(h[i:i + 2], 16) * k):02x}' for i in (0, 2, 4))


def make_ass(words, w, h, style='yellow', watermark='', color=None):
    """color: свой цвет активного слова '#rrggbb' (остальные слова белые)."""
    base, hl = ('&H00FFFFFF&', ass_color(color)) if color else STYLES.get(style, STYLES['yellow'])
    size = int(w * 0.09); y = int(h * (0.70 if h > w else 0.80))
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Montserrat ExtraBold,{size},{base},{base},&H00000000&,&H64000000&,0,0,0,0,100,100,1,0,1,{max(4, size // 12)},3,5,60,60,0,1
Style: Wm,Montserrat ExtraBold,{int(size * 0.42)},&H50FFFFFF&,&H50FFFFFF&,&H50000000&,&H00000000&,0,0,0,0,100,100,0,0,1,2,0,9,40,40,40,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = []
    groups = chunks(words)
    for gi, g in enumerate(groups):
        g_end = groups[gi + 1][0][1] if gi + 1 < len(groups) else g[-1][2] + 0.6
        for wi, (word, s, e) in enumerate(g):
            end = g[wi + 1][1] if wi + 1 < len(g) else g_end
            txt = ' '.join((f'{{\\c{hl}\\fscx108\\fscy108}}{_esc(x[0])}{{\\r}}' if j == wi else _esc(x[0]))
                           for j, x in enumerate(g))
            lines.append(f'Dialogue: 0,{_ts(s)},{_ts(end)},Cap,,0,0,0,,{{\\pos({w // 2},{y})}}{txt}')
    if watermark:
        total = words[-1][2] + 1 if words else 5
        lines.append(f'Dialogue: 1,{_ts(0)},{_ts(total)},Wm,,0,0,0,,{_esc(watermark)}')
    return head + '\n'.join(lines) + '\n'


def assemble(out, audio, ass_path, size='9:16', bg_image=None, bg_video=None, gradient='night', duration=None):
    w, h = SIZES.get(size, SIZES['9:16'])
    d = duration or 10
    fr = int(d * 30) + 30
    if bg_video:
        inp = ['-stream_loop', '-1', '-i', bg_video]
        v = f'[0:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},setsar=1,fps=30[bg]'
    elif bg_image:
        inp = ['-loop', '1', '-i', bg_image]
        v = (f'[0:v]scale={w * 2}:{h * 2}:force_original_aspect_ratio=increase,crop={w * 2}:{h * 2},'
             f"zoompan=z='min(1+0.10*on/{fr},1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={w}x{h}:fps=30,setsar=1[bg]")
    else:
        # gradient: имя из GRADIENTS или свой цвет '#rrggbb' (от него к тёмному оттенку)
        c0, c1 = ('0x' + gradient[1:], dark_of(gradient)) if str(gradient).startswith('#') else GRADIENTS.get(gradient, GRADIENTS['night'])
        inp = ['-f', 'lavfi', '-i', f'gradients=s={w}x{h}:c0={c0}:c1={c1}:x0=0:y0=0:x1={w // 3}:y1={h}:speed=0.01:r=30']
        v = '[0:v]setsar=1[bg]'
    ass = ass_path.replace('\\', '/').replace(':', '\\:')
    filt = f"{v};[bg]ass='{ass}':fontsdir='{FONTS}',format=yuv420p[v]"
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', *inp, '-i', audio, '-filter_complex', filt,
           '-map', '[v]', '-map', '1:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21',
           '-c:a', 'aac', '-b:a', '160k', '-t', f'{d:.2f}', '-movflags', '+faststart', out]
    subprocess.run(cmd, check=True, timeout=900)
    return out


def media_duration(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                       capture_output=True, text=True, timeout=60)
    return float(r.stdout.strip() or 0)


def split_scenes(words, n):
    """Делит слова озвучки на n сцен примерно равной длины, по возможности на границах предложений."""
    if not words: return []
    total = words[-1][2]; n = max(1, min(n, len(words)))
    target = total / n; scenes, cur, start = [], [], 0.0
    for i, w in enumerate(words):
        cur.append(w)
        left_words = len(words) - i - 1; left_scenes = n - len(scenes) - 1
        end_sent = w[0][-1:] in '.!?…'
        long_enough = w[2] - start >= target * (0.7 if end_sent else 1.25)
        if left_scenes > 0 and left_words >= left_scenes and long_enough:
            scenes.append(cur); cur = []; start = w[2]
    if cur: scenes.append(cur)
    return scenes


def assemble_scenes(out, audio, ass_path, size, visuals, durations):
    """visuals: список путей (jpg — плавный наезд/сдвиг камеры, mp4 — видео, зацикливается/обрезается),
    durations: длительность каждой сцены в секундах. Сцены склеиваются встык, сверху субтитры."""
    w, h = SIZES.get(size, SIZES['9:16'])
    inputs, parts = [], []
    moves = [("min(1+0.12*on/{f},1.12)", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"),
             ("max(1.12-0.12*on/{f},1)", "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"),
             ("1.10", "(iw-iw/zoom)*on/{f}", "ih/2-(ih/zoom/2)"),
             ("1.10", "(iw-iw/zoom)*(1-on/{f})", "ih/2-(ih/zoom/2)")]
    for i, (v, d) in enumerate(zip(visuals, durations)):
        f = max(1, int(round(d * 30)))
        if v.endswith('.mp4'):
            inputs += ['-stream_loop', '-1', '-i', v]
            parts.append(f'[{i}:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps=30,setsar=1,trim=duration={d:.3f},setpts=PTS-STARTPTS[s{i}]')
        else:
            inputs += ['-i', v]
            z, x, y = (m.format(f=f) for m in moves[i % len(moves)])
            parts.append(f"[{i}:v]scale={w * 2}:{h * 2}:force_original_aspect_ratio=increase,crop={w * 2}:{h * 2},"
                         f"zoompan=z='{z}':x='{x}':y='{y}':d={f}:s={w}x{h}:fps=30,setsar=1,trim=end_frame={f}[s{i}]")
    n = len(visuals)
    ass = ass_path.replace('\\', '/').replace(':', '\\:')
    filt = ';'.join(parts) + ';' + ''.join(f'[s{i}]' for i in range(n)) + f"concat=n={n}:v=1:a=0[cat];[cat]ass='{ass}':fontsdir='{FONTS}',format=yuv420p[v]"
    total = sum(durations)
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', *inputs, '-i', audio, '-filter_complex', filt,
           '-map', '[v]', '-map', f'{n}:a', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21',
           '-c:a', 'aac', '-b:a', '160k', '-t', f'{total:.2f}', '-movflags', '+faststart', out]
    subprocess.run(cmd, check=True, timeout=1200)
    return out
