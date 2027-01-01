#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Сборщик «ПК-Инструменты».

Единый источник данных — catalog.json. Скрипт генерирует из него:
  1. config-data.js — списки компонентов для build.html (MB, RAM, STOR, CASES, COOL, CPU_SOC)
  2. массивы CPUS / GPUS / PSUS внутри build.html
  3. встроенную копию данных (fallback) внутри catalog.html
  4. строку «Цены в базе обновлены ...» на catalog.html

Запуск из корня репозитория:  python build.py
Перед правками html/js файлов создаёт их резервные копии (*.bak).
Повторные запуски безопасны: данные просто перезаписываются из catalog.json.

Изменения v4:
  - ЕДИНОЕ ПРАВИЛО ЦЕН: prices.json -> build.py -> catalog.json (запись назад,
    компактный формат, бэкап *.bak) -> встроенные данные html. catalog.json,
    встроенная копия в catalog.html и данные config-data.js всегда согласованы;
  - ключ записи prices.json — только постоянный id товара из catalog.json;
    названия моделей как ключи не поддерживаются; применяются только записи
    со stale=False и price>0;
  - catalog.json перезаписывается только при реальных изменениях цен;
  - ошибка итоговой проверки останавливает сборку с кодом выхода 1.

Изменения v3:
  - перед сборкой автоматически запускается validate_catalog.py;
    при ошибках в каталоге (код выхода 1 или 2) сборка останавливается;
    если файла валидатора нет — сборка идёт дальше с предупреждением.

Изменения v2:
  - gen_cpus: w = PPT (specs «Потребление (PPT/PL2)»), tdp — отдельно, tpl — как раньше;
  - gen_mb: поле vrm из specs «VRM-уровень»;
  - validate: проверка наличия PPT у процессоров, PPT >= TDP, наличие VRM-уровня у плат.
"""

import json
import os
import re
import shutil
import subprocess
import sys

SRC = "catalog.json"
FILES = {"catalog": "catalog.html", "build": "build.html", "config": "config-data.js"}


def num(s):
    """Первое целое число из строки: '750 Вт' -> 750, '125 / 253 Вт' -> 125."""
    if s is None:
        return None
    m = re.search(r"\d+", str(s))
    return int(m.group()) if m else None


def parse_tdp(tdp):
    """'65 Вт' -> (65, None); '125 / 253 Вт' -> (125, 253)."""
    if tdp is None:
        return None, None
    parts = re.findall(r"\d+", str(tdp))
    w = int(parts[0]) if parts else None
    tpl = int(parts[1]) if len(parts) > 1 else None
    return w, tpl


def gb(v):
    """'500 ГБ' -> 500; '1 ТБ' -> 1; '2 ТБ' -> 2."""
    n = num(v)
    if n is None:
        return None
    return n // 1000 if n >= 1000 else n


def find(items, cat):
    return [i for i in items if i.get("category") == cat]


# ---------- генерация массивов конфигуратора ----------

def gen_cpu_soc(cpus):
    return {i["id"]: i["specs"].get("Сокет") for i in cpus if i.get("id")}


def gen_cpus(cpus):
    out = []
    for i in cpus:
        w, tpl = parse_tdp(i["specs"].get("TDP"))
        ppt = num(i["specs"].get("Потребление (PPT/PL2)"))
        if ppt is None:
            ppt = tpl if tpl is not None else w
        e = {"n": i["name"], "w": ppt, "id": i["id"], "tdp": w}
        if tpl is not None:
            e["tpl"] = tpl
        out.append(e)
    return out


def gen_gpus(gpus):
    out = [{"n": "Без отдельной видеокарты (встроенная графика)", "w": 0, "rec": 0,
            "conn": None, "id": None}]
    for i in gpus:
        b = i.get("build", {})
        out.append({
            "n": i["name"],
            "w": num(i["specs"].get("TGP")),
            "rec": b.get("rec"),
            "conn": b.get("conn"),
            "id": i["id"],
            "len": b.get("len"),
        })
    return out


def gen_psus(psus):
    out = []
    for i in psus:
        b = i.get("build", {})
        out.append({"n": i["name"], "w": num(i["specs"].get("Мощность")),
                    "t": b.get("t", ""), "atx3": b.get("atx3", 0), "id": i["id"]})
    return out


def gen_mb(mbs):
    out = []
    for i in mbs:
        s = i["specs"]
        out.append({"id": i["id"], "n": i["name"], "soc": s.get("Сокет"),
                    "form": s.get("Форм-фактор"), "ddr": s.get("Память"),
                    "slots": num(s.get("Слотов памяти")), "m2": num(s.get("Разъёмов M.2")),
                    "sata": num(s.get("SATA-порты", s.get("SATA-портов"))), "bio": i.get("bio"),
                    "vrm": num(s.get("VRM-уровень")),
                    "price": i.get("price")})
    return out


def gen_ram(rams):
    out = []
    for i in rams:
        s = i["specs"]
        mod = str(s.get("Модули в комплекте", "")).replace("×", "x")
        m = re.search(r"(\d+)x(\d+)", mod)
        out.append({"id": i["id"], "n": i["name"], "price": i.get("price"),
                    "type": s.get("Тип памяти"),
                    "cap": gb(s.get("Объём")),
                    "mod": int(m.group(1)) if m else None,
                    "freq": num(s.get("Частота")),
                    "rad": s.get("Радиатор")})
    return out


def gen_stor(stors):
    out = []
    kind_map = {"NVMe M.2": "m2", "SATA 2.5": "sata", "HDD 3.5": "hdd"}
    for i in stors:
        s = i["specs"]
        out.append({"id": i["id"], "n": i["name"], "price": i.get("price"),
                    "kind": kind_map.get(s.get("Тип"), s.get("Тип")),
                    "iface": s.get("Интерфейс"), "cap": gb(s.get("Объём"))})
    return out


def gen_cases(cases):
    out = []
    for i in cases:
        s = i["specs"]
        out.append({"id": i["id"], "n": i["name"], "price": i.get("price"),
                    "form": s.get("Форм-фактор"),
                    "gpu": num(s.get("Макс. длина видеокарты")),
                    "psu": s.get("Поддержка БП"),
                    "fans": num(s.get("Мест под вентиляторы")),
                    "coolH": num(s.get("Макс. высота кулера")),
                    "rad": num(s.get("Макс. радиатор СЖО"))})
    return out


def gen_cool(cools):
    out = []
    for i in cools:
        s = i["specs"]
        soc = s.get("Сокеты")
        out.append({"id": i["id"], "n": i["name"], "price": i.get("price"),
                    "kind": s.get("Тип"), "tdp": num(s.get("TDP охлаждения")),
                    "soc": [x.strip() for x in soc.split(",")] if soc else [],
                    "h": num(s.get("Высота")) if s.get("Высота") not in (None, "?") else "?",
                    "watt": num(s.get("Потребление (оценка)")),
                    "rad": num(s.get("Радиатор СЖО")) if "Радиатор СЖО" in s else None})
    return out


def to_js(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def write_config_js(data):
    items = data["items"]
    # Три поля карточек (components, protections, glossary) в config-data.js не попадают:
    # конфигуратору они не нужны, единый источник (catalog.json) хранит их полностью.
    items = [{k: v for k, v in i.items() if k not in ("components", "protections", "glossary")} for i in items]
    cats = find(items, "cpu"), find(items, "gpu"), find(items, "psu"), \
           find(items, "mb"), find(items, "ram"), find(items, "storage"), \
           find(items, "case"), find(items, "cooler")
    cpu, gpu, psu, mb, ram, stor, case, cool = cats
    header = (
        "/* СГЕНЕРИРОВАНО: python build.py — не править руками.\n"
        "   Единый источник данных: catalog.json. */\n"
        "/* n — название, price — ориентировочная цена, form у корпуса — максимальная поддерживаемая плата */\n"
    )
    body = (
        f"const CPU_SOC={to_js(gen_cpu_soc(cpu))};\n\n"
        f"const MB={to_js(gen_mb(mb))};\n\n"
        f"const RAM={to_js(gen_ram(ram))};\n\n"
        f"const STOR={to_js(gen_stor(stor))};\n\n"
        f"const CASES={to_js(gen_cases(case))};\n\n"
        f"const COOL={to_js(gen_cool(cool))};\n"
    )
    with open(FILES["config"], "w", encoding="utf-8") as f:
        f.write(header + body)


# ---------- патчи html ----------

def backup(path):
    if not os.path.exists(path + ".bak"):
        shutil.copy2(path, path + ".bak")


def patch(path, pattern, repl, label, count=1):
    s = open(path, encoding="utf-8").read()
    new, n = re.subn(pattern, repl, s, count=count, flags=re.S)
    if n == 0:
        print(f"  ! ПАТЧ НЕ ПРИМЕНЁН: {label} ({path})")
        return False
    with open(path, "w", encoding="utf-8") as f:
        f.write(new)
    print(f"  ok: {label} ({n} замена)")
    return True


def patch_embedded(path, data):
    """Обновляет содержимое <script type=application/json id=embedded-data>."""
    s = open(path, encoding="utf-8").read()
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    rx = re.compile(r'(<script type="application/json" id="embedded-data">)(.*?)(</script>)', re.S)
    if rx.search(s):
        s2 = rx.sub(lambda m: m.group(1) + payload + m.group(3), s, count=1)
    else:
        # вставляем блок перед первым скриптом с кодом
        ins = '<script type="application/json" id="embedded-data">' + payload + "</script>"
        s2 = re.sub(r"(<script(?: [^>]*)?>)", ins + r"\1", s, count=1, flags=re.S)
    with open(path, "w", encoding="utf-8") as f:
        f.write(s2)
    print(f"  ok: встроенные данные обновлены ({path})")


def patch_date(path, updated):
    """Обновляет дату «Цены в базе обновлены ...», если такая строка есть в файле."""
    if not updated:
        return
    s = open(path, encoding="utf-8").read()
    if "Цены в базе обновлены" not in s:
        return
    patch(path, r"Цены в базе обновлены [\d.]+",
          lambda m: "Цены в базе обновлены " + updated, "дата цен", count=1)


def patch_build_fallback(path, data):
    """Локальный fallback цен для build.html (чтобы работало и без fetch)."""
    s = open(path, encoding="utf-8").read()
    if 'id="embedded-data"' in s:
        patch_embedded(path, data)
        return
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    ins = ('<script type="application/json" id="embedded-data">' + payload + "</script>")
    marker = "if(location.protocol==='https:'||location.protocol==='http:')"
    fallback = (
        "try{const fb=JSON.parse(document.getElementById('embedded-data').textContent);"
        "if(fb&&Array.isArray(fb.items)){fb.items.forEach(it=>{if(it&&it.id)PRICE[it.id]=parsePrice(it.price);});"
        "updatePrice();}}catch(e){}\n"
    )
    if marker in s:
        s = s.replace(marker, fallback + marker, 1)
        s = re.sub(r"(<script(?: [^>]*)?>)", ins + r"\1", s, count=1, flags=re.S)
        with open(path, "w", encoding="utf-8") as f:
            f.write(s)
        print("  ok: fallback цен для build.html добавлен")
    else:
        print("  ! маркер fallback не найден в build.html")


# ---------- единое правило цен ----------

def apply_prices(data):
    """Единое правило цен: prices.json -> build.py -> catalog.json.

    Ключ записи — постоянный id товара из catalog.json. Названия моделей как
    ключи не поддерживаются (они не постоянные идентификаторы). Применяются
    только записи со stale=False и price — число больше 0.
    После применения данные записываются обратно в catalog.json (компактный
    формат, как в исходном файле), поэтому catalog.json, встроенная копия
    в catalog.html и config-data.js всегда согласованы.
    """
    try:
        price_data = json.load(open("prices.json", encoding="utf-8"))
    except Exception as e:
        print(f"  ! prices.json не читается ({e}) — цены не применяются")
        return 0
    records = price_data.get("prices") if isinstance(price_data, dict) else None
    if not isinstance(records, dict):
        print("  ! prices.json: нет словаря prices — цены не применяются")
        return 0
    by_id = {item["id"]: item for item in data["items"]}
    total = stale = applied = unknown = suspect = 0
    for key, record in records.items():
        total += 1
        try:
            if not isinstance(record, dict):
                print(f"  ~ prices.json[{key}]: запись не объект ({type(record).__name__}) — запись пропущена")
                continue
            if record.get("suspect") is True:
                suspect += 1
                print(f"  ~ prices.json[{key}]: suspect=true — цена сомнительна, запись пропущена")
                continue
            if record.get("stale") is not False:
                stale += 1
                continue
            price = record.get("price")
            if not isinstance(price, (int, float)) or isinstance(price, bool) or price <= 0:
                print(f"  ~ prices.json[{key}]: price не число больше 0 ({price!r}) — запись пропущена")
                continue
            if key not in by_id:
                unknown += 1
                print(f"  ~ prices.json[{key}]: нет id в каталоге — запись пропущена")
                continue
            if by_id[key].get("price") != price:
                by_id[key]["price"] = price
                applied += 1
        except Exception as e:
            print(f"  ~ prices.json[{key}]: некорректная запись ({e.__class__.__name__}: {e}) — запись пропущена")
    print(f"  цены: применено {applied} из {total} (stale пропущено: {stale}, suspect пропущено: {suspect}, не найдено: {unknown})")
    if applied:
        write_back(data)
    return applied


def write_back(data):
    """Записывает merged-данные обратно в catalog.json (только при изменениях).

    Формат совпадает с исходным: компактный JSON без отступов и без перевода
    строки в конце. Данные не «чищатся» — все поля исходного файла сохраняются.
    """
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    current = open(SRC, encoding="utf-8").read()
    if current == payload or current == payload + "\n":
        print(f"  ok: {SRC} уже согласован с prices.json")
        return
    backup(SRC)
    with open(SRC, "w", encoding="utf-8") as f:
        f.write(payload)
    print(f"  ok: {SRC} перезаписан ценами из prices.json (бэкап: {SRC}.bak, если его не было)")


# ---------- проверки ----------

def validate(data):
    items = data["items"]
    ids = {i["id"] for i in items}
    ok = True
    cfg = open(FILES["config"], encoding="utf-8").read()
    refs = set(re.findall(r'"id":"([^"]+)"', cfg))
    miss = refs - ids
    if miss:
        print("  ! id из config-data.js нет в catalog.json:", sorted(miss))
        ok = False
    b = open(FILES["build"], encoding="utf-8").read()
    for arr in ("CPUS", "GPUS", "PSUS"):
        m = re.search(r"const %s=(\[.*?\]);" % arr, b, re.S)
        if not m:
            print(f"  ! {arr} не найден в build.html")
            ok = False
            continue
        conv = re.sub(r'([{,])(\w+):', r'\1"\2":', m.group(1))
        refs = set(re.findall(r'"id":"([^"]+)"', conv)) - {""}
        miss = refs - ids
        if miss:
            print(f"  ! id из {arr} нет в catalog.json:", sorted(miss))
            ok = False
    # PPT/TDP у процессоров и VRM-уровень у плат (v2)
    for c in find(items, "cpu"):
        tdp, _ = parse_tdp(c["specs"].get("TDP"))
        ppt = num(c["specs"].get("Потребление (PPT/PL2)"))
        if ppt is None:
            print(f"  ! {c['id']}: нет specs['Потребление (PPT/PL2)']")
            ok = False
        elif tdp is not None and ppt < tdp:
            print(f"  ! {c['id']}: PPT ({ppt}) меньше TDP ({tdp})")
            ok = False
    for m_ in find(items, "mb"):
        v = num(m_["specs"].get("VRM-уровень"))
        if v is None or not (1 <= v <= 5):
            print(f"  ! {m_['id']}: нет или неверный specs['VRM-уровень'] (ожидалось 1..5)")
            ok = False
    counts = {c: len(find(items, c)) for c in
              ("gpu", "cpu", "psu", "mb", "ram", "storage", "case", "cooler")}
    print("  позиции:", ", ".join(f"{k}={v}" for k, v in counts.items()))
    return ok


def run_validator():
    """Запускает validate_catalog.py из корня репозитория.

    Коды выхода валидатора: 0 — ошибок нет, 1 — есть ошибки в каталоге,
    2 — каталог не читается. При любом ненулевом коде сборка останавливается:
    генерировать config-data.js и патчить страницы из битого каталога нельзя.
    """
    if not os.path.exists("validate_catalog.py"):
        print("0) валидация: validate_catalog.py не найден — проверки каталога ПРОПУЩЕНЫ")
        return
    print("0) валидация каталога")
    r = subprocess.run([sys.executable, "validate_catalog.py"])
    if r.returncode == 0:
        return
    if r.returncode == 2:
        sys.exit("СБОРКА ПРЕРВАНА: catalog.json не читается как JSON. "
                 "Исправьте файл и запустите python build.py снова.")
    sys.exit("СБОРКА ПРЕРВАНА: каталог не прошёл валидацию (ошибки выше). "
             "Исправьте их и запустите python build.py снова.")


def main():
    if not os.path.exists(SRC):
        sys.exit(f"Не найден {SRC} — запустите из корня репозитория.")
    run_validator()
    data = json.load(open(SRC, encoding="utf-8"))

    for item in find(data["items"], "gpu"):
        build = item.get("build") or {}
        missing = [k for k in ("rec", "conn", "len") if build.get(k) is None]
        if missing:
            raise ValueError(
                f"{item['id']}: не заполнены build.{', build.'.join(missing)}"
            )

    for item in find(data["items"], "psu"):
        if not item.get("build"):
            raise ValueError(f"{item['id']}: отсутствует объект build")

    if os.path.exists("prices.json"):
        apply_prices(data)

    updated = data.get("updated")

    print("1) config-data.js")
    write_config_js(data)

    print("2) build.html")
    backup(FILES["build"])
    cpus, gpus, psus = gen_cpus(find(data["items"], "cpu")), \
                       gen_gpus(find(data["items"], "gpu")), \
                       gen_psus(find(data["items"], "psu"))
    for name, arr in (("CPUS", cpus), ("GPUS", gpus), ("PSUS", psus)):
        patch(FILES["build"], r"const %s=\[.*?\];" % name,
              "const %s=%s;" % (name, to_js(arr)), name)
    patch_build_fallback(FILES["build"], data)
    patch_date(FILES["build"], updated)

    print("3) catalog.html")
    backup(FILES["catalog"])
    patch_embedded(FILES["catalog"], data)
    patch_date(FILES["catalog"], updated)

    print("4) проверки")
    if not validate(data):
        print("СБОРКА ОСТАНОВЛЕНА: итоговая проверка не пройдена.")
        sys.exit(1)
    print("ГОТОВО: данные согласованы, конфликтов id нет.")


if __name__ == "__main__":
    main()
