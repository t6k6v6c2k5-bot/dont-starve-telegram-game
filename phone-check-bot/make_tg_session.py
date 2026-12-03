"""Запустите ОДИН раз у себя на компьютере, чтобы получить TG_SESSION для бота.

    pip install telethon
    python make_tg_session.py

Скрипт спросит API ID и API HASH (https://my.telegram.org → API development tools),
номер служебного аккаунта и код из Telegram. В конце напечатает строку сессии —
вставьте её в Railway в переменную TG_SESSION. Никому её не показывайте:
это полный доступ к аккаунту.
"""
from telethon.sessions import StringSession
from telethon.sync import TelegramClient

api_id = int(input("API ID: ").strip())
api_hash = input("API HASH: ").strip()

with TelegramClient(StringSession(), api_id, api_hash) as client:
    print("\nTG_SESSION =\n")
    print(client.session.save())
    print("\nTG_API_ID =", api_id)
    print("TG_API_HASH =", api_hash)
