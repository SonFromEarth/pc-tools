/* ============================================================
   compare-builds.js — «ПК-Инструменты»
   Сравнение сохранённых сборок (builds.html) и текущей сборки
   конфигуратора (build.html).

   API:
     PCBuildCompare.saveBuild({ name, items })     -> boolean
        items: [{ category, name, price? }]
     PCBuildCompare.mountCompareUI(mountEl, { readBuild })
     PCBuildCompare.removeBuild(name)
     PCBuildCompare.clearAll()

   Хранилище: localStorage, ключ pctools_compare_builds_v1, до 6 сборок.
   Автомонтирование: если на странице есть #compare-root и глобальный
   window.PCBuilder.getCurrentBuild() — панель появляется сама.
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'pctools_compare_builds_v1';
  var MAX_SAVED = 6;
  var CAT_ORDER = ['Процессор', 'Видеокарта', 'Мат. плата', 'Память',
                   'Накопитель', 'Блок питания', 'Кулер', 'Корпус'];

  var state = {
    mounted: false,
    mount: null,
    readBuild: null,
    selected: {},   // name -> true
    current: null,  // нормализованная текущая сборка (не сохраняется)
    tableWrap: null,
    hideSame: false
  };

  /* ---------- хранилище ---------- */

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return [];
      return arr.filter(function (b) { return b && b.name && Array.isArray(b.items); });
    } catch (e) { return []; }
  }

  function persist(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
      return true;
    } catch (e) { return false; }
  }

  /* ---------- утилиты ---------- */

  function priceToNumber(v) {
    if (typeof v === 'number' && isFinite(v) && v >= 0) return v;
    if (typeof v !== 'string') return null;
    var digits = v.replace(/[^\d]/g, '');
    return digits ? parseInt(digits, 10) : null;
  }

  /* Цена одним из трёх путей: item.price, «12 990 ₽» в specs-строке,
     ключ «цена/price» в объекте specs или массиве строк. */
  function priceOf(it) {
    if (!it) return null;
    var p = priceToNumber(it.price);
    if (p !== null) return p;
    var s = it.specs;
    if (s == null) return null;
    var text = '';
    if (typeof s === 'string') text = s;
    else if (Array.isArray(s)) text = s.join(' ');
    else if (typeof s === 'object') {
      var parts = [];
      for (var k in s) {
        if (Object.prototype.hasOwnProperty.call(s, k) &&
            /цена|price/i.test(k)) parts.push(s[k]);
      }
      if (!parts.length) parts = Object.keys(s).map(function (k) { return s[k]; });
      text = parts.join(' ');
    }
    if (/₽|руб/i.test(text)) return priceToNumber(text);
    return null;
  }

  function normalizeBuild(build, fallbackName) {
    if (!build) return null;
    var items = (build.items || []).map(function (it) {
      var name = (it.name || '') + '';
      var cat = (it.category || 'Прочее') + '';
      cat = cat.replace(/хранилище/i, 'Накопитель');
      return { category: cat, name: name, price: priceOf(it) };
    }).filter(function (it) { return it.name; });
    if (!items.length) return null;
    return { name: (build.name || fallbackName || 'Сборка') + '', items: items };
  }

  function fmt(n) {
    if (n === null || n === undefined) return '—';
    try { return n.toLocaleString('ru-RU') + ' ₽'; }
    catch (e) { return n + ' ₽'; }
  }

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- стили ---------- */

  var CSS = [
    '.cmp-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;',
    'padding:14px 16px;margin-bottom:18px;border:1px solid var(--border,rgba(128,128,128,.25));',
    'border-radius:12px;background:var(--panel,#14171f);color:var(--text,#eef1f6)}',
    '.cmp-bar-title{flex-basis:100%;font-weight:700;font-size:16px;margin:0 0 2px}',
    '.cmp-chip{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;',
    'border-radius:999px;border:1px solid var(--border,rgba(128,128,128,.35));',
    'background:transparent;color:inherit;cursor:pointer;font-size:14px;line-height:1.2}',
    '.cmp-chip.on{background:var(--accent,#2dd4bf);border-color:var(--accent,#2dd4bf);',
    'color:#08120f;font-weight:600}',
    '.cmp-chip .cmp-x{border:0;background:transparent;color:inherit;cursor:pointer;',
    'font-size:15px;line-height:1;padding:0 2px;opacity:.7}',
    '.cmp-chip .cmp-x:hover{opacity:1}',
    '.cmp-go,.cmp-clear,.cmp-btn{cursor:pointer;border-radius:9px;font-size:14px;padding:8px 14px}',
    '.cmp-go{border:1px solid var(--accent,#2dd4bf);background:var(--accent,#2dd4bf);',
    'color:#08120f;font-weight:600}',
    '.cmp-clear{border:1px solid var(--border,rgba(128,128,128,.35));',
    'background:transparent;color:inherit}',
    '.cmp-btn{border:1px solid var(--border,rgba(128,128,128,.35));',
    'background:var(--panel,#14171f);color:var(--text,#eef1f6)}',
    '.cmp-btn[disabled]{opacity:.55;cursor:default}',
    '.cmp-btn:not([disabled]):hover{border-color:var(--accent,#2dd4bf)}',
    '.cmp-hint{flex-basis:100%;color:var(--muted,#9aa4b2);font-size:13px}',
    '.cmp-table{width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px}',
    '.cmp-table th,.cmp-table td{border:1px solid var(--border,rgba(128,128,128,.25));',
    'padding:8px 10px;text-align:left;vertical-align:top}',
    '.cmp-table thead th{background:var(--panel,#14171f)}',
    '.cmp-table tfoot td{font-weight:700}',
    '.cmp-price{color:var(--muted,#9aa4b2);white-space:nowrap}',
    '.cmp-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);',
    'background:var(--panel,#14171f);color:var(--text,#eef1f6);',
    'border:1px solid var(--border,rgba(128,128,128,.35));border-radius:10px;',
    'padding:10px 18px;font-size:14px;opacity:0;pointer-events:none;',
    'transition:opacity .25s;z-index:50;max-width:90vw}',
    '.cmp-toast.show{opacity:1}'
  ].join('\n');

  function injectStyles() {
    if (document.getElementById('compare-builds-styles')) return;
    var style = document.createElement('style');
    style.id = 'compare-builds-styles';
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  /* ---------- состояние выборки ---------- */

  function allBuilds() {
    var list = load();
    if (state.current) list = list.concat([state.current]);
    return list;
  }

  function selectedNames() {
    var res = [];
    allBuilds().forEach(function (b) {
      if (state.selected[b.name]) res.push(b.name);
    });
    return res;
  }

  function toggle(name) {
    if (state.selected[name]) delete state.selected[name];
    else state.selected[name] = true;
    render();
  }

  function removeBuild(name) {
    persist(load().filter(function (b) { return b.name !== name; }));
    delete state.selected[name];
    render();
  }

  function clearAll() {
    persist([]);
    state.selected = {};
    render();
  }

  function saveBuild(build) {
    var b = normalizeBuild(build, 'Текущая сборка');
    if (!b) return false;
    var list = load();
    var replaced = false;
    for (var k = 0; k < list.length; k++) {
      if (list[k].name === b.name) { list[k] = b; replaced = true; break; }
    }
    if (!replaced) {
      while (list.length >= MAX_SAVED) list.shift();
      list.push(b);
    }
    if (!persist(list)) return false;
    state.selected[b.name] = true;
    render();
    return true;
  }

  /* ---------- панель ---------- */

  var toastEl = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'cmp-toast';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  function catIndex(cat) {
    var i = CAT_ORDER.indexOf(cat);
    return i === -1 ? CAT_ORDER.length + 100 : i;
  }

  function renderTable(names) {
    var cols = allBuilds().filter(function (b) { return names.indexOf(b.name) !== -1; });
    if (cols.length < 2) return;

    var cats = [];
    cols.forEach(function (b) {
      b.items.forEach(function (it) {
        if (cats.indexOf(it.category) === -1) cats.push(it.category);
      });
    });
    cats.sort(function (a, b2) {
      return catIndex(a) - catIndex(b2) || (a < b2 ? -1 : a > b2 ? 1 : 0);
    });

    var html = '<table class="cmp-table"><thead><tr><th>Категория</th>';
    cols.forEach(function (b) {
      html += '<th>' + esc(b.name) + '</th>';
    });
    html += '</tr></thead><tbody>';

    var anyMissing = false;
    var totals = cols.map(function () { return 0; });

    cats.forEach(function (cat) {
      var cells2 = cols.map(function (b) {
        var cell = '';
        b.items.forEach(function (it) { if (it.category === cat && !cell) cell = it; });
        return cell;
      });
      if (state.hideSame && cols.length > 1 && cells2.every(function (c, i) {
          return i === 0 || (c && cells2[0] && c.name === cells2[0].name && c.price === cells2[0].price) || (!c && !cells2[0]);
        })) return;
      html += '<tr><td>' + esc(cat) + '</td>';
      cols.forEach(function (b, i) {
        var cell = cells2[i];
        if (cell) {
          if (cell.price !== null) totals[i] += cell.price;
          else anyMissing = true;
          html += '<td>' + esc(cell.name) +
                  (cell.price !== null
                    ? '<div class="cmp-price">' + fmt(cell.price) + '</div>' : '') +
                  '</td>';
        } else {
          html += '<td>—</td>';
        }
      });
      html += '</tr>';
    });

    html += '</tbody><tfoot><tr><td>Итого' + (anyMissing ? ' ≈' : '') + '</td>';
    totals.forEach(function (t) { html += '<td>' + fmt(t) + '</td>'; });
    html += '</tr></tfoot></table>';

    state.tableWrap.innerHTML = html;
  }

  function render() {
    if (!state.mount) return;
    var mount = state.mount;
    mount.innerHTML = '';

    var bar = document.createElement('div');
    bar.className = 'cmp-bar';

    var title = document.createElement('p');
    title.className = 'cmp-bar-title';
    title.textContent = 'Сравнение сборок';
    bar.appendChild(title);

    var list = allBuilds();
    if (!list.length) {
      var hint = document.createElement('p');
      hint.className = 'cmp-hint';
      hint.textContent = 'Пока пусто. Сохраните сборку на странице «Сборки» или соберите свою в конфигураторе.';
      bar.appendChild(hint);
      mount.appendChild(bar);
      return;
    }

    list.forEach(function (b) {
      var chip = document.createElement('span');
      chip.className = 'cmp-chip' + (state.selected[b.name] ? ' on' : '');
      chip.setAttribute('data-name', b.name);

      var label = document.createElement('button');
      label.type = 'button';
      label.className = 'cmp-chip-name';
      label.style.cssText = 'all:unset;cursor:pointer';
      label.textContent = b.name;
      label.addEventListener('click', function () { toggle(b.name); });
      chip.appendChild(label);

      if (!state.current || b.name !== state.current.name) {
        var x = document.createElement('button');
        x.type = 'button';
        x.className = 'cmp-x';
        x.setAttribute('aria-label', 'Убрать ' + b.name);
        x.textContent = '×';
        x.addEventListener('click', function () { removeBuild(b.name); });
        chip.appendChild(x);
      }
      bar.appendChild(chip);
    });

    var go = document.createElement('button');
    go.type = 'button';
    go.className = 'cmp-go';
    go.textContent = 'Сравнить';
    go.addEventListener('click', function () {
      var names = selectedNames();
      if (names.length < 2) {
        toast('Отметьте хотя бы две сборки для сравнения');
        return;
      }
      renderTable(names);
    });
    bar.appendChild(go);

    var hideChk = document.createElement('label');
    hideChk.className = 'cmp-hide';
    var hideInput = document.createElement('input');
    hideInput.type = 'checkbox';
    hideInput.checked = state.hideSame;
    hideInput.addEventListener('change', function () {
      state.hideSame = hideInput.checked;
      if (state.tableWrap) renderTable(selectedNames());
    });
    hideChk.appendChild(hideInput);
    hideChk.appendChild(document.createTextNode('скрыть одинаковые'));
    bar.appendChild(hideChk);

    var clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'cmp-clear';
    clear.textContent = 'Очистить всё';
    clear.addEventListener('click', clearAll);
    bar.appendChild(clear);

    mount.appendChild(bar);

    if (state.tableWrap) mount.appendChild(state.tableWrap);
  }

  /* ---------- монтирование ---------- */

  function mountCompareUI(mountEl, opts) {
    if (!mountEl || state.mounted) return false;
    if (opts && typeof opts.readBuild === 'function') state.readBuild = opts.readBuild;
    injectStyles();
    state.mount = mountEl;
    state.tableWrap = document.createElement('div');
    state.mounted = true;
    if (state.readBuild) {
      try { state.current = normalizeBuild(state.readBuild(), 'Текущая сборка'); }
      catch (e) { state.current = null; }
    }
    render();
    return true;
  }

  function autoMount() {
    var root = document.getElementById('compare-root');
    if (!root) return;
    var read = (window.PCBuilder && typeof window.PCBuilder.getCurrentBuild === 'function')
      ? function () { return window.PCBuilder.getCurrentBuild(); }
      : null;
    mountCompareUI(root, { readBuild: read });
  }

  window.PCBuildCompare = {
    saveBuild: saveBuild,
    removeBuild: removeBuild,
    clearAll: clearAll,
    mountCompareUI: mountCompareUI
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount);
  } else {
    autoMount();
  }
})();
