let currentDictionary = {};
let currentLang = localStorage.getItem('appLang') || (navigator.language.startsWith('tr') ? 'tr' : 'en');
window.currentLang = currentLang;

export function getCurrentLang() {
  return currentLang;
}

export function getDictionary() {
  return currentDictionary;
}

export function t(key) {
  return (window.appTranslations && window.appTranslations[key]) ? window.appTranslations[key] : key;
}

export function getT(key, ...args) {
  let text = currentDictionary[key] || key;
  args.forEach((arg, i) => {
    text = text.replace(`{${i}}`, arg);
  });
  return text;
}

export async function applyLang(lang) {
  try {
    const res = await fetch(`./locales/${lang}.json`);
    if (!res.ok) throw new Error('HTTP error ' + res.status);
    const data = await res.json();
    window.appTranslations = data;
    currentDictionary = data;

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key && currentDictionary[key]) {
        const textSpan = el.querySelector('.i18n-text');
        if (textSpan) {
          textSpan.innerHTML = currentDictionary[key];
        } else {
          el.innerHTML = currentDictionary[key];
        }
      }
    });

    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (key && currentDictionary[key]) el.setAttribute('title', currentDictionary[key]);
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key && currentDictionary[key]) el.setAttribute('placeholder', currentDictionary[key]);
    });

    const langSelect = document.getElementById('lang-select');
    if (langSelect && langSelect.value !== lang) {
      langSelect.value = lang;
    }

    document.documentElement.lang = lang;
    currentLang = lang;
    window.currentLang = lang;
    localStorage.setItem('appLang', lang);

    if (window.electronAPI) {
      window.electronAPI.updateTrayLabels(currentDictionary);
    }

    if (typeof window.refreshStats === 'function') window.refreshStats();
    if (typeof window.updateDnsCurrentDisplay === 'function') window.updateDnsCurrentDisplay();
    if (typeof window.renderQuickAccess === 'function') window.renderQuickAccess();
  } catch (error) {
    console.error('Localization loading failed:', error);
  }
}

window.applyLang = applyLang;
window.applyTranslations = () => applyLang(currentLang);
