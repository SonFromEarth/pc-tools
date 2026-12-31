// utils.js — служебные функции сайта «ПК-Инструменты»
// Без зависимостей, без обращения к DOM. Только чистые функции.

/**
 * Число → строка с разделением тысяч пробелом и знаком рубля.
 * 22990 → «22 990 ₽». Работает с нулём и отрицательными числами.
 */
function fmtRub(n) {
  // Знак обрабатываем отдельно, чтобы пробелы-разделители остались
  // только у цифр: «-12 345 ₽», а не «- 12 345 ₽».
  var neg = n < 0 ? "-" : "";
  var rest = Math.abs(Math.trunc(n));
  var digits = rest.toString();
  var out = "";
  // Идём с конца: каждые 3 цифры вставляем пробел.
  for (var i = digits.length - 1, cnt = 0; i >= 0; i--, cnt++) {
    if (cnt > 0 && cnt % 3 === 0) out = " " + out;
    out = digits.charAt(i) + out;
  }
  if (out === "") out = "0"; // случай n = 0
  return neg + out + " ₽";
}

/**
 * Выбор формы слова по числу:
 * plural(1, «товар», «товара», «товаров») → «товар»,
 * plural(2, ...) → «товара», plural(5, ...) → «товаров».
 * Числа 11–14 (и 111–114 и т.п.) всегда дают форму many.
 */
function plural(n, one, few, many) {
  var m = Math.abs(n) % 100; // последние две цифры: 11–14 ловим здесь
  var d = m % 10;            // последняя цифра для остальных случаев
  if (m >= 11 && m <= 14) return many;
  if (d === 1) return one;
  if (d >= 2 && d <= 4) return few;
  return many; // 0, 5–9, 0 после десятка
}

/**
 * Ограничение числа диапазоном: меньше min → min, больше max → max.
 */
function clamp(n, min, max) {
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

// ---------------------------------------------------------------------------
// Самопроверка: готовые числа, включая пограничные.
// Третий аргумент console.assert — подсказка, что именно проверяется.
// ---------------------------------------------------------------------------
if (typeof console !== "undefined") {
  // fmtRub
  console.assert(fmtRub(22990) === "22 990 ₽", "fmtRub: обычное число с тысячами");
  console.assert(fmtRub(0) === "0 ₽", "fmtRub: ноль не даёт пустую строку");
  console.assert(fmtRub(-500) === "-500 ₽", "fmtRub: отрицательное без тысяч");
  console.assert(fmtRub(-12345) === "-12 345 ₽", "fmtRub: отрицательное с тысячами, знак у цифр");
  console.assert(fmtRub(100) === "100 ₽", "fmtRub: 100 — меньше тысячи, без пробела");
  console.assert(fmtRub(111) === "111 ₽", "fmtRub: 111 — трёхзначное, без пробела");
  console.assert(fmtRub(1000) === "1 000 ₽", "fmtRub: ровно тысяча — один пробел");
  console.assert(fmtRub(1000000) === "1 000 000 ₽", "fmtRub: миллион — два пробела");
  console.assert(fmtRub(21) === "21 ₽", "fmtRub: 21 — двузначное без пробела");

  // plural
  console.assert(plural(1, "товар", "товара", "товаров") === "товар", "plural: 1 → one");
  console.assert(plural(2, "товар", "товара", "товаров") === "товара", "plural: 2 → few");
  console.assert(plural(5, "товар", "товара", "товаров") === "товаров", "plural: 5 → many");
  console.assert(plural(11, "товар", "товара", "товаров") === "товаров", "plural: 11 попадает в 11–14 → many");
  console.assert(plural(12, "товар", "товара", "товаров") === "товаров", "plural: 12 → many (исключение 11–14)");
  console.assert(plural(13, "товар", "товара", "товаров") === "товаров", "plural: 13 → many");
  console.assert(plural(14, "товар", "товара", "товаров") === "товаров", "plural: 14 → many");
  console.assert(plural(21, "товар", "товара", "товаров") === "товар", "plural: 21 → one (последняя цифра 1, не 11)");
  console.assert(plural(100, "товар", "товара", "товаров") === "товаров", "plural: 100 → many (последняя цифра 0)");
  console.assert(plural(111, "товар", "товара", "товаров") === "товаров", "plural: 111 → many (11–14 по последним двум цифрам)");
  console.assert(plural(0, "товар", "товара", "товаров") === "товаров", "plural: 0 → many («0 товаров»)");
  console.assert(plural(-3, "товар", "товара", "товаров") === "товара", "plural: отрицательное берётся по модулю → few");

  // clamp
  console.assert(clamp(5, 0, 10) === 5, "clamp: число внутри диапазона не меняется");
  console.assert(clamp(-1, 0, 10) === 0, "clamp: ниже минимума → минимум (граничный 0)");
  console.assert(clamp(15, 0, 10) === 10, "clamp: выше максимума → максимум");
  console.assert(clamp(0, 0, 100) === 0, "clamp: ровно нижняя граница");
  console.assert(clamp(100, 0, 100) === 100, "clamp: ровно верхняя граница");
  console.assert(clamp(11, 0, 14) === 11, "clamp: 11 внутри диапазона 0–14 не меняется");
}