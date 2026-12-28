#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Робот цен для сайта «ПК-Инструменты»: собирает цены БП с Wildberries.
Запуск: python bot/prices.py            (проверяет устаревшие/нет записи)
       python bot/prices.py 0:7        (срез моделей для теста)
Результат: prices.json — этот файл читает сайт. Работает без сторонних библиотек."""
import json, os, re, sys, time, urllib.request, urllib.parse
from datetime import datetime, timezone

HDRS = {
 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
 'Accept': '*/*',
 'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
 'Origin': 'https://www.wildberries.ru',
 'Referer': 'https://www.wildberries.ru/',
}
DEST = '-1257786'
SEARCH_URL = ('https://search.wb.ru/exactmatch/ru/common/v9/search?appType=1&curr=rub&dest={dest}'
              '&query={q}&resultset=catalog&sort=popular&spp=30')
CARD_URL = 'https://card.wb.ru/cards/v4/list?appType=1&curr=rub&dest={dest}&spp=30&nm={nm}'
PAUSE_SEARCH = 30.0   # сек между поисками: WB ограничивает частые запросы
PAUSE_CARD = 2.0
MAX_JUMP = 0.30       # скачок цены больше 30% — подозрение на промах по карточке
FRESH_HOURS = 20      # повторная проверка модели, если данные старше

# model — точное имя в PSU_LIST сайта; q — запрос; must — подстроки в названии карточки;
# brand — обязательный бренд; watt — контроль мощности в названии (если есть)
MODELS = [
 {"model":"DeepCool PK550D","q":"DeepCool PK550D","must":["pk550d"],"brand":"deepcool"},
 {"model":"DeepCool PK650D","q":"DeepCool PK650D","must":["pk650d"],"brand":"deepcool"},
 {"model":"DeepCool PK750D","q":"DeepCool PK750D","must":["pk750d"],"brand":"deepcool"},
 {"model":"1STPLAYER NGDP 750W Gold","q":"1STPLAYER NGDP 750W","must":["ngdp"],"brand":"1stplayer","watt":750},
 {"model":"Montech Century G5 750W","q":"Montech Century G5","must":["century","g5"],"brand":"montech","watt":750},
 {"model":"be quiet! Pure Power 12 M 750W","q":"be quiet Pure Power 12 M 750W","must":["pure power","12 m"],"brand":"be quiet"},
 {"model":"1STPLAYER NGDP 850W Gold","q":"1STPLAYER NGDP 850W","must":["ngdp"],"brand":"1stplayer","watt":850},
 {"model":"MSI MAG A850GL PCIE5","q":"MSI MAG A850GL","must":["a850gl"],"brand":"msi"},
 {"model":"Corsair RM750x (2021)","q":"Corsair RM750x","must":["rm750x"],"brand":"corsair"},
 {"model":"Seasonic Focus GX-750","q":"Seasonic Focus GX-750","must":["gx-750"],"brand":"seasonic"},
 {"model":"Super Flower Leadex VII XG 1000W","q":"Super Flower Leadex VII XG","must":["leadex","xg"],"brand":"super flower","watt":1000},
 {"model":"Cooler Master V650 SFX Gold","q":"Cooler Master V650 SFX","must":["v650","sfx"],"brand":"cooler master"},
 {"model":"Cooler Master V850 SFX Gold","q":"Cooler Master V850 SFX","must":["v850","sfx"],"brand":"cooler master"},
 {"model":"Corsair SF750 (2024)","q":"Corsair SF750","must":["sf750"],"brand":"corsair","watt":750},
 {"model":"Corsair SF850 (2024)","q":"Corsair SF850","must":["sf850"],"brand":"corsair","watt":850},
 {"model":"SilverStone SX700-LPT","q":"SilverStone SX700","must":["sx700"],"brand":"silverstone"},
 {"model":"ASUS ROG Loki SFX-L 850W Platinum","q":"ASUS ROG Loki SFX-L","must":["loki"],"brand":"asus","watt":850},
 {"model":"be quiet! TFX Power 3 300W Gold","q":"be quiet TFX Power 3","must":["tfx power"],"brand":"be quiet","watt":300},
 {"model":"SilverStone TX500 Gold","q":"SilverStone TX500","must":["tx500"],"brand":"silverstone","watt":500},
 {"model":"Enhance ENP-7660B 600W","q":"Enhance ENP-7660B","must":["7660b"],"brand":"enhance"},
 {"model":"FSP FX500G 500W","q":"FSP FX500G","must":["fx500g"],"brand":"fsp","watt":500},
]
BAD_WORDS = ['кабел','cable','адаптер','adapter','сумка','чехол','футболка','наклейка','подставка','шлейф']
GOOD_HINTS = ['блок','psu','power supply']

def http_json(url, retries=2):
    for a in range(retries+1):
        try:
            req = urllib.request.Request(url, headers=HDRS)
            return json.loads(urllib.request.urlopen(req, timeout=30).read().decode('utf-8'))
        except Exception:
            if a == retries: return None
            time.sleep(6)
    return None

def norm(s):
    return re.sub(r'\s+', ' ', (s or '').lower().replace('ё','е'))

def name_watt(name):
    m = re.search(r'(\d{3})\s*(?:w|вт)\b', norm(name))
    return int(m.group(1)) if m else None

def search(q):
    url = SEARCH_URL.format(dest=DEST, q=urllib.parse.quote(q))
    for w in (0, 12, 30, 45):
        if w: time.sleep(w)
        d = http_json(url)
        prods = (d or {}).get('products') or []
        if prods: return prods
    return []

def card_price(nm):
    d = http_json(CARD_URL.format(dest=DEST, nm=nm))
    prods = (d or {}).get('products') or []
    if not prods: return None
    sz = (prods[0].get('sizes') or [{}])[0]
    v = (sz.get('price') or {}).get('product')
    return round(v/100) if v and v > 0 else None

def needs_check(entry):
    if entry is None: return True
    if entry.get('stale') or entry.get('suspect'): return True
    try:
        ts = datetime.fromisoformat(entry.get('ts'))
        return (datetime.now(timezone.utc) - ts).total_seconds() > FRESH_HOURS*3600
    except Exception:
        return True

def main():
    data = {"version":1, "updated":None, "source":"wildberries", "prices":{}}
    if os.path.exists('prices.json'):
        try: data = json.load(open('prices.json', encoding='utf-8'))
        except Exception: pass
    slice_arg = sys.argv[1] if len(sys.argv) > 1 else None
    if slice_arg:
        a, b = slice_arg.split(':'); a, b = int(a), int(b)
        todo = MODELS[a:b]
    else:
        todo = [m for m in MODELS if needs_check(data['prices'].get(m['model']))]
    now = datetime.now(timezone.utc).isoformat(timespec='seconds')
    for m in todo:
        model = m['model']
        prev = data['prices'].get(model)
        cands = []
        for p in search(m['q'])[:60]:
            name = p.get('name') or ''
            nl = norm(name)
            if any(b in nl for b in BAD_WORDS): continue
            if not any(g in nl for g in GOOD_HINTS): continue
            if m.get('brand') and m['brand'] not in nl: continue
            if not all(t in nl for t in m['must']): continue
            if 'watt' in m:
                w = name_watt(name)
                if w is not None and w != m['watt']: continue
            cands.append(p)
        got = None
        for p in cands[:3]:
            price = card_price(p.get('id'))
            if price:
                got = {"price":price, "card":(p.get('name') or '')[:120], "id":str(p.get('id')), "ts":now}
                break
        if got:
            if prev and prev.get('price') and abs(got['price']-prev['price'])/prev['price'] > MAX_JUMP:
                got = dict(prev); got['suspect'] = True; got['ts'] = now
                print(f"SUSPECT {model}: скачок цены — оставляю предыдущий {prev['price']} ₽")
            else:
                print(f"OK      {model}: {got['price']} ₽ | {got['card'][:65]}")
        else:
            if prev:
                got = dict(prev); got['stale'] = True; got['ts'] = now
                print(f"MISS    {model}: не найден, беру предыдущий {prev.get('price')} ₽")
            else:
                print(f"MISS    {model}: не найден на WB")
        if got: data['prices'][model] = got
        time.sleep(PAUSE_SEARCH if not got else PAUSE_CARD)
    data['updated'] = now
    with open('prices.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    fresh = sum(1 for e in data['prices'].values() if not e.get('stale') and not e.get('suspect'))
    print(f"Итог: всего {len(data['prices'])} записей, свежих {fresh}, подозрительных "
          f"{sum(1 for e in data['prices'].values() if e.get('suspect'))}")

if __name__ == '__main__':
    main()
