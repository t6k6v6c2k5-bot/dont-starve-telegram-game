"""Провайдеры генерации: ElevenLabs (озвучка, звуки) и fal.ai (видео, картинки).
Ключи только из окружения: ELEVENLABS_API_KEY, FAL_KEY. Ни один ключ не уходит в браузер."""
import base64, logging, os, time
import requests

EL = 'https://api.elevenlabs.io'
FAL_QUEUE = 'https://queue.fal.run'


class ProviderError(Exception):
    """Ошибка провайдера с понятным пользователю текстом."""


EL_DOWN = 'Озвучка временно недоступна.'
FAL_DOWN = 'Картинки и видео временно недоступны.'


def el_key():
    k = os.environ.get('ELEVENLABS_API_KEY', '')
    if not k: raise ProviderError(EL_DOWN)
    return k


def fal_key():
    k = os.environ.get('FAL_KEY', '')
    if not k: raise ProviderError(FAL_DOWN)
    return k


def _el_error(r):
    """Сырой ответ ElevenLabs (по-английски) пишем в лог, человеку показываем понятный текст."""
    try: d = r.json().get('detail')
    except ValueError: d = None
    msg = str(d.get('message') if isinstance(d, dict) else (d or r.text[:200]))
    logging.getLogger('neurokadr').warning('elevenlabs %s: %s', r.status_code, msg)
    low = msg.lower()
    if r.status_code in (401, 402, 429) or r.status_code >= 500 or 'quota' in low or 'busy' in low:
        return ProviderError('Сервис озвучки сейчас перегружен. Попробуйте через несколько минут.')  # не раскрываем клиенту состояние нашего счёта
    if 'voice' in low and ('not found' in low or 'does not exist' in low):
        return ProviderError('Этот голос сейчас недоступен. Выберите другой.')
    if 'too long' in low or 'length' in low or 'characters' in low:
        return ProviderError('Текст слишком длинный для одного раза. Сократите его.')
    return ProviderError('Нейросеть не смогла обработать текст. Измените его немного и попробуйте ещё раз.')


# ---------------- ElevenLabs ----------------
def tts(text, voice_id, model_id='eleven_multilingual_v2'):
    """Озвучка с таймингами символов. -> (mp3 bytes, [(word, start, end)])"""
    r = requests.post(f'{EL}/v1/text-to-speech/{voice_id}/with-timestamps', timeout=180,
                      headers={'xi-api-key': el_key()}, json={'text': text, 'model_id': model_id})
    if r.status_code >= 400: raise _el_error(r)
    d = r.json(); a = d.get('alignment') or {}
    return base64.b64decode(d['audio_base64']), words_from_alignment(
        a.get('characters', []), a.get('character_start_times_seconds', []), a.get('character_end_times_seconds', []))


def words_from_alignment(chars, starts, ends):
    words, cur, t0, t1 = [], '', None, None
    for c, s, e in zip(chars, starts, ends):
        if c.isspace():
            if cur: words.append((cur, t0, t1)); cur = ''
            continue
        if not cur: t0 = s
        cur += c; t1 = e
    if cur: words.append((cur, t0, t1))
    return words


def sound_effect(prompt, seconds=None):
    body = {'text': prompt}
    if seconds: body['duration_seconds'] = max(0.5, min(22.0, float(seconds)))
    r = requests.post(f'{EL}/v1/sound-generation', timeout=180, headers={'xi-api-key': el_key()}, json=body)
    if r.status_code >= 400: raise _el_error(r)
    return r.content


def el_usage():
    r = requests.get(f'{EL}/v1/user/subscription', headers={'xi-api-key': el_key()}, timeout=20)
    r.raise_for_status(); d = r.json()
    return {'tier': d.get('tier'), 'used': d.get('character_count'), 'limit': d.get('character_limit'),
            'reset_unix': d.get('next_character_count_reset_unix')}


# ---------------- fal.ai (очередь) ----------------
def fal_submit(endpoint, payload):
    r = requests.post(f'{FAL_QUEUE}/{endpoint}', json=payload, timeout=60,
                      headers={'Authorization': f'Key {fal_key()}'})
    if r.status_code >= 400:
        raise ProviderError('Нейросеть не поняла описание. Измените его немного и попробуйте ещё раз.' if r.status_code == 422
                            else 'Нейросеть сейчас не отвечает. Попробуйте через минуту.')
    d = r.json()
    return {'request_id': d['request_id'], 'status_url': d.get('status_url'), 'response_url': d.get('response_url')}


def fal_poll(handle, endpoint, timeout_s=900):
    """Ждёт результата в очереди fal. -> JSON ответа модели."""
    base = endpoint.split('/')
    root = '/'.join(base[:2])  # статус лежит по корню приложения: owner/app
    status_url = handle.get('status_url') or f"{FAL_QUEUE}/{root}/requests/{handle['request_id']}/status"
    resp_url = handle.get('response_url') or f"{FAL_QUEUE}/{root}/requests/{handle['request_id']}"
    h = {'Authorization': f'Key {fal_key()}'}
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        s = requests.get(status_url, headers=h, timeout=30).json()
        st = s.get('status')
        if st == 'COMPLETED':
            r = requests.get(resp_url, headers=h, timeout=60)
            if r.status_code >= 400: raise ProviderError('Нейросеть не справилась. Возможно, описание нарушает правила. Измените его и попробуйте ещё раз.')
            return r.json()
        if st in ('FAILED', 'ERROR', 'CANCELLED'): raise ProviderError('Нейросеть не справилась с этим заданием. Попробуйте ещё раз.')
        time.sleep(4)
    raise ProviderError('Нейросеть думала слишком долго. ⚡ вернулись на баланс.')


def first_media_url(result):
    """Достаёт ссылку на видео/картинку из ответа fal (форматы у моделей разные)."""
    if isinstance(result.get('video'), dict): return result['video'].get('url')
    if result.get('images'): return result['images'][0].get('url')
    if isinstance(result.get('image'), dict): return result['image'].get('url')
    for v in result.values():
        if isinstance(v, dict) and isinstance(v.get('url'), str): return v['url']
    raise ProviderError('Нейросеть вернула пустой файл. Попробуйте ещё раз.')


def download(url, path, max_mb=200):
    with requests.get(url, stream=True, timeout=120) as r:
        r.raise_for_status(); n = 0
        with open(path, 'wb') as f:
            for chunk in r.iter_content(1 << 16):
                n += len(chunk)
                if n > max_mb << 20: raise ProviderError('Готовый файл получился слишком большим. Попробуйте ещё раз.')
                f.write(chunk)
    return path


def llm(prompt, system='', model=None, endpoint=None):
    """Текстовая модель через fal (any-llm). -> строка ответа."""
    ep = endpoint or os.environ.get('STORY_LLM_ENDPOINT', 'fal-ai/any-llm')
    body = {'prompt': prompt, 'model': model or os.environ.get('STORY_LLM_MODEL', 'google/gemini-2.5-flash')}
    if system: body['system_prompt'] = system
    res = fal_poll(fal_submit(ep, body), ep, timeout_s=120)
    return res.get('output') or res.get('text') or ''
