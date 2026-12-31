/* =========================================================
   Единая навигация сайта «ПК-Инструменты» (и будущих разделов).
   Как подключить на странице:
   1) в начале <body> вместо старой шапки:  <div id="site-nav"></div>
   2) перед </body>:                        <script src="nav.js"></script>
   Новые категории добавляются в массивы ниже — страницы трогать не нужно.
   ========================================================= */
(function () {
  /* Разделы, которые уже есть на сайте */
  var GROUPS = [
    {
      title: 'Компьютеры',
      items: [
        { name: 'Главная',        href: 'index.html' },
        { name: 'Каталог',        href: 'catalog.html' },
        { name: 'Конфигуратор',   href: 'build.html' },
        { name: 'Сборки',         href: 'builds.html' },
        { name: 'Калькулятор БП', href: 'calculator.html' },
        { name: 'Гайды',          href: 'guides.html' },
        { name: 'Словарь',        href: 'glossary.html' },
        { name: 'Чек-лист',       href: 'checklist.html' },
        { name: 'FAQ',            href: 'faq.html' }
      ]
    }
  ];

  /* Будущие разделы — переходов нет, пока не появятся страницы.
     Когда раздел готов: перенести его из SOON в GROUPS и добавить href. */
  var SOON = [
    { name: 'Телевизоры' },
    { name: 'Смартфоны' },
    { name: 'Периферия' },
    { name: 'Технологии' },
    { name: 'Боты' }
  ];

  /* ---------- стили (только с префиксом pcn-, конфликтов нет) ---------- */
  var css = [
    '#site-nav .pcn-header{position:sticky;top:0;z-index:1000;display:flex;align-items:center;gap:12px;height:52px;padding:0 14px;',
    'background:var(--panel,#161b26);border-bottom:1px solid var(--border,#2a3244)}',
    '#site-nav .pcn-burger{width:42px;height:36px;flex:0 0 auto;display:flex;flex-direction:column;justify-content:center;gap:5px;',
    'padding:0 9px;background:transparent;border:1px solid var(--border,#2a3244);border-radius:8px;cursor:pointer}',
    '#site-nav .pcn-burger span{display:block;height:2px;border-radius:2px;background:var(--text,#e6e9f0)}',
    '#site-nav .pcn-burger:hover{border-color:var(--accent,#4cc2ff)}',
    '#site-nav .pcn-brand{font-weight:bold;color:var(--text,#e6e9f0);text-decoration:none;white-space:nowrap;font-size:17px}',
    '#site-nav .pcn-brand b{color:var(--accent,#4cc2ff)}',
    '#site-nav .pcn-right{margin-left:auto;display:flex;gap:8px;align-items:center}',
    '#site-nav .pcn-quick{color:var(--muted,#9aa4b5);background:var(--panel2,#1c2331);border:1px solid var(--border,#2a3244);',
    'padding:6px 14px;border-radius:8px;text-decoration:none;white-space:nowrap;font-size:14px}',
    '#site-nav .pcn-quick:hover{color:var(--text,#e6e9f0);border-color:var(--accent,#4cc2ff);text-decoration:none}',
    '#site-nav .pcn-overlay{position:fixed;inset:0;background:rgba(5,8,14,.6);opacity:0;visibility:hidden;transition:opacity .25s,visibility .25s;z-index:1100}',
    '#site-nav .pcn-panel{position:fixed;top:0;left:0;bottom:0;width:300px;max-width:86vw;overflow-y:auto;',
    'background:var(--panel,#161b26);border-right:1px solid var(--border,#2a3244);',
    'transform:translateX(-102%);transition:transform .25s;z-index:1200;padding-bottom:24px}',
    'body.pcn-open #site-nav .pcn-overlay{opacity:1;visibility:visible}',
    'body.pcn-open #site-nav .pcn-panel{transform:none}',
    'body.pcn-open{overflow:hidden}',
    '#site-nav .pcn-panel-head{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;',
    'padding:14px 18px;background:var(--panel,#161b26);border-bottom:1px solid var(--border,#2a3244)}',
    '#site-nav .pcn-panel-title{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#9aa4b5)}',
    '#site-nav .pcn-close{width:34px;height:34px;background:transparent;border:1px solid var(--border,#2a3244);border-radius:8px;',
    'color:var(--muted,#9aa4b5);font-size:18px;cursor:pointer;line-height:1}',
    '#site-nav .pcn-close:hover{color:var(--text,#e6e9f0);border-color:var(--accent,#4cc2ff)}',
    '#site-nav .pcn-group-title{padding:16px 18px 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#9aa4b5)}',
    '#site-nav .pcn-item{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 18px;',
    'color:var(--muted,#9aa4b5);text-decoration:none;font-size:15px;border-left:3px solid transparent}',
    '#site-nav .pcn-item:hover{background:var(--panel2,#1c2331);color:var(--text,#e6e9f0);text-decoration:none}',
    '#site-nav .pcn-item.active{color:var(--accent,#4cc2ff);border-left-color:var(--accent,#4cc2ff);background:var(--panel2,#1c2331)}',
    '#site-nav .pcn-soon{cursor:default;opacity:.55}',
    '#site-nav .pcn-soon:hover{background:transparent;color:var(--muted,#9aa4b5)}',
    '#site-nav .pcn-soon em{font-style:normal;font-size:11px;padding:1px 8px;border:1px solid var(--border,#2a3244);border-radius:999px}',
    '#site-nav .pcn-hint{margin:16px 18px 0;padding:10px 12px;font-size:13px;color:var(--muted,#9aa4b5);',
    'background:var(--panel2,#1c2331);border:1px solid var(--border,#2a3244);border-radius:10px}',
    '@media(max-width:600px){#site-nav .pcn-panel{width:280px}}'
  ].join('\n');

  /* ---------- разметка ---------- */
  var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

  function itemHTML(it) {
    var active = (it.href && it.href.toLowerCase() === page) ? ' active' : '';
    return '<a class="pcn-item' + active + '" href="' + it.href + '">' + it.name + '</a>';
  }

  var panel = '<div class="pcn-panel-head"><span class="pcn-panel-title">Разделы сайта</span>'
            + '<button type="button" class="pcn-close" aria-label="Закрыть меню">&times;</button></div>';

  GROUPS.forEach(function (g) {
    panel += '<div class="pcn-group-title">' + g.title + '</div>';
    g.items.forEach(function (it) { panel += itemHTML(it); });
  });

  panel += '<div class="pcn-group-title">Скоро на сайте</div>';
  SOON.forEach(function (it) {
    panel += '<span class="pcn-item pcn-soon">' + it.name + '<em>скоро</em></span>';
  });

  panel += '<div class="pcn-hint">Каталог пополняется: новые разделы появятся здесь автоматически по мере готовности страниц.</div>';

  var host = document.getElementById('site-nav');
  if (!host) {
    host = document.createElement('div');
    host.id = 'site-nav';
    document.body.insertBefore(host, document.body.firstChild);
  }
  host.innerHTML =
      '<div class="pcn-header">'
    +   '<button type="button" class="pcn-burger" aria-label="Открыть меню" aria-expanded="false">'
    +     '<span></span><span></span><span></span>'
    +   '</button>'
    +   '<a class="pcn-brand" href="index.html">ПК-<b>Инструменты</b></a>'
    +   '<div class="pcn-right"><a class="pcn-quick" href="catalog.html">Каталог</a></div>'
    + '</div>'
    + '<div class="pcn-overlay"></div>'
    + '<aside class="pcn-panel" aria-label="Разделы сайта">' + panel + '</aside>';

  /* ---------- поведение ---------- */
  var burger  = host.querySelector('.pcn-burger');
  var overlay = host.querySelector('.pcn-overlay');
  var panelEl = host.querySelector('.pcn-panel');
  var closeBtn = host.querySelector('.pcn-close');

  function openMenu() {
    document.body.classList.add('pcn-open');
    burger.setAttribute('aria-expanded', 'true');
  }
  function closeMenu() {
    document.body.classList.remove('pcn-open');
    burger.setAttribute('aria-expanded', 'false');
  }

  burger.addEventListener('click', function () {
    if (document.body.classList.contains('pcn-open')) { closeMenu(); } else { openMenu(); }
  });
  overlay.addEventListener('click', closeMenu);
  closeBtn.addEventListener('click', closeMenu);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu();
  });
  panelEl.addEventListener('click', function (e) {
    if (e.target.closest('a')) closeMenu();
  });
})();
