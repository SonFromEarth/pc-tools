'use strict';

var CONFIG = {
  CPU_REF_W: 65,
  GPU_REF_W: 150,
  PSU_HEADROOM_W: 60,
  PSU_MULT: 1.3,
  RAM_MIN_GB: 16,
  BALANCE_GAP: 5
};

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function componentScore(loadWatts, refWatts) {
  var x = (loadWatts / refWatts) * 100;
  return clamp(50 + (x - 100) * 0.35, 0, 100);
}

function analyzeBuild(input) {
  var cfg = CONFIG;
  var cpuScore = componentScore(input.cpuTdp, cfg.CPU_REF_W);
  var gpuScore = componentScore(input.gpuTdp, cfg.GPU_REF_W);
  var gap = Math.abs(cpuScore - gpuScore);
  var bottleneck;

  if (gap < cfg.BALANCE_GAP) {
    bottleneck = 'balanced';
  } else if (cpuScore < gpuScore) {
    bottleneck = 'cpu';
  } else {
    bottleneck = 'gpu';
  }

  var psuNeedW = (input.cpuTdp + input.gpuTdp + cfg.PSU_HEADROOM_W) * cfg.PSU_MULT;
  var psuOk = input.psuW >= psuNeedW;
  var psuDeficitW = psuOk ? 0 : Math.round(psuNeedW - input.psuW);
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

  var sentences = [];

  if (bottleneck === 'cpu') {
    sentences.push(
      'В первую очередь меняйте процессор: ' + cpuScore.toFixed(0) +
        ' баллов против ' + gpuScore.toFixed(0) + ' у видеокарты — ' +
        'именно он сдерживает всю сборку.'
    );
  } else if (bottleneck === 'gpu') {
    if (input.gpuTdp === 0) {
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

(function () {
  var r = analyzeBuild({
    cpuTdp: 45, gpuTdp: 450, ramGb: 16, ramChannels: 2,
    ramSpeed: 3200, storageType: 'nvme', psuW: 750, refreshHz: 144
  });
  console.assert(r.bottleneck === 'cpu',
    'Тест 1 (слабый CPU + мощная GPU): ожидалось "cpu", получено "' + r.bottleneck + '"');
})();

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

(function () {
  var r = analyzeBuild({
    cpuTdp: 95, gpuTdp: 110, ramGb: 16, ramChannels: 2,
    ramSpeed: 3600, storageType: 'nvme', psuW: 550, refreshHz: 120
  });
  console.assert(r.bottleneck === 'gpu',
    'Тест 7 (разрыв баллов > 5 не должен маскироваться под "balanced"): получено "' + r.bottleneck + '"');
})();
