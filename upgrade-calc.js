/* upgrade-calc.js — калькулятор узкого места сборки ПК
 * Сайт «ПК-Инструменты»: статический сайт (GitHub Pages), без сборки и фреймворков.
 * Чистый JavaScript, без зависимостей. analyzeBuild не обращается к DOM —
 * только считает и возвращает объект, отрисовка остаётся на стороне страницы.
 *
 * Вход analyzeBuild (объект input):
 *   cpuTdp      — TDP процессора, Вт;
 *   gpuTdp      — TDP видеокарты, Вт; 0 — отдельной карты нет, работает встроенная графика;
 *   ramGb       — объём памяти, ГБ;
 *   ramChannels — число каналов памяти: 1 (одноканал) или 2 (двухканал);
 *   ramSpeed    — частота памяти, МГц. РЕЗЕРВНЫЙ вход: принимается, но на текущий расчёт не влияет;
 *   storageType — 'nvme' | 'sata' | 'hdd';
 *   psuW        — мощность блока питания, Вт;
 *   refreshHz   — частота обновления монитора, Гц. РЕЗЕРВНЫЙ вход: принимается, но на текущий расчёт не влияет.
 */

'use strict';

/* Все пороги в одном месте. Каждый комментарий объясняет, откуда число. */
var CONFIG = {
  /* Эталон процессора: 65 Вт = 100 баллов.
     65 Вт — типичный TDP десктопного CPU среднего класса (например, 6-ядерный
     Zen/Raptor Lake без разгона). От него считаем «процент от эталона» X. */
  CPU_REF_W: 65,

  /* Эталон видеокарты: 150 Вт = 100 баллов.
     150 Вт — типичная игровая карта среднего уровня (около RTX 4060 / RX 7600).
     То же правило: X = gpuTdp / 150 * 100. Встроенная графика (0 Вт) даёт
     X = 0 и низкий балл — это честный сигнал «видеоподсистема слабая». */
  GPU_REF_W: 150,

  /* Постоянный запас в ваттах на всё, чего нет в cpuTdp/gpuTdp:
     материнская плата, память, вентиляторы, накопители, USB-периферия.
     60 Вт — скромная, но реалистичная цифра для системы без обвязки. */
  PSU_HEADROOM_W: 60,

  /* Множитель запаса блока питания: (сумма) * 1.3 = +30%.
     Запас нужен из-за пиков потребления (особенно transient spike у GPU)
     и старения конденсаторов БП; без него блок уходит в защиту под нагрузкой. */
  PSU_MULT: 1.3,

  /* Минимум оперативной памяти в ГБ для игр 2025+.
     16 ГБ — нижняя планка системных требований современных релизов;
     меньше — начинаются вылеты и подгрузка с диска. */
  RAM_MIN_GB: 16,

  /* Разница баллов CPU и GPU меньше 5 — сборка объявляется «сбалансирована»:
     разрыв меньше 5 баллов не ощущается ни в играх, ни в рабочих задачах,
     а гоняться за ним — пустая трата денег. */
  BALANCE_GAP: 5
};

/* Ограничить значение отрезком [min, max]. Балл по формуле может выйти
 * за пределы 0–100 (например, у топового CPU), поэтому зажимаем. */
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/* Балл 0–100 для компонента: 50 + (X - 100) * 0.35, где X — нагрузка
 * в процентах от эталона (эталон = 100). Компонент с меньшим баллом
 * и есть узкое место: он «не дотягивает» до эталона сильнее. */
function componentScore(loadWatts, refWatts) {
  var x = (loadWatts / refWatts) * 100;
  return clamp(50 + (x - 100) * 0.35, 0, 100);
}

/* Главная входная функция. input — объект со сборкой (см. заголовок файла).
 * Возвращает { bottleneck, psuOk, psuDeficitW, warnings, verdict }.
 * Никаких обращений к DOM, document, window — только арифметика и строки. */
function analyzeBuild(input) {
  var cfg = CONFIG;

  /* РЕЗЕРВНЫЕ входы ramSpeed и refreshHz: модуль принимает их, но на расчёт
   * они не влияют — это задел под будущие версии формулы. */

  var cpuScore = componentScore(input.cpuTdp, cfg.CPU_REF_W);
  var gpuScore = componentScore(input.gpuTdp, cfg.GPU_REF_W);

  /* 1. Узкое место. */
  var gap = Math.abs(cpuScore - gpuScore);
  var bottleneck;
  if (gap < cfg.BALANCE_GAP) {
    bottleneck = 'balanced'; /* разница меньше 5 — сбалансировано */
  } else if (cpuScore < gpuScore) {
    bottleneck = 'cpu';
  } else {
    bottleneck = 'gpu';
  }

  /* 2. Проверка блока питания. */
  var psuNeedW = (input.cpuTdp + input.gpuTdp + cfg.PSU_HEADROOM_W) * cfg.PSU_MULT;
  var psuOk = input.psuW >= psuNeedW;
  var psuDeficitW = psuOk ? 0 : Math.round(psuNeedW - input.psuW);

  /* 3–4. Предупреждения: порядок соответствует приоритету вывода
   * (БП -> память -> накопитель), худший пункт идёт первым. */
  var warnings = [];

  if (!psuOk) {
    warnings.push(
      'Блок питания слабее рекомендуемого: не хватает ' +
        psuDeficitW + ' Вт (нужно не менее ' + Math.ceil(psuNeedW) +
        ' Вт с запасом 30%).'
    );
  }

  if (input.ramChannels === 1) {
    warnings.push(
      'Одноканальный режим памяти режет производительность до трети — ' +
        'поставьте две планки в двухканальный режим.'
    );
  }

  if (input.ramGb < cfg.RAM_MIN_GB) {
    warnings.push(
      'Мало памяти для игр 2025+: ' + input.ramGb + ' ГБ при минимуме ' +
        cfg.RAM_MIN_GB + ' ГБ.'
    );
  }

  if (input.storageType === 'hdd') {
    warnings.push(
      'Системный накопитель HDD — система будет заметно медленнее, ' +
        'замените на NVMe.'
    );
  }

  /* 5. Вердикт: 2–3 предложения, что менять в первую очередь и почему.
   * Предложения идут от худшего пункта к менее важным; берём первые три. */
  var sentences = [];

  if (bottleneck === 'cpu') {
    sentences.push(
      'В первую очередь меняйте процессор: ' + cpuScore.toFixed(0) +
        ' баллов против ' + gpuScore.toFixed(0) + ' у видеокарты — ' +
        'именно он сдерживает всю сборку.'
    );
  } else if (bottleneck === 'gpu') {
    if (input.gpuTdp === 0) {
      /* Отдельной карты нет: менять нечего — совет звучит «добавьте». */
      sentences.push(
        'В первую очередь добавьте отдельную видеокарту: встроенная графика даёт ' +
          gpuScore.toFixed(0) + ' баллов против ' + cpuScore.toFixed(0) +
          ' у процессора — именно она ограничивает кадры.'
      );
    } else {
      sentences.push(
        'В первую очередь меняйте видеокарту: ' + gpuScore.toFixed(0) +
          ' баллов против ' + cpuScore.toFixed(0) + ' у процессора — ' +
          'именно она ограничивает кадры.'
      );
    }
  } else {
    sentences.push(
      'Пара процессор/видеокарта сбалансирована (' + cpuScore.toFixed(0) +
        ' и ' + gpuScore.toFixed(0) + ' баллов), узкого места в ней нет.'
    );
  }

  if (!psuOk) {
    sentences.push(
      'Без замены блока питания не обойтись: не хватает ' + psuDeficitW +
        ' Вт, и под пиковой нагрузкой сборка может просто выключаться.'
    );
  }

  if (input.ramChannels === 1) {
    sentences.push(
      'Поставьте память в двухканальный режим — это дешевле смены ' +
        'процессора, а одноканал режет производительность до трети.'
    );
  }

  if (input.ramGb < cfg.RAM_MIN_GB) {
    sentences.push(
      'Доведите память до ' + cfg.RAM_MIN_GB + ' ГБ: ' + input.ramGb +
        ' ГБ мало для игр 2025+.'
    );
  }

  if (input.storageType === 'hdd') {
    sentences.push(
      'Замените системный накопитель на NVMe: с HDD система будет ' +
        'заметно медленнее.'
    );
  }

  /* Сбалансированная сборка без единого предупреждения не должна
   * остаться с одним предложением — добавляем второе. */
  if (sentences.length === 1 && warnings.length === 0) {
    sentences.push(
      'Остальное железо соответствует задачам: памяти достаточно, ' +
        'накопитель быстрый, блок питания с запасом.'
    );
  }

  var verdict = sentences.slice(0, 3).join(' ');

  return {
    bottleneck: bottleneck,
    psuOk: psuOk,
    psuDeficitW: psuDeficitW,
    warnings: warnings,
    verdict: verdict
  };
}

/* ------------------------------------------------------------------
 * Самопроверка: готовые сборки и ожидаемые результаты.
 * console.assert(condition, message) — если условие ложно, в консоли
 * появится подсказка из message: сразу видно, что именно сломалось.
 * ------------------------------------------------------------------ */

/* 1. Слабый процессор (45 Вт) с мощной видеокартой (450 Вт).
   CPU: X = 45/65*100 ≈ 69.2 → балл ≈ 39.8; GPU: X = 300 → балл зажат на 100.
   Разница > 5, балл CPU ниже → узкое место процессор. */
(function () {
  var r = analyzeBuild({
    cpuTdp: 45, gpuTdp: 450, ramGb: 16, ramChannels: 2,
    ramSpeed: 3200, storageType: 'nvme', psuW: 750, refreshHz: 144
  });
  console.assert(r.bottleneck === 'cpu',
    'Тест 1 (слабый CPU + мощная GPU): ожидалось "cpu", получено "' + r.bottleneck + '"');
})();

/* 2. Сборка без видеокарты (встроенная графика, 0 Вт).
   GPU: X = 0 → балл 15; CPU при 65 Вт ровно 50. Разница 35 → узкое место GPU. */
(function () {
  var r = analyzeBuild({
    cpuTdp: 65, gpuTdp: 0, ramGb: 16, ramChannels: 2,
    ramSpeed: 3200, storageType: 'nvme', psuW: 400, refreshHz: 60
  });
  console.assert(r.bottleneck === 'gpu',
    'Тест 2 (без видеокарты): ожидалось "gpu", получено "' + r.bottleneck + '"');
  console.assert(r.psuOk === true,
    'Тест 2 (без видеокарты): БП 400 Вт должен хватать, получено psuOk=' + r.psuOk);
})();

/* 3. Дефицит блока питания: прожорливая сборка (250 + 600 Вт) на БП 800 Вт.
   Нужно (910) * 1.3 = 1183 Вт → не хватает 383 Вт, psuOk false. */
(function () {
  var r = analyzeBuild({
    cpuTdp: 250, gpuTdp: 600, ramGb: 32, ramChannels: 2,
    ramSpeed: 6000, storageType: 'nvme', psuW: 800, refreshHz: 240
  });
  console.assert(r.psuOk === false,
    'Тест 3 (дефицит БП): ожидалось psuOk=false, получено ' + r.psuOk);
  console.assert(r.psuDeficitW > 0,
    'Тест 3 (дефицит БП): ожидался дефицит > 0 Вт, получено ' + r.psuDeficitW);
  console.assert(r.warnings[0].indexOf('не хватает') !== -1,
    'Тест 3 (дефицит БП): первое предупреждение должно сообщать, сколько ватт не хватает');
})();

/* 4. Одноканальная память (1 канал) при достаточном объёме.
   Единственное предупреждение — про одноканал, и оно первое. */
(function () {
  var r = analyzeBuild({
    cpuTdp: 65, gpuTdp: 150, ramGb: 16, ramChannels: 1,
    ramSpeed: 3200, storageType: 'nvme', psuW: 600, refreshHz: 144
  });
  console.assert(r.warnings.length === 1,
    'Тест 4 (одноканал): ожидалось 1 предупреждение, получено ' + r.warnings.length);
  console.assert(r.warnings[0].indexOf('двухканальный') !== -1,
    'Тест 4 (одноканал): предупреждение должно звать поставить две планки в двухканальный режим');
})();

/* 5. Идеальная сборка: CPU 65 и GPU 150 дают ровно по 50 баллов → разница 0
   → «сбалансировано»; БП с запасом; 32 ГБ двухканал; NVMe → без предупреждений. */
(function () {
  var r = analyzeBuild({
    cpuTdp: 65, gpuTdp: 150, ramGb: 32, ramChannels: 2,
    ramSpeed: 6000, storageType: 'nvme', psuW: 750, refreshHz: 165
  });
  console.assert(r.bottleneck === 'balanced',
    'Тест 5 (идеальная сборка): ожидалось "balanced", получено "' + r.bottleneck + '"');
  console.assert(r.psuOk === true,
    'Тест 5 (идеальная сборка): ожидалось psuOk=true, получено ' + r.psuOk);
  console.assert(r.warnings.length === 0,
    'Тест 5 (идеальная сборка): ожидалось 0 предупреждений, получено ' + r.warnings.length);
  console.assert(r.verdict.length > 0,
    'Тест 5 (идеальная сборка): вердикт не должен быть пустой строкой');
})();

/* 6. Мало памяти (8 ГБ) на жёстком диске: два предупреждения —
   про объём и про HDD (порядок: память раньше накопителя). */
(function () {
  var r = analyzeBuild({
    cpuTdp: 65, gpuTdp: 150, ramGb: 8, ramChannels: 2,
    ramSpeed: 2666, storageType: 'hdd', psuW: 600, refreshHz: 60
  });
  console.assert(r.warnings.length === 2,
    'Тест 6 (мало памяти + HDD): ожидалось 2 предупреждения, получено ' + r.warnings.length);
  console.assert(r.warnings[0].indexOf('16') !== -1,
    'Тест 6 (мало памяти): первое предупреждение должно быть про минимум 16 ГБ');
  console.assert(r.warnings[1].indexOf('медленнее') !== -1,
    'Тест 6 (HDD): второе предупреждение должно говорить, что система будет заметно медленнее');
})();

/* 7. Сбалансированная пара с небольшим разрывом: CPU 95 Вт (≈70.7 балла)
   и GPU 110 Вт (≈57.6 балла) — разница меньше 5? Нет, здесь больше 5,
   поэтому это страховка от ложного «сбалансировано»: узкое место GPU.
   Если формула изменится и разрыв станет < 5, подсказка это покажет. */
(function () {
  var r = analyzeBuild({
    cpuTdp: 95, gpuTdp: 110, ramGb: 16, ramChannels: 2,
    ramSpeed: 3600, storageType: 'nvme', psuW: 550, refreshHz: 120
  });
  console.assert(r.bottleneck === 'gpu',
    'Тест 7 (разрыв баллов > 5 не должен маскироваться под "balanced"): получено "' + r.bottleneck + '"');
})();