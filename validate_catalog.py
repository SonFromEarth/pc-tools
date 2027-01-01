#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Валидатор catalog.json для проекта «ПК-Инструменты».
#
# Проверяет реальную структуру каталога (все данные — в specs, не в корне объекта):
#   1. Общая структура: categories, updated (ДД.ММ.ГГГГ), items.
#   2. Каждая позиция: id (формат + уникальность), name/category/brand/desc,
#      category есть в categories, price — число > 0 (отсутствие или null —
#      предупреждение, не ошибка), specs непустой,
#      pros/cons/sources/links — списки без пустых строк, links — пары [название, url].
#   3. CPU: TDP, Сокет, Потребление (PPT/PL2); PPT >= TDP.
#   4. Материнки: Сокет, Форм-фактор, Память, Слотов памяти, Разъёмов M.2,
#      VRM-уровень (целое 1..5); единообразие поля SATA.
#   5. GPU: Память, Шина, TGP, Разъёмы питания; build.rec/conn/len.
#   6. PSU: Мощность (100..2000 Вт), build с t и atx3 (0/1).
#   7. Кросс-проверки: Сокет плат и Сокеты кулеров должны существовать среди CPU.
#   8. Если рядом лежит prices.json — ключи записей в секции prices должны быть
#      только id каталога (названия моделей как ключи не поддерживаются);
#      записи вне каталога хранятся в секции outside_catalog и не проверяются
#      на id. Лёгкая проверка записей: price — число > 0, stale — булево,
#      ts — непустая строка; card/wb_id/suspect — необязательные.
#
# Единое правило цен (этап 3): цены в catalog.json обновляет только build.py
# из prices.json. Отсутствующая цена (price=null или нет поля) — не ошибка:
# каталог показывает «Цена неизвестна» и не должен падать.
#
# Запуск из корня репозитория:  python validate_catalog.py
# Коды выхода: 0 — ошибок нет, 1 — есть ошибки, 2 — каталог не читается.

import json
import os
import re
import sys

CATALOG = "catalog.json"
PRICES = "prices.json"

ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")
DATE_RE = re.compile(r"^\d{2}\.\d{2}\.\d{4}$")

errors = []
warns = []


def err(msg):
    errors.append(msg)


def warn(msg):
    warns.append(msg)


def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def num(s):
    # Первое число из строки: '125 / 253 Вт' -> 125
    if s is None:
        return None
    m = re.search(r"\d+(?:[.,]\d+)?", str(s))
    return float(m.group().replace(",", ".")) if m else None


def nonempty_str(v):
    return isinstance(v, str) and v.strip() != ""


def check_common(item, cats):
    iid = item.get("id")
    if not nonempty_str(iid) or not ID_RE.match(iid):
        err(f"id: пустой или не в формате [a-z0-9-]: {iid!r}")
        return False

    for field in ("name", "category", "brand", "desc"):
        if not nonempty_str(item.get(field)):
            err(f"{iid}: пустое поле {field}")

    cat = item.get("category")
    if cat and cat not in cats:
        err(f"{iid}: category={cat!r} нет в categories")

    price = item.get("price")
    if price is None:
        warn(f"{iid}: цена не указана (price отсутствует или null) — каталог покажет «Цена неизвестна»")
    elif not is_num(price) or price <= 0:
        err(f"{iid}: price должен быть числом больше 0, сейчас {price!r}")
    elif not (300 <= price <= 3000000):
        warn(f"{iid}: цена {price} вне обычного диапазона 300..3000000")

    specs = item.get("specs")
    if not isinstance(specs, dict) or not specs:
        err(f"{iid}: specs должен быть непустым словарём")
        return True
    for k, v in specs.items():
        if not nonempty_str(k):
            err(f"{iid}: пустой ключ в specs")
        ok_val = (isinstance(v, str) and v.strip() != "") or is_num(v)
        if not ok_val:
            err(f"{iid}: specs[{k!r}] пустой или не строка/число (сейчас {v!r})")

    for field in ("pros", "cons", "sources"):
        if item.get(field) is not None:
            v = item[field]
            if not isinstance(v, list):
                err(f"{iid}: {field} должен быть списком")
            elif any(not nonempty_str(x) for x in v):
                err(f"{iid}: в {field} есть пустые строки")
        elif field == "sources":
            warn(f"{iid}: нет поля sources")

    links = item.get("links")
    if links is not None:
        if not isinstance(links, list):
            err(f"{iid}: links должен быть списком")
        else:
            for l in links:
                if not (isinstance(l, list) and len(l) == 2
                        and nonempty_str(l[0]) and isinstance(l[1], str)
                        and l[1].startswith(("http://", "https://"))):
                    err(f"{iid}: битая ссылка (нужна пара [название, url]): {l!r}")

    who = item.get("who")
    if who is not None and not nonempty_str(who):
        err(f"{iid}: who должен быть непустой строкой")

    return True


def check_cpu(item):
    iid = item["id"]
    s = item["specs"]
    for k in ("TDP", "Сокет", "Потребление (PPT/PL2)"):
        if k not in s:
            err(f"{iid} (cpu): нет specs[{k!r}]")
    tdp = num(s.get("TDP"))
    ppt = num(s.get("Потребление (PPT/PL2)"))
    if ppt is None:
        err(f"{iid} (cpu): не удалось извлечь PPT из строки «Потребление (PPT/PL2)»")
    elif tdp is not None and ppt < tdp:
        err(f"{iid} (cpu): PPT ({ppt:g}) меньше TDP ({tdp:g})")


def check_mb(item):
    iid = item["id"]
    s = item["specs"]
    for k in ("Сокет", "Форм-фактор", "Память", "Слотов памяти", "Разъёмов M.2", "VRM-уровень"):
        if k not in s:
            err(f"{iid} (mb): нет specs[{k!r}]")
    v = num(s.get("VRM-уровень"))
    if v is None or not (1 <= v <= 5):
        err(f"{iid} (mb): VRM-уровень должен быть 1..5, сейчас {s.get('VRM-уровень')!r}")
    if "SATA-порты" in s and "SATA-портов" in s:
        warn(f"{iid} (mb): оба поля «SATA-порты» и «SATA-портов» — оставить одно")
    elif "SATA-портов" in s:
        warn(f"{iid} (mb): поле «SATA-портов» — заменить на «SATA-порты» (как у остальных плат)")


def check_gpu(item):
    iid = item["id"]
    s = item["specs"]
    for k in ("Память", "Шина", "TGP", "Разъёмы питания"):
        if k not in s:
            err(f"{iid} (gpu): нет specs[{k!r}]")
    b = item.get("build")
    if not isinstance(b, dict):
        err(f"{iid} (gpu): нет объекта build")
        return
    for k in ("rec", "conn", "len"):
        if b.get(k) is None:
            err(f"{iid} (gpu): не заполнено build.{k}")
    rec = b.get("rec")
    if is_num(rec) and not (300 <= rec <= 2000):
        warn(f"{iid} (gpu): build.rec={rec} выглядит странно (обычно 300..1200 Вт)")


def check_psu(item):
    iid = item["id"]
    s = item["specs"]
    if "Мощность" not in s:
        err(f"{iid} (psu): нет specs['Мощность']")
    else:
        w = num(s["Мощность"])
        if w is None or not (100 <= w <= 2000):
            err(f"{iid} (psu): мощность {s['Мощность']!r} вне диапазона 100..2000 Вт")
    b = item.get("build")
    if not isinstance(b, dict) or not b:
        err(f"{iid} (psu): нет объекта build")
        return
    if "t" not in b:
        err(f"{iid} (psu): нет build.t")
    if b.get("atx3") not in (0, 1):
        err(f"{iid} (psu): build.atx3 должен быть 0 или 1, сейчас {b.get('atx3')!r}")


def main():
    if not os.path.exists(CATALOG):
        print(f"! Не найден {CATALOG} — запустите из корня репозитория.")
        sys.exit(2)
    try:
        data = json.load(open(CATALOG, encoding="utf-8"))
    except Exception as e:
        print(f"! {CATALOG} не читается как JSON: {e}")
        sys.exit(2)

    print(f"Валидация {CATALOG}...")

    cats = data.get("categories")
    if not isinstance(cats, dict) or not all(
            nonempty_str(k) and nonempty_str(v) for k, v in cats.items()):
        err("categories: должен быть непустым словарём строк")

    updated = data.get("updated")
    if not nonempty_str(updated) or not DATE_RE.match(updated):
        warn(f"updated: ожидалась дата вида ДД.ММ.ГГГГ, сейчас {updated!r}")

    items = data.get("items")
    if not isinstance(items, list) or not items:
        err("items: должен быть непустым списком")
        print("ПРОВАЛ: каталог пуст или битый.")
        sys.exit(1)

    seen = set()
    dupes = set()
    cpu_sockets = set()

    for item in items:
        if not isinstance(item, dict):
            err(f"items: элемент не словарь: {str(item)[:60]!r}")
            continue
        if not check_common(item, cats or {}):
            continue
        iid = item["id"]
        if iid in seen:
            dupes.add(iid)
        seen.add(iid)

        cat = item.get("category")
        if cat == "cpu":
            check_cpu(item)
            soc = item["specs"].get("Сокет")
            if nonempty_str(soc):
                cpu_sockets.add(soc)
        elif cat == "mb":
            check_mb(item)
        elif cat == "gpu":
            check_gpu(item)
        elif cat == "psu":
            check_psu(item)

    if dupes:
        err(f"дубли id: {', '.join(sorted(dupes))}")

    # Кросс-проверка сокетов плат и кулеров против CPU
    for item in items:
        if not isinstance(item, dict):
            continue
        cat = item.get("category")
        if cat in ("mb", "cooler"):
            soc = item["specs"].get("Сокет") if cat == "mb" else item["specs"].get("Сокеты")
            if nonempty_str(soc):
                for token in [x.strip() for x in soc.split(",")]:
                    if token and token not in cpu_sockets:
                        warn(f"{item['id']} ({cat}): сокет {token!r} не встречается ни у одного CPU в каталоге (ок, если позиция устаревшая)")

    # prices.json, если лежит рядом
    if os.path.exists(PRICES):
        try:
            prices = json.load(open(PRICES, encoding="utf-8"))
            records = prices.get("prices", {})
            # ключ записи — только постоянный id товара из catalog.json
            outside = prices.get("outside_catalog", {})
            out_keys = set(outside) if isinstance(outside, dict) else set()
            miss = []
            for k, rec in records.items():
                if k not in seen:
                    miss.append(k)
                if isinstance(rec, dict):
                    p = rec.get("price")
                    if not is_num(p) or p <= 0:
                        warn(f"prices.json[{k}]: price не положительное число ({p!r}) — запись применена не будет")
                    if not isinstance(rec.get("stale"), bool):
                        warn(f"prices.json[{k}]: нет поля stale или оно не булево — запись применена не будет")
                    if not isinstance(rec.get("ts"), str) or not rec.get("ts"):
                        warn(f"prices.json[{k}]: нет непустой строки ts (время проверки цены)")
            dup = out_keys & set(records)
            if dup:
                warn(f"prices.json: записи в outside_catalog дублируют prices: {', '.join(sorted(dup))}")
            if miss:
                warn(f"prices.json: ключи не совпадают с id каталога: {', '.join(sorted(miss))}")
        except Exception as e:
            warn(f"prices.json не читается как JSON: {e}")

    counts = {}
    for item in items:
        if isinstance(item, dict) and nonempty_str(item.get("category")):
            counts[item["category"]] = counts.get(item["category"], 0) + 1
    print("позиции:", ", ".join(f"{k}={v}" for k, v in sorted(counts.items())))
    print(f"всего: {len(items)}")

    for w in warns:
        print(f"  ~ {w}")
    for e in errors:
        print(f"  ! {e}")

    if errors:
        print(f"\nПРОВАЛ: ошибок {len(errors)}, предупреждений {len(warns)}")
        sys.exit(1)
    print(f"\nОК: ошибок нет, предупреждений {len(warns)}")
    sys.exit(0)


if __name__ == "__main__":
    main()
