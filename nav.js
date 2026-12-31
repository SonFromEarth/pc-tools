/* ============================================================
   ПК-Инструменты — единая навигация для всех страниц
   Файл: nav.js
   Что делает:
   1) рисует тёмную шапку с логотипом, кнопкой «Каталог»,
      бургером (выезжающее меню) и переключателем темы;
   2) подсвечивает текущий раздел в меню;
   3) запоминает выбор темы (светлая/тёмная) в localStorage под
      ключом "pci-theme" и красит атрибут data-theme на <html> —
      тот же механизм страниц, что в layout.js, с защитой от
      ошибок, если браузер блокирует хранилище.
   Подключение: <script src="nav.js"></script> перед </body>.
   Скрипт самодостаточный: стили вшиты внутрь, ничего
   дополнительно подключать не нужно.
   ============================================================ */

(function () {
  'use strict';

  /* Защита от двойного запуска (если скрипт подключён дважды) */
  if (window.__PC_TOOLS_NAV__) return;
  window.__PC_TOOLS_NAV__ = true;

  /* ---------- Список разделов ---------- */
  var LINKS = [
    { href: 'index.html',                    title: 'Главная' },
    { href: 'catalog.html',                  title: 'Каталог' },
    { href: 'build.html',                    title: 'Конфигуратор' },
    { href: 'calculator.html',               title: 'Калькулятор БП' },
    { href: 'builds.html',                   title: 'Сборки' },
    { href: 'guides.html',                   title: 'Гайды' },
    { href: 'checklist.html',                title: 'Чек-лист' },
    { href: 'glossary.html',                 title: 'Словарь' },
    { href: 'faq.html',                      title: 'FAQ' },
    { href: 'compare.html',                  title: 'Сравнение' },
    { href: 'search.html',                   title: 'Поиск' },
    { href: 'tv-smartphones.html',           title: 'ТВ и смартфоны' }
  ];

  /* ---------- Безопасные помощники ---------- */
  function safeStore(key, value) {
    try {
      if (value === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, value);
    } catch (e) { /* приватный режим — просто игнорируем */ }
    return null;
  }

  /* ---------- Стили (вшиты, чтобы меню не было «голым») ---------- */
  var CSS = [
    '.pcnav-header{position:fixed;top:0;left:0;right:0;z-index:9990;',
    'height:56px;display:flex;align-items:center;gap:12px;padding:0 16px;',
    'background:#16181d;color:#e8eaed;box-shadow:0 2px 8px rgba(0,0,0,.4);',
    'box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;}',
    '.pcnav-header a{color:inherit;text-decoration:none;}',
    '.pcnav-burger{display:inline-flex;flex-direction:column;justify-content:center;',
    'gap:5px;width:40px;height:40px;padding:8px;border:0;border-radius:8px;',
    'background:transparent;cursor:pointer;box-sizing:border-box;flex:0 0 auto;}',
    '.pcnav-burger span{display:block;height:2px;width:100%;background:#e8eaed;border-radius:2px;}',
    '.pcnav-burger:hover{background:#262a33;}',
    '.pcnav-logo{font-weight:700;font-size:17px;letter-spacing:.3px;white-space:nowrap;}',
    '.pcnav-logo .pcnav-logo-acc{color:#4da3ff;}',
    '.pcnav-catalog{margin-left:auto;display:inline-block;padding:8px 14px;border-radius:8px;',
    'background:#2f6fed;color:#fff;font-size:14px;font-weight:600;white-space:nowrap;}',
    '.pcnav-catalog:hover{background:#3b7bff;}',
    '.pcnav-theme{display:inline-flex;align-items:center;justify-content:center;width:40px;',
    'height:40px;border:0;border-radius:8px;background:transparent;cursor:pointer;',
    'font-size:18px;line-height:1;flex:0 0 auto;color:#e8eaed;}',
    '.pcnav-theme:hover{background:#262a33;}',
    /* шторка меню */
    '.pcnav-drawer{position:fixed;top:0;left:0;bottom:0;z-index:9989;width:260px;',
    'max-width:82vw;box-sizing:border-box;padding:72px 12px 24px;overflow-y:auto;',
    'background:#1b1e25;color:#e8eaed;transform:translateX(-102%);visibility:hidden;',
    'transition:transform .22s ease, visibility .22s;box-shadow:4px 0 18px rgba(0,0,0,.45);}',
    '.pcnav-drawer.pcnav-open{transform:translateX(0);visibility:visible;}',
    '.pcnav-drawer ul{list-style:none;margin:0;padding:0;}',
    '.pcnav-drawer a{display:block;padding:11px 14px;margin:2px 0;border-radius:8px;',
    'color:#c9cdd6;text-decoration:none;font-size:15px;}',
    '.pcnav-drawer a:hover{background:#262a33;color:#fff;}',
    '.pcnav-drawer a.pcnav-active{background:#2f6fed;color:#fff;font-weight:600;}',
    '.pcnav-overlay{position:fixed;inset:0;z-index:9988;background:rgba(0,0,0,.45);',
    'opacity:0;pointer-events:none;transition:opacity .2s ease;}',
    '.pcnav-overlay.pcnav-open{opacity:1;pointer-events:auto;}',
    /* светлая тема шапки и меню */
    'html[data-theme="light"] .pcnav-header{background:#f2f3f5;color:#1d2026;box-shadow:0 2px 8px rgba(0,0,0,.15);}',
    'html[data-theme="light"] .pcnav-burger span{background:#1d2026;}',
    'html[data-theme="light"] .pcnav-theme{color:#1d2026;}',
    'html[data-theme="light"] .pcnav-burger:hover,html[data-theme="light"] .pcnav-theme:hover{background:#e2e4e9;}',
    'html[data-theme="light"] .pcnav-drawer{background:#fafbfc;color:#1d2026;}',
    'html[data-theme="light"] .pcnav-drawer a{color:#3d4450;}',
    'html[data-theme="light"] .pcnav-drawer a:hover{background:#eceef2;color:#111;}',
    'html[data-theme="light"] .pcnav-drawer a.pcnav-active{background:#2f6fed;color:#fff;}'
  ].join('');

  var styleEl = document.createElement('style');
  styleEl.id = 'pcnav-style';
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  /* ---------- Тема ---------- */
  function setThemeButton(light) {
    var btn = document.getElementById('pcnav-theme-btn');
    if (!btn) return;
    btn.textContent = light ? '\u263C' : '\u263E';
    btn.title = light ? 'Тёмная тема' : 'Светлая тема';
    btn.setAttribute('aria-label', btn.title);
  }

  function applyTheme(light) {
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    safeStore('pci-theme', light ? 'light' : 'dark');
    setThemeButton(light);
  }

  /* При старте: если на <html> уже стоит data-theme (например, его раньше
     поставил layout.js) — берём это значение и ничего не перезаписываем;
     иначе читаем сохранённый выбор из ключа "pci-theme". */
  var startLight = false;
  if (document.documentElement.hasAttribute('data-theme')) {
    startLight = document.documentElement.getAttribute('data-theme') === 'light';
  } else {
    var saved = safeStore('pci-theme');
    if (saved === 'light') {
      startLight = true;
      applyTheme(true);
    }
  }

  /* ---------- Разметка ---------- */
  var header = document.createElement('header');
  header.className = 'pcnav-header';

  var burger = document.createElement('button');
  burger.className = 'pcnav-burger';
  burger.id = 'pcnav-burger';
  burger.setAttribute('aria-label', 'Открыть меню');
  burger.setAttribute('aria-expanded', 'false');
  burger.innerHTML = '<span></span><span></span><span></span>';

  var logo = document.createElement('a');
  logo.className = 'pcnav-logo';
  logo.href = 'index.html';
  logo.innerHTML = 'ПК-<span class="pcnav-logo-acc">Инструменты</span>';

  var themeBtn = document.createElement('button');
  themeBtn.className = 'pcnav-theme';
  themeBtn.id = 'pcnav-theme-btn';
  themeBtn.addEventListener('click', function () {
    applyTheme(document.documentElement.getAttribute('data-theme') !== 'light');
  });
  setThemeButton(startLight);

  var catalogLink = document.createElement('a');
  catalogLink.className = 'pcnav-catalog';
  catalogLink.href = 'catalog.html';
  catalogLink.textContent = 'Каталог';

  header.appendChild(burger);
  header.appendChild(logo);
  header.appendChild(catalogLink);
  header.appendChild(themeBtn);

  /* ---------- Шторка с пунктами ---------- */
  var drawer = document.createElement('nav');
  drawer.className = 'pcnav-drawer';
  drawer.id = 'pcnav-drawer';
  drawer.setAttribute('aria-label', 'Основное меню сайта');

  var ul = document.createElement('ul');
  var path = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  LINKS.forEach(function (l) {
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.href = l.href;
    a.textContent = l.title;
    if (path === l.href.toLowerCase()) a.className = 'pcnav-active';
    li.appendChild(a);
    ul.appendChild(li);
  });
  drawer.appendChild(ul);

  var overlay = document.createElement('div');
  overlay.className = 'pcnav-overlay';
  overlay.id = 'pcnav-overlay';

  function closeDrawer() {
    drawer.classList.remove('pcnav-open');
    overlay.classList.remove('pcnav-open');
    burger.setAttribute('aria-expanded', 'false');
  }

  burger.addEventListener('click', function () {
    var open = !drawer.classList.contains('pcnav-open');
    drawer.classList.toggle('pcnav-open', open);
    overlay.classList.toggle('pcnav-open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  overlay.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeDrawer();
  });

  /* ---------- Вставка ---------- */
  document.body.insertBefore(overlay, document.body.firstChild);
  document.body.insertBefore(drawer, document.body.firstChild);
  document.body.insertBefore(header, document.body.firstChild);

  /* Отодвигаем содержимое страницы вниз, чтобы шапка не накрывала контент */
  document.body.style.paddingTop = '56px';
  document.body.style.boxSizing = 'border-box';
})();
