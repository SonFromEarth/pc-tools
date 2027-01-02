(() => {
  const THEME_KEY = 'pci-theme';

  const THEMES = [
    { id: 'dark', label: 'Тёмная' },
    { id: 'light', label: 'Светлая' },
  ];

  const NAV_ITEMS = [
    { href: 'index.html', label: 'Главная' },
    { href: 'build.html', label: 'Конфигуратор' },
    { href: 'calculator.html', label: 'Калькулятор БП' },
    { href: 'catalog.html', label: 'Каталог' },
    { href: 'builds.html', label: 'Сборки' },
    { href: 'guides.html', label: 'Гайды' },
    { href: 'glossary.html', label: 'Словарь' },
    { href: 'checklist.html', label: 'Чек-лист' },
    { href: 'faq.html', label: 'FAQ' },
  ];

  function getCurrentPage() {
    const raw = window.location.pathname.split('/').pop() || 'index.html';
    return raw.toLowerCase();
  }

  function applyTheme(themeId) {
    const valid = THEMES.some((t) => t.id === themeId) ? themeId : THEMES[0].id;
    document.documentElement.setAttribute('data-theme', valid);
    try {
      localStorage.setItem(THEME_KEY, valid);
    } catch (_) {
      // В приватном режиме хранилище может быть недоступно
    }
    const select = document.getElementById('site-theme-select');
    if (select && select.value !== valid) {
      select.value = valid;
    }
  }

  function readSavedTheme() {
    try {
      const v = localStorage.getItem(THEME_KEY);
      return THEMES.some((t) => t.id === v) ? v : THEMES[0].id;
    } catch (_) {
      return THEMES[0].id;
    }
  }

  function injectBaseStyles() {
    if (document.getElementById('site-layout-styles')) return;
    const style = document.createElement('style');
    style.id = 'site-layout-styles';
    style.textContent = `
      .site-header {
        position: sticky;
        top: 0;
        z-index: 30;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 8px 20px;
        padding: 10px 20px;
        border-bottom: 1px solid var(--border, var(--line, rgba(128, 128, 128, 0.25)));
        background: var(--header, var(--panel, #14171f));
        -webkit-backdrop-filter: blur(16px) saturate(1.35);
        backdrop-filter: blur(16px) saturate(1.35);
        color: var(--text, #eef1f6);
      }
      @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
        .site-header {
          background: var(--panel-solid, var(--header, var(--panel, #14171f)));
        }
      }
      .site-brand {
        font-weight: 700;
        font-size: 17px;
        letter-spacing: .4px;
        text-decoration: none;
        color: inherit;
        white-space: nowrap;
      }
      .site-nav {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 8px;
      }
      .site-nav a {
        text-decoration: none;
        color: var(--muted, var(--dim, inherit));
        padding: 6px 10px;
        border-radius: 8px;
        font-size: 15px;
      }
      .site-nav a:hover,
      .site-nav a[aria-current="page"] {
        color: var(--text, inherit);
        background: var(--panel2, rgba(128, 128, 128, 0.16));
      }
      .site-theme-wrap {
        margin-left: auto;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 14px;
        color: var(--muted, var(--dim, inherit));
      }
      .site-theme-select {
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid var(--border, var(--line, rgba(128, 128, 128, 0.35)));
        background: var(--panel2, var(--panel, #1d222e));
        color: var(--text, #eef1f6);
        cursor: pointer;
        font-family: inherit;
        font-size: 14px;
      }
      .skip-link {
        position: absolute;
        left: -9999px;
        top: 8px;
        z-index: 100;
        padding: 8px 14px;
        border-radius: 8px;
        background: var(--panel2, var(--panel, #1d222e));
        color: var(--text, #eef1f6);
        text-decoration: none;
        font-size: 14px;
      }
      .skip-link:focus {
        left: 8px;
      }
      @media print {
        .site-header { position: static; }
        .skip-link { display: none; }
      }
    `;
    document.head.appendChild(style);
  }

  function renderHeader() {
    const mount = document.getElementById('site-header');
    if (!mount) return;

    const current = getCurrentPage();
    const header = document.createElement('header');
    header.className = 'site-header';

    const target = document.querySelector('main, section, article');
    if (target) {
      if (!target.id) target.id = 'site-content';
      const skip = document.createElement('a');
      skip.className = 'skip-link';
      skip.href = '#' + target.id;
      skip.textContent = 'Перейти к содержимому';
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      mount.parentNode.insertBefore(skip, mount);
    }

    const brand = document.createElement('a');
    brand.className = 'site-brand';
    brand.href = 'index.html';
    brand.textContent = '⚡ ПК-Инструменты';

    const nav = document.createElement('nav');
    nav.className = 'site-nav';
    nav.setAttribute('aria-label', 'Основная навигация');

    NAV_ITEMS.forEach((item) => {
      const link = document.createElement('a');
      link.href = item.href;
      link.textContent = item.label;
      if (current === item.href) {
        link.setAttribute('aria-current', 'page');
      }
      nav.appendChild(link);
    });

    const themeWrap = document.createElement('label');
    themeWrap.className = 'site-theme-wrap';
    themeWrap.textContent = 'Тема';

    const select = document.createElement('select');
    select.id = 'site-theme-select';
    select.className = 'site-theme-select';
    select.setAttribute('aria-label', 'Выбор темы оформления');

    THEMES.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = t.label;
      select.appendChild(opt);
    });

    select.value = readSavedTheme();
    select.addEventListener('change', (e) => applyTheme(e.target.value));
    themeWrap.appendChild(select);

    header.append(brand, nav, themeWrap);
    mount.replaceWith(header);
  }

  // Тему ставим сразу при загрузке скрипта, чтобы не было мигания цветов
  applyTheme(readSavedTheme());

  // Синхронизация темы между открытыми вкладками (в file:// и приватном режиме не срабатывает)
  window.addEventListener('storage', (e) => {
    if (e.key !== THEME_KEY) return;
    if (e.newValue) applyTheme(e.newValue);
    else applyTheme(readSavedTheme());
  });

  function autoLoadQuiz() {
    if (!document.getElementById('quiz')) return;
    const loaded = Array.from(document.scripts).some((script) => /(?:^|\/)quiz\.js(?:[?#].*)?$/.test(script.getAttribute('src') || ''));
    if (loaded) return;
    const script = document.createElement('script');
    script.src = 'quiz.js';
    script.defer = true;
    document.body.appendChild(script);
  }

  function init() {
    injectBaseStyles();
    renderHeader();
    autoLoadQuiz();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
