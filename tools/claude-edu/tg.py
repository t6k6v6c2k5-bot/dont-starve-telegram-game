#!/usr/bin/env python3
"""Telegram Bot API helper for @ya_promptik.
Token: env TELEGRAM_BOT_TOKEN or ~/.config/promptik/tg.env (never commit it).
Usage:
  tg.py call <method> [key=value ...] [file:key=path ...]   -> raw API call, prints JSON
  tg.py video <mp4> <caption_file>                          -> sendVideo to channel, prints message_id
  tg.py text <text_file> [pin]                              -> sendMessage (HTML), prints message_id
"""
import json, os, sys, pathlib, requests

def cfg():
    env = dict(os.environ)
    p = pathlib.Path.home() / '.config/promptik/tg.env'
    if p.exists():
        for line in p.read_text().splitlines():
            if '=' in line:
                k, v = line.split('=', 1)
                env.setdefault(k.strip(), v.strip())
    return env['TELEGRAM_BOT_TOKEN'], env.get('TELEGRAM_CHAT_ID', '@ya_promptik')

TOKEN, CHAT = cfg()

def call(method, data=None, files=None):
    r = requests.post(f'https://api.telegram.org/bot{TOKEN}/{method}', data=data or {}, files=files, timeout=300)
    j = r.json()
    if not j.get('ok'):
        sys.exit(f'{method} failed: {j}')
    return j['result']

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'call':
        data, files = {}, {}
        for a in sys.argv[3:]:
            k, v = a.split('=', 1)
            if k.startswith('file:'):
                files[k[5:]] = open(v, 'rb')
            else:
                data[k] = v
        print(json.dumps(call(sys.argv[2], data, files or None), ensure_ascii=False))
    elif cmd == 'video':
        mp4, cap = sys.argv[2], pathlib.Path(sys.argv[3]).read_text().strip()
        res = call('sendVideo', {'chat_id': CHAT, 'caption': cap, 'parse_mode': 'HTML',
                                 'supports_streaming': 'true', 'width': '1080', 'height': '1920'},
                   {'video': open(mp4, 'rb')})
        print(res['message_id'])
    elif cmd == 'text':
        txt = pathlib.Path(sys.argv[2]).read_text().strip()
        res = call('sendMessage', {'chat_id': CHAT, 'text': txt, 'parse_mode': 'HTML',
                                   'link_preview_options': json.dumps({'is_disabled': True})})
        print(res['message_id'])
        if len(sys.argv) > 3 and sys.argv[3] == 'pin':
            call('pinChatMessage', {'chat_id': CHAT, 'message_id': res['message_id'], 'disable_notification': 'true'})
