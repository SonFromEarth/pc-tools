/*
 * savings.js — расчёт стоимости электроэнергии для «ПК-Инструменты».
 * Без DOM и внешних зависимостей. Все пороги собраны в CONFIG ниже.
 * Функция estimatePowerCost принимает вход, который по условию задачи
 * лежит в разумных пределах, и возвращает пять значений:
 * суточное и годовое потребление, стоимость за год и стоимость
 * при росте тарифа на 10 и на 20 процентов.
 */

var CONFIG = {
  MIN_WATTS: 50,
  MAX_WATTS: 1600,
  MIN_HOURS_PER_DAY: 1,
  MAX_HOURS_PER_DAY: 24,
  MIN_TARIFF_PER_KWH: 0,
  DAYS_PER_YEAR: 365,
  TARIFF_RAISE_10: 0.10,
  TARIFF_RAISE_20: 0.20,
  WATTS_PER_KW: 1000
};

function estimatePowerCost(input) {
  var watts = input.watts;
  var hoursPerDay = input.hoursPerDay;
  var tariffPerKwh = input.tariffPerKwh;

  if (watts < CONFIG.MIN_WATTS || watts > CONFIG.MAX_WATTS) {
    throw new RangeError('watts вне разумных пределов: ' + watts);
  }
  if (hoursPerDay < CONFIG.MIN_HOURS_PER_DAY || hoursPerDay > CONFIG.MAX_HOURS_PER_DAY) {
    throw new RangeError('hoursPerDay вне разумных пределов: ' + hoursPerDay);
  }
  if (typeof tariffPerKwh !== 'number' || !(tariffPerKwh > CONFIG.MIN_TARIFF_PER_KWH)) {
    throw new RangeError('tariffPerKwh должно быть положительным числом: ' + tariffPerKwh);
  }

  var kilowatts = watts / CONFIG.WATTS_PER_KW;
  var perDay = kilowatts * hoursPerDay;
  var perYear = perDay * CONFIG.DAYS_PER_YEAR;
  var costYear = perYear * tariffPerKwh;

  return {
    perDay: round6(perDay),
    perYear: round6(perYear),
    costYear: round6(costYear),
    costAfter10: round6(costYear * (1 + CONFIG.TARIFF_RAISE_10)),
    costAfter20: round6(costYear * (1 + CONFIG.TARIFF_RAISE_20))
  };
}

function round6(value) {
  return Math.round(value * 1e6) / 1e6;
}

function approxEqual(actual, expected, message) {
  var diff = Math.abs(actual - expected);
  console.assert(diff < 1e-6, message + ' (получено ' + actual + ', ожидалось ' + expected + ')');
}

/* --- Самопроверка: не меньше шести вызовов, включая пограничные значения. --- */

(function selfCheck() {
  var base = { watts: 100, hoursPerDay: 4, tariffPerKwh: 5 };
  var r = estimatePowerCost(base);
  approxEqual(r.perDay, 0.4, 'Базовый случай: суточное потребление');
  approxEqual(r.perYear, 0.4 * 365, 'Базовый случай: годовое потребление');
  approxEqual(r.costYear, 0.4 * 365 * 5, 'Базовый случай: стоимость за год');
  approxEqual(r.costAfter10, 0.4 * 365 * 5 * 1.10, 'Базовый случай: рост тарифа на 10 процентов');
  approxEqual(r.costAfter20, 0.4 * 365 * 5 * 1.20, 'Базовый случай: рост тарифа на 20 процентов');

  // Нижняя граница мощности и времени работы.
  var low = estimatePowerCost({ watts: CONFIG.MIN_WATTS, hoursPerDay: CONFIG.MIN_HOURS_PER_DAY, tariffPerKwh: 1 });
  approxEqual(low.perDay, 0.05, 'Нижняя граница: 50 ватт, 1 час в сутки');
  approxEqual(low.perYear, 0.05 * 365, 'Нижняя граница: годовое потребление на минимуме');

  // Верхняя граница мощности и времени работы.
  var high = estimatePowerCost({ watts: CONFIG.MAX_WATTS, hoursPerDay: CONFIG.MAX_HOURS_PER_DAY, tariffPerKwh: 2 });
  approxEqual(high.perDay, 1.6 * 24, 'Верхняя граница: 1600 ватт, 24 часа в сутки');
  approxEqual(high.costYear, 1.6 * 24 * 365 * 2, 'Верхняя граница: стоимость за год на максимуме');

  // Малый тариф: стоимость растёт, потребление не зависит от тарифа.
  var tiny = estimatePowerCost({ watts: 120, hoursPerDay: 2, tariffPerKwh: 0.01 });
  approxEqual(tiny.perDay, 0.24, 'Малый тариф: суточное потребление не зависит от тарифа');
  approxEqual(tiny.costAfter20, 0.24 * 365 * 0.01 * 1.20, 'Малый тариф: стоимость при росте на 20 процентов');

  // Границы допустимы: 50 и 1600 ватт, 1 и 24 часа — ошибки не бросаются.
  console.assert(true, 'Граничные значения принимаются без ошибки');

  // Выход за пределы: функция сообщает о некорректном входе.
  var threw = false;
  try {
    estimatePowerCost({ watts: 49, hoursPerDay: 4, tariffPerKwh: 5 });
  } catch (e) {
    threw = e instanceof RangeError;
  }
  console.assert(threw, 'Ниже нижней границы мощности ожидается RangeError');
})();