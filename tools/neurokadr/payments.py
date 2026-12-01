"""Оплата картой через monobank (plata by mono, эквайринг для ФОП). Включается переменной MONO_TOKEN
(токен из web.monobank.ua → Еквайринг; для теста — тестовый токен с api.monobank.ua).
Счёт: POST /api/merchant/invoice/create → pageUrl. Статус приходит вебхуком с подписью X-Sign (ECDSA, SHA-256),
открытый ключ — GET /api/merchant/pubkey (кэшируется, при неудачной проверке перечитывается)."""
import base64, os
import requests
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec

API = 'https://api.monobank.ua'
_pub = {'key': None}


def enabled(): return bool(os.environ.get('MONO_TOKEN'))


def _h(): return {'X-Token': os.environ['MONO_TOKEN']}


def create_invoice(uah, reference, title, redirect_url, webhook_url):
    """Сумма в гривнах → (invoice_id, page_url)."""
    r = requests.post(f'{API}/api/merchant/invoice/create', headers=_h(), timeout=20, json={
        'amount': int(round(uah * 100)), 'ccy': 980,
        'merchantPaymInfo': {'reference': reference, 'destination': title},
        'redirectUrl': redirect_url, 'webHookUrl': webhook_url, 'validity': 3600})
    r.raise_for_status(); d = r.json()
    return d['invoiceId'], d['pageUrl']


def invoice_status(invoice_id):
    r = requests.get(f'{API}/api/merchant/invoice/status', params={'invoiceId': invoice_id}, headers=_h(), timeout=20)
    r.raise_for_status(); return r.json()


def _load_pub(force=False):
    if _pub['key'] is None or force:
        r = requests.get(f'{API}/api/merchant/pubkey', headers=_h(), timeout=20); r.raise_for_status()
        _pub['key'] = serialization.load_pem_public_key(base64.b64decode(r.json()['key']))
    return _pub['key']


def verify(body: bytes, x_sign: str) -> bool:
    if not x_sign: return False
    sig = base64.b64decode(x_sign)
    for force in (False, True):  # ключ мог смениться — перечитываем один раз
        try:
            _load_pub(force).verify(sig, body, ec.ECDSA(hashes.SHA256())); return True
        except InvalidSignature:
            continue
        except Exception:
            return False
    return False
