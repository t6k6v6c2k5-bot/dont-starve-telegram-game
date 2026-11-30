#!/usr/bin/env python3
"""Publish beginner guides to @ya_promptik: base post, then each guide as a reply to its video,
then shorten video captions to a link and refresh the pinned table of contents.
Idempotent-ish: ids of already-posted guides are kept in tg/guides/posted.json."""
import json, os, re, sys, html
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import tg as T

D = os.path.dirname(os.path.abspath(__file__))
G = os.path.join(D, 'guides')
U = lambda mid: f'https://t.me/ya_promptik/{mid}'
VIDEOS = {  # guide -> (video message id, emoji title)
    'forest': (3, '🌲 Claude в лесу без связи'),
    'car': (4, '🚗 Claude читает ошибки машины'),
    'planes': (5, '✈️ Какие самолёты летят над домом'),
    'tv': (6, '📺 Claude включает телевизор'),
    'printer': (9, '🖨 Claude чертит деталь и печатает'),
}
state_f = os.path.join(G, 'posted.json')
state = json.load(open(state_f)) if os.path.exists(state_f) else {}

def visible(t): return len(html.unescape(re.sub(r'<[^>]+>', '', t)))
def send(text, reply_to=None):
    d = {'chat_id': T.CHAT, 'text': text, 'parse_mode': 'HTML',
         'link_preview_options': json.dumps({'is_disabled': True})}
    if reply_to: d['reply_parameters'] = json.dumps({'message_id': reply_to})
    return T.call('sendMessage', d)['message_id']
def save(): json.dump(state, open(state_f, 'w'), indent=1)

# 1) base
if 'base' not in state:
    t = open(os.path.join(G, 'base.html')).read().strip()
    assert visible(t) <= 4000, visible(t)
    state['base'] = send(t); save(); print('base', state['base'])
base = U(state['base'])

# 2) guides as replies to their videos
for g, (vid, title) in VIDEOS.items():
    if g in state: continue
    p = os.path.join(G, g + '.html')
    if not os.path.exists(p): print('skip (no file)', g); continue
    t = open(p).read().strip().replace('{BASE}', f'<a href="{base}">Шаг 0: подготовка компьютера</a>')
    assert visible(t) <= 4000, (g, visible(t))
    state[g] = send(t, reply_to=vid); save(); print(g, state[g])

# 3) short captions on video posts
for g, (vid, title) in VIDEOS.items():
    if g not in state: continue
    cap = (f'<b>{title}</b>\n\n📖 <a href="{U(state[g])}">Пошаговая инструкция для новичков</a>\n'
           f'🧰 Впервые? Начни с <a href="{base}">Шаг 0: подготовка компьютера</a>\n\n#инструкция')
    try: T.call('editMessageCaption', {'chat_id': T.CHAT, 'message_id': vid, 'caption': cap, 'parse_mode': 'HTML'})
    except SystemExit as e:
        if 'not modified' not in str(e): raise
    print('caption', vid)

# listicle (10)
lines = ['<b>🧰 5 вещей, к которым можно подключить Claude</b>', '',
         f'Впервые? Начни с <a href="{base}">Шаг 0: подготовка компьютера</a>', '']
for n, g in enumerate(['car', 'tv', 'printer', 'planes', 'forest'], 1):
    if g in state: lines.append(f'{n}. <a href="{U(state[g])}">{VIDEOS[g][1]}</a>')
lines += ['', '#подборка #инструкция']
try: T.call('editMessageCaption', {'chat_id': T.CHAT, 'message_id': 10, 'caption': '\n'.join(lines), 'parse_mode': 'HTML'})
except SystemExit as e:
    if 'not modified' not in str(e): raise

# 4) pinned table of contents (message 7)
toc = ['<b>Привет! Я Промптик ✏️</b>', '',
       'Рисую, как Claude и ИИ делают настоящие вещи в реальном мире. Здесь — пошаговые инструкции ко всем роликам из Instagram '
       '<a href="https://instagram.com/ya.promptik">@ya.promptik</a>, понятные даже новичку.', '',
       f'🧰 <b>Начни здесь:</b> <a href="{base}">Шаг 0 — подготовка компьютера</a>', '', '<b>Инструкции:</b>']
for g, (vid, title) in VIDEOS.items():
    if g in state: toc.append(f'{title.split(" ",1)[0]} <a href="{U(state[g])}">{title.split(" ",1)[1]}</a>')
toc.append(f'🧰 <a href="{U(10)}">Подборка: все 5 в одном ролике</a>')
toc += ['', 'Новые разборы выходят каждый день. Включи уведомления 🔔']
t = '\n'.join(toc); open(os.path.join(D, 'welcome.txt'), 'w').write(t)
try: T.call('editMessageText', {'chat_id': T.CHAT, 'message_id': 7, 'text': t, 'parse_mode': 'HTML',
                                'link_preview_options': json.dumps({'is_disabled': True})})
except SystemExit as e:
    if 'not modified' not in str(e): raise
print('toc ok', json.dumps(state))
