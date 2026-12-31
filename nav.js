/* Единая навигация сайта «ПК-Инструменты».
   Подключение: <script src="nav.js"></script> перед закрывающим </body>,
   на странице должен быть контейнер <div id="site-nav"></div> (может быть пустым).
   Новые категории добавляются в массив GROUPS, будущие — в SOON. */

(function () {
  'use strict';

  /* Защита от повторного запуска при случайном двойном подключении скрипта */
  if (window.__pcnNavLoaded) { return; }
  window.__pcnNavLoaded = true;

  /* Действующие разделы. Новая готовая категория добавляется сюда одной строкой. */
  var GROUPS = [
    { title: 'Компьютеры', items: [
      { name: 'Главная', href: 'index.html' },
      { name: 'Каталог', href: 'catalog.html' },
      { name: 'Конфигуратор', href: 'build.html' },
      { name: 'Сборки', href: 'builds.html' },
      { name: 'Калькулятор БП', href: 'calculator.html' },
      { name: 'Гайды', href: 'guides.html' },
      { name: 'Словарь', href: 'glossary.html' },
      { name: 'Чек-лист', href: 'checklist.html' },
      { name: 'FAQ', href: 'faq.html' }
    ]}
  ];

  /* Будущие категории: показываются некликабельными с пометкой «скоро».
     Когда раздел готов — перенести объект в GROUPS с полем href. */
  var SOON = [
    { name: 'Телевизоры' },
    { name: 'Смартфоны' },
    { name: 'Периферия' },
    { name: 'Технологии' },
    { name: 'Боты' }
  ];

  /* Все селекторы навешены на класс .pcn-root, чтобы не зависеть
     от id контейнера на странице и не конфликтовать со стилями страниц. */
  var css = [
    '.pcn-root{position:sticky;top:0;z-index:1000}',
    '.pcn-root .pcn-header{display:flex;align-items:center;gap:12px;height:52px;padding:0 14px;background:var(--panel,#161b26);border-bottom:1px solid var(--border,#2a3244);position:relative;z-index:1001}',
    '.pcn-root .pcn-burger{display:flex;flex-direction:column;justify-content:center;gap:4px;width:38px;height:38px;padding:0;border:none;background:transparent;cursor:pointer;border-radius:8px}',
    '.pcn-root .pcn-burger span{display:block;width:20px;height:2px;margin:0 auto;background:var(--text,#e8ecf3);border-radius:2px}',
    '.pcn-root .pcn-burger:hover{background:var(--panel2,#1d2433)}',
    '.pcn-root .pcn-brand{color:var(--text,#e8ecf3);font-weight:700;text-decoration:none;font-size:17px;white-space:nowrap}',
    '.pcn-root .pcn-topbtn{margin-left:auto;display:inline-block;padding:8px 16px;border:1px solid var(--border,#2a3244);border-radius:10px;color:var(--text,#e8ecf3);text-decoration:none;font-size:14px;white-space:nowrap}',
    '.pcn-root .pcn-topbtn:hover{border-color:var(--accent,#4a8dff);color:var(--accent,#4a8dff)}',
    '.pcn-root .pcn-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);opacity:0;visibility:hidden;transition:opacity .25s,visibility .25s;z-index:1100;touch-action:none}',
    '.pcn-root .pcn-panel{position:fixed;top:0;left:0;bottom:0;width:300px;max-width:86vw;background:var(--panel,#161b26);border-right:1px solid var(--border,#2a3244);transform:translateX(-102%);visibility:hidden;overscroll-behavior:contain;transition:transform .25s,visibility .25s;z-index:1200;overflow-y:auto;padding-bottom:24px}',
    '.pcn-root .pcn-panel-head{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px;background:var(--panel,#161b26);border-bottom:1px solid var(--border,#2a3244)}',
    '.pcn-root .pcn-panel-title{font-weight:600;font-size:15px;color:var(--text,#e8ecf3)}',
    '.pcn-root .pcn-close{width:32px;height:32px;flex:none;border:none;background:transparent;color:var(--text,#e8ecf3);font-size:20px;line-height:1;cursor:pointer;border-radius:8px}',
    '.pcn-root .pcn-close:hover{background:var(--panel2,#1d2433)}',
    '.pcn-root .pcn-group-title{padding:16px 18px 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#9aa4b5)}',
    '.pcn-root .pcn-item{display:block;padding:9px 18px;color:var(--text,#e8ecf3);text-decoration:none;font-size:15px}',
    '.pcn-root .pcn-item:hover{background:var(--panel2,#1d2433);color:var(--accent,#4a8dff)}',
    '.pcn-root .pcn-item.active{color:var(--accent,#4a8dff);font-weight:600}',
    '.pcn-root .pcn-soon{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 18px;color:var(--muted,#9aa4b5);font-size:15px;cursor:default}',
    '.pcn-root .pcn-soon em{font-style:normal;font-size:11px;border:1px solid var(--border,#2a3244);border-radius:8px;padding:2px 8px;white-space:nowrap}',
    '.pcn-root .pcn-hint{padding:16px 18px;color:var(--muted,#9aa4b5);font-size:12px;line-height:1.5}',
    'body.pcn-open{overflow:hidden}',
    'body.pcn-open .pcn-root .pcn-overlay{opacity:1;visibility:visible}',
    'body.pcn-open .pcn-root .pcn-panel{transform:none;visibility:visible}',
    '@media(max-width:600px){.pcn-root .pcn-panel{width:280px}}'
  ].join('\n');

  if (!document.getElementById('pcn-style')) {
    var styleEl = document.createElement('style');
    styleEl.id = 'pcn-style';
    styleEl.textContent = css;
    document.head.appendChild(styleEl);
  }

  /* Подсветка активной страницы: сравнение по полному пути, без запроса и хэша. */
  var path = location.pathname.split('?')[0].split('#')[0].replace(/\/+$/, '/index.html').toLowerCase();
  function isActiveHref(href) {
    if (!href) { return false; }
    var target = String(href).toLowerCase();
    return path === target || path === '/' + target || path.slice(-('/' + target).length) === '/' + target;
  }
  function itemHTML(it) {
    var active = isActiveHref(it.href);
    return '<a class="pcn-item' + (active ? ' active' : '') + '"'
      + (active ? ' aria-current="page"' : '')
      + ' href="' + it.href + '">' + it.name + '</a>';
  }

  var panel = '<div class="pcn-panel-head"><span class="pcn-panel-title">Разделы сайта</span>'
    + '<button type="button" class="pcn-close" aria-label="Закрыть меню">&times;</button></div>';
  GROUPS.forEach(function (g) {
    panel += '<div class="pcn-group-title">' + g.title + '</div>';
    g.items.forEach(function (it) { panel += itemHTML(it); });
  });
  panel += '<div class="pcn-group-title">Скоро на сайте</div>';
  SOON.forEach(function (it) {
    panel += '<span class="pcn-soon">' + it.name + '<em>скоро</em></span>';
  });
  panel += '<div class="pcn-hint">Каталог пополняется: новые разделы появятся здесь автоматически по мере готовности страниц.</div>';

  var header = '<button type="button" class="pcn-burger" aria-label="Открыть меню" aria-expanded="false" aria-controls="pcn-panel"><span></span><span></span><span></span></button>'
    + '<a class="pcn-brand" href="index.html">ПК-Инструменты</a>'
    + '<a class="pcn-topbtn" href="catalog.html">Каталог</a>';

  /* Контейнер: если #site-nav занят чужим содержимым — создаём свой блок рядом,
     чужое не трогаем. Пустой или отсутствующий — используем и наполняем. */
  var host = document.getElementById('site-nav');
  if (host && host.children.length > 0) {
    var wrap = document.createElement('div');
    host.parentNode.insertBefore(wrap, host.nextSibling);
    host = wrap;
  } else if (!host) {
    host = document.createElement('div');
    document.body.insertBefore(host, document.body.firstChild);
  }
  host.id = 'site-nav';
  host.classList.add('pcn-root');
  host.innerHTML = '<div class="pcn-header">' + header + '</div>'
    + '<div class="pcn-overlay" aria-hidden="true"></div>'
    + '<aside class="pcn-panel" id="pcn-panel" role="dialog" aria-label="Разделы сайта">' + panel + '</aside>';

  var burger = host.querySelector('.pcn-burger');
  var overlay = host.querySelector('.pcn-overlay');
  var panelEl = host.querySelector('.pcn-panel');
  var closeBtn = host.querySelector('.pcn-close');

  function openMenu() {
    document.body.classList.add('pcn-open');
    burger.setAttribute('aria-expanded', 'true');
    closeBtn.focus();
  }
  function closeMenu() {
    if (!document.body.classList.contains('pcn-open')) { return; }
    document.body.classList.remove('pcn-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.focus();
  }

  burger.addEventListener('click', openMenu);
  overlay.addEventListener('click', closeMenu);
  closeBtn.addEventListener('click', closeMenu);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeMenu(); }
  });

  /* Клик по пункту меню закрывает панель перед переходом. */
  panelEl.addEventListener('click', function (e) {
    if (e.target.closest('.pcn-item')) { closeMenu(); }
  });
})();
