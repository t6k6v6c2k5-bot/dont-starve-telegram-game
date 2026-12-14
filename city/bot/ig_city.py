"""Pixel City Instagram bot: keeps the city's residents in sync with your followers
and posts Reels. Uses instagrapi (an unofficial Instagram API) with YOUR personal account.

  python ig_city.py login                     # once, on your own computer: saves session.json
  python ig_city.py sync                      # followers -> city (new move in, unfollowers move out)
  python ig_city.py loop --hours 4            # sync forever, every ~4 hours
  python ig_city.py post reel.mp4 --caption "..."          # shows what would be posted
  python ig_city.py post reel.mp4 --caption "..." --yes    # actually posts the Reel
  python ig_city.py sync --from-file names.txt             # import a list without Instagram

Settings (environment variables):
  CITY_URL        https://pixel-city.vladgol2284.workers.dev
  SYNC_TOKEN      the city's secret sync key (required for sync)
  IG_SESSION_FILE where the login session lives (default: session.json next to this file)
  IG_SESSION_B64  the session file as base64 (for servers like Railway, instead of the file)

The password is typed in once at `login` and is never stored: only the session is saved.
Keep session.json private — it gives access to your account.
"""
import argparse
import base64
import getpass
import json
import os
import random
import sys
import time
from pathlib import Path

import requests

HERE = Path(__file__).resolve().parent
CITY_URL = os.environ.get("CITY_URL", "https://pixel-city.vladgol2284.workers.dev").rstrip("/")
SESSION_FILE = Path(os.environ.get("IG_SESSION_FILE", HERE / "session.json"))


def log(*a):
    print(time.strftime("%Y-%m-%d %H:%M:%S"), *a, flush=True)


# ---------------------------------------------------------------- Instagram
def client():
    from instagrapi import Client

    cl = Client()
    cl.delay_range = [2, 6]  # behave like a person: pause between requests
    b64 = os.environ.get("IG_SESSION_B64")
    if b64:
        cl.set_settings(json.loads(base64.b64decode(b64)))
    elif SESSION_FILE.exists():
        cl.load_settings(SESSION_FILE)
    else:
        sys.exit("Нет сессии. Сначала выполни:  python ig_city.py login")
    # re-use the saved session; the password is never sent again
    from instagrapi.exceptions import LoginRequired
    try:
        cl.account_info()
    except LoginRequired:
        sys.exit("Сессия Instagram истекла: выполни  python ig_city.py login  заново")
    return cl


def cmd_login(args):
    from instagrapi import Client

    cl = Client()
    cl.delay_range = [2, 6]
    cl.challenge_code_handler = lambda username, choice: input(f"Код подтверждения из {choice} для {username}: ").strip()
    username = input("Логин Instagram: ").strip().lstrip("@")
    password = getpass.getpass("Пароль (не сохраняется): ")
    code = input("Код 2FA (Enter, если 2FA выключена): ").strip()
    cl.login(username, password, verification_code=code)
    cl.dump_settings(SESSION_FILE)
    os.chmod(SESSION_FILE, 0o600)
    log(f"Готово: вошли как @{cl.username}. Сессия сохранена в {SESSION_FILE}")
    log("Для сервера (Railway) положи в переменную IG_SESSION_B64 это значение:")
    print(base64.b64encode(SESSION_FILE.read_bytes()).decode())


def fetch_followers(cl):
    users = cl.user_followers(cl.user_id, amount=0)
    return sorted({u.username.lower() for u in users.values()})


# ---------------------------------------------------------------- city API
def city_post(path, body):
    token = os.environ.get("SYNC_TOKEN")
    if not token:
        sys.exit("Нужна переменная SYNC_TOKEN (секретный ключ города)")
    r = requests.post(CITY_URL + path, json=body, headers={"Authorization": "Bearer " + token}, timeout=60)
    r.raise_for_status()
    return r.json()


def city_population():
    r = requests.get(CITY_URL + "/api/state", timeout=30)
    r.raise_for_status()
    return r.json().get("pop", 0)


def cmd_sync(args):
    if args.from_file:
        names = [line.strip().lstrip("@") for line in Path(args.from_file).read_text(encoding="utf-8").splitlines() if line.strip()]
        res = city_post("/api/sync", {"add": names})
        log("Импорт из файла:", res)
        return
    cl = client()
    followers = fetch_followers(cl)
    pop = city_population()
    log(f"Подписчиков: {len(followers)}, жителей сейчас: {pop}")
    # If Instagram returned a suspiciously short list, don't evict anyone this time.
    if pop and len(followers) < pop * 0.7:
        log("Список подозрительно короткий — только добавляю новых, никого не выселяю")
        res = city_post("/api/sync", {"add": followers})
    else:
        res = city_post("/api/sync", {"followers": followers})
    log("Город обновлён:", res)
    if not os.environ.get("IG_SESSION_B64"):
        cl.dump_settings(SESSION_FILE)


def cmd_loop(args):
    while True:
        try:
            cmd_sync(args)
        except SystemExit:
            raise
        except Exception as e:  # keep running; Instagram hiccups are normal
            log("Ошибка синхронизации:", repr(e))
        hours = args.hours * random.uniform(0.85, 1.25)  # irregular schedule looks less robotic
        log(f"Следующая проверка через {hours:.1f} ч")
        time.sleep(hours * 3600)


def cmd_post(args):
    video = Path(args.video)
    if not video.exists():
        sys.exit(f"Нет файла {video}")
    print(f"Видео:   {video} ({video.stat().st_size / 1e6:.1f} МБ)")
    print(f"Подпись: {args.caption}")
    if not args.yes:
        print("\nЭто предпросмотр. Чтобы опубликовать, добавь --yes")
        return
    cl = client()
    media = cl.clip_upload(video, args.caption, thumbnail=Path(args.cover) if args.cover else None)
    log(f"Опубликовано: https://www.instagram.com/reel/{media.code}/")


def main():
    p = argparse.ArgumentParser(description="Pixel City Instagram bot")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("login").set_defaults(fn=cmd_login)
    s = sub.add_parser("sync")
    s.add_argument("--from-file", help="txt-файл с никами, по одному в строке (без Instagram)")
    s.set_defaults(fn=cmd_sync)
    lp = sub.add_parser("loop")
    lp.add_argument("--hours", type=float, default=4)
    lp.add_argument("--from-file", default=None, help=argparse.SUPPRESS)
    lp.set_defaults(fn=cmd_loop)
    po = sub.add_parser("post")
    po.add_argument("video")
    po.add_argument("--caption", required=True)
    po.add_argument("--cover", help="картинка-обложка (jpg)")
    po.add_argument("--yes", action="store_true", help="действительно опубликовать")
    po.set_defaults(fn=cmd_post)
    args = p.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
