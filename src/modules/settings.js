import { applyLang, getCurrentLang } from '../utils/i18n.js';

export function initSettings() {
  const themeToggle = document.getElementById('theme-toggle');
  const trayToggle = document.getElementById('tray-toggle');
  const langSelect = document.getElementById('lang-select');

  const isDark = localStorage.getItem('theme') !== 'light';
  if (themeToggle) themeToggle.checked = isDark;
  if (!isDark) document.body.classList.add('light-theme');

  const isTray = localStorage.getItem('minimizeToTray') === 'true';
  if (trayToggle) trayToggle.checked = isTray;
  if (window.electronAPI) window.electronAPI.setTraySetting(isTray);

  const initialLang = getCurrentLang();
  if (langSelect) langSelect.value = initialLang;
  applyLang(initialLang);

  if (themeToggle) {
    themeToggle.addEventListener('change', (e) => {
      if (e.target.checked) {
        document.body.classList.remove('light-theme');
        localStorage.setItem('theme', 'dark');
      } else {
        document.body.classList.add('light-theme');
        localStorage.setItem('theme', 'light');
      }
    });
  }

  if (trayToggle) {
    trayToggle.addEventListener('change', (e) => {
      const val = e.target.checked;
      localStorage.setItem('minimizeToTray', val);
      if (window.electronAPI) window.electronAPI.setTraySetting(val);
    });
  }

  if (langSelect) {
    langSelect.addEventListener('change', (e) => {
      applyLang(e.target.value);
    });
  }
}
