"""Поддельные нейросети для локальной проверки (NK_FAKE_GEN=1). Только для разработки, в бою не включать.

Все услуги «работают» без ключей: задача стоит в очереди, пару секунд «идёт» и заканчивается.
Если в тексте или описании есть слово fail (или «ошибка», «помилка»), задача падает, и ⚡ возвращаются.
Так можно проверить страницу задачи во всех состояниях: в очереди, идёт, ошибка, готово с плеером.
"""
import os, subprocess, tempfile, time

DELAY = float(os.environ.get('NK_FAKE_DELAY', '4'))
FAIL_WORDS = ('fail', 'ошибка', 'помилка')


def _check(text):
    time.sleep(DELAY)
    if any(w in (text or '').lower() for w in FAIL_WORDS):
        from providers import ProviderError
        raise ProviderError('Модель не смогла выполнить запрос')


def _ffmpeg(*args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], check=True)


def _mp3(seconds):
    with tempfile.NamedTemporaryFile(suffix='.mp3', delete=False) as f: path = f.name
    _ffmpeg('-f', 'lavfi', '-i', f'sine=f=330:d={max(1, seconds):.1f}', '-c:a', 'libmp3lame', path)
    data = open(path, 'rb').read(); os.remove(path)
    return data


def install(P):
    os.environ.setdefault('ELEVENLABS_API_KEY', 'fake')
    os.environ.setdefault('FAL_KEY', 'fake')

    def tts(text, voice, model=None):
        _check(text)
        words = [(w, i * 0.4, i * 0.4 + 0.35) for i, w in enumerate(text.split()[:200])]
        return _mp3(len(words) * 0.4 + 0.5), words

    def sound_effect(prompt, sec=None):
        _check(prompt); return _mp3(float(sec or 3))

    def fal_submit(endpoint, payload):
        return {'request_id': 'fake', 'prompt': str(payload.get('prompt', ''))}

    def fal_poll(handle, endpoint, timeout_s=900):
        _check(handle.get('prompt'))
        return {'images': [{'url': 'fake://image'}]} if 'flux' in endpoint else {'video': {'url': 'fake://video'}}

    def download(url, path, max_mb=200):
        if path.endswith('.jpg'): _ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=720x1280', '-frames:v', '1', path)
        else: _ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=720x1280:d=3', '-pix_fmt', 'yuv420p', path)
        return path

    def llm(prompt, system='', model=None, endpoint=None):
        raise RuntimeError('fake llm')  # мультик берёт запасные описания сцен из текста

    P.tts, P.sound_effect, P.fal_submit, P.fal_poll, P.download, P.llm = tts, sound_effect, fal_submit, fal_poll, download, llm
    P.el_usage = lambda: {'tier': 'fake', 'used': 0, 'limit': 10 ** 9, 'reset_unix': 0}
