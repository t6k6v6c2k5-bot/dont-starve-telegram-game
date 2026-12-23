#!/usr/bin/env python3
"""Convert tg/guides/*.html (Telegram HTML) to Telegraph pages; create or edit them.
Token: ~/.config/promptik/telegraph.json (never commit). Page URLs saved to tg/guides/telegraph.json."""
import json, os, re, html, sys, requests
from html.parser import HTMLParser
D = os.path.dirname(os.path.abspath(__file__)); G = os.path.join(D, 'guides')
TOK = json.load(open(os.path.expanduser('~/.config/promptik/telegraph.json')))['result']['access_token']
OUT = os.path.join(G, 'telegraph.json')
pages = json.load(open(OUT)) if os.path.exists(OUT) else {}
ORDER = ['base', 'forest', 'car', 'planes', 'tv', 'printer', 'smarthome', 'sleep', 'minecraft', 'limits', 'headunit', 'pcb', 'telescope', 'freeapps', 'ocean', 'realthings2', 'sitedesign', 'receipt', 'buddy', 'homeworkshop', 'mcbuilder', 'oldtech', 'pixelpanel', 'boardgames', 'blackout','studio','workbench','obs','pcbcheck','contentskills','tgagent','freevoice','ytshorts','sitefree','nosubs']
TAGMAP = {'b': 'b', 'i': 'i', 'u': 'u', 'code': 'code', 'a': 'a', 'strong': 'b', 'em': 'i'}

class P(HTMLParser):  # inline parser -> list of nodes
    def __init__(s): super().__init__(convert_charrefs=True); s.root = []; s.st = [s.root]
    def handle_starttag(s, t, a):
        n = {'tag': TAGMAP.get(t, 'b'), 'children': []}
        if t == 'a': n['attrs'] = {'href': dict(a).get('href', '')}
        s.st[-1].append(n); s.st.append(n['children'])
    def handle_endtag(s, t):
        if len(s.st) > 1: s.st.pop()
    def handle_data(s, d): s.st[-1].append(d)
def inline(txt): p = P(); p.feed(txt); return p.root

def convert(src, base_url):
    src = src.replace('{BASE}', f'<a href="{base_url}">Шаг 0: подготовка компьютера</a>' if base_url else 'Шаг 0')
    lines = src.strip().split('\n'); title = re.sub(r'<[^>]+>', '', html.unescape(lines[0])).strip()
    body = '\n'.join(lines[1:]); nodes = []
    for m in re.finditer(r'<pre>.*?</pre>|<blockquote>.*?</blockquote>|(?:(?!<pre>|<blockquote>).)+', body, re.S):
        chunk = m.group(0); kind = 'blk' if chunk.startswith(('<pre>', '<blockquote>')) else 'txt'
        if kind == 'blk':
            tag = 'pre' if chunk.startswith('<pre>') else 'blockquote'
            inner = chunk[len(tag) + 2:-(len(tag) + 3)]
            nodes.append({'tag': tag, 'children': [html.unescape(inner)] if tag == 'pre' else inline(inner)}); continue
        para = []
        for ln in chunk.split('\n'):
            if not ln.strip():
                if para: nodes.append({'tag': 'p', 'children': para}); para = []
                continue
            m = re.fullmatch(r'\s*<b>([^<]+)</b>\s*', ln)
            if m and len(m.group(1)) < 70:
                if para: nodes.append({'tag': 'p', 'children': para}); para = []
                nodes.append({'tag': 'h4', 'children': [html.unescape(m.group(1))]}); continue
            if para: para.append({'tag': 'br'})
            para += inline(ln)
        if para: nodes.append({'tag': 'p', 'children': para})
    nodes.append({'tag': 'hr'})
    nodes.append({'tag': 'p', 'children': ['Все инструкции и новые разборы — в Telegram ',
                  {'tag': 'a', 'attrs': {'href': 'https://t.me/ya_promptik'}, 'children': ['@ya_promptik']},
                  ' и Instagram ', {'tag': 'a', 'attrs': {'href': 'https://instagram.com/ya.promptik'}, 'children': ['@ya.promptik']}, '.']})
    return title, nodes

ONLY = sys.argv[1:]  # e.g. telegraph_pages.py telescope — only new pages, avoids FLOOD_WAIT
for g in ORDER:
    if ONLY and g not in ONLY: continue
    f = os.path.join(G, g + '.html')
    if not os.path.exists(f): continue
    title, nodes = convert(open(f).read(), pages.get('base', {}).get('url'))
    data = {'access_token': TOK, 'title': title[:256], 'author_name': 'Промптик', 'author_url': 'https://t.me/ya_promptik',
            'content': json.dumps(nodes, ensure_ascii=False), 'return_content': 'false'}
    if g in pages: r = requests.post(f"https://api.telegra.ph/editPage/{pages[g]['path']}", data=data, timeout=60).json()
    else: r = requests.post('https://api.telegra.ph/createPage', data=data, timeout=60).json()
    assert r.get('ok'), (g, r)
    pages[g] = {'path': r['result']['path'], 'url': r['result']['url'], 'title': title}
    json.dump(pages, open(OUT, 'w'), ensure_ascii=False, indent=1); print(g, pages[g]['url'])
# second pass: pages created before base existed need the real Шаг 0 link
if 'base' in pages and not ONLY:
    for g in ORDER[1:]:
        if g in pages and '{BASE}' in open(os.path.join(G, g + '.html')).read():
            title, nodes = convert(open(os.path.join(G, g + '.html')).read(), pages['base']['url'])
            r = requests.post(f"https://api.telegra.ph/editPage/{pages[g]['path']}", data={'access_token': TOK, 'title': title[:256],
                'author_name': 'Промптик', 'author_url': 'https://t.me/ya_promptik', 'content': json.dumps(nodes, ensure_ascii=False)}, timeout=60).json()
            assert r.get('ok'), (g, r)
print('done')
