import { escapeHtml, formatByteSize, safeJsonParse, showToast } from '../utils/helpers.js';
import { getCurrentLang, getDictionary } from '../utils/i18n.js';

export function initCleaner({ openSub, closeSub, registerCloseHook }) {
  const btnCleanCard = document.getElementById('btn-open-clean');
  const btnCleanHistory = document.getElementById('btn-clean-history');

  const subViewJunk = document.getElementById('subview-clean-junk');
  const subViewHistory = document.getElementById('subview-history');

  const cleanOptions = document.getElementById('clean-page-options');
  const cleanProgress = document.getElementById('clean-page-progress');
  const progressFill = document.getElementById('clean-progress-fill');
  const progressText = document.getElementById('clean-progress-text');

  registerCloseHook(subViewJunk, () => {
    if (cleanOptions) cleanOptions.classList.remove('hidden');
    if (cleanProgress) cleanProgress.classList.add('hidden');
    if (progressFill) progressFill.style.width = '0%';
    if (progressText) progressText.innerText = '0%';
  });

  if (btnCleanCard) {
    btnCleanCard.addEventListener('click', () => {
      openSub(subViewJunk);
      loadJunkSizes(false);
    });
  }

  if (btnCleanHistory) {
    btnCleanHistory.addEventListener('click', () => {
      renderHistory();
      openSub(subViewHistory);
    });
  }

  document.getElementById('btn-page-history')?.addEventListener('click', () => {
    renderHistory();
    openSub(subViewHistory);
  });

  document.getElementById('btn-back-clean')?.addEventListener('click', () => closeSub(subViewJunk));
  document.getElementById('btn-back-history')?.addEventListener('click', () => closeSub(subViewHistory));

  document.getElementById('btn-clear-history')?.addEventListener('click', () => {
    localStorage.removeItem('cleanHistory');
    renderHistory();
    showToast('msg_history_cleared', 'success');
  });

  function renderHistory() {
    const currentDictionary = getDictionary();
    const currentLang = getCurrentLang();
    const historyStr = localStorage.getItem('cleanHistory');
    const listDiv = document.getElementById('history-list');
    const emptyDiv = document.getElementById('history-empty');
    const btnClear = document.getElementById('btn-clear-history');
    if (!listDiv) return;
    listDiv.innerHTML = '';
    if (!historyStr) {
      listDiv.classList.add('hidden');
      if (emptyDiv) emptyDiv.classList.remove('hidden');
      if (btnClear) btnClear.disabled = true;
      return;
    }
    const history = safeJsonParse(historyStr, []);
    if (history.length === 0) {
      listDiv.classList.add('hidden');
      if (emptyDiv) emptyDiv.classList.remove('hidden');
      if (btnClear) btnClear.disabled = true;
      return;
    }
    if (btnClear) btnClear.disabled = false;
    listDiv.classList.remove('hidden');
    if (emptyDiv) emptyDiv.classList.add('hidden');

    const targetKeyMap = {
      user_temp: 'chk_temp_u',
      win_temp: 'chk_temp_w',
      win_update: 'chk_upd',
      prefetch: 'chk_pref',
      win_logs: 'chk_logs',
      delivery_opt: 'chk_opt',
      minidumps: 'chk_minidump',
      thumb_cache: 'chk_thumb',
      defender: 'chk_def',
      wer: 'chk_wer',
      inet_cache: 'chk_inet',
      dx_cache: 'chk_dx',
      recycle_bin: 'chk_recycle_bin',
      app_brave: 'clean_browser_brave',
      app_chrome: 'clean_browser_chrome',
      app_edge: 'clean_browser_edge',
      app_opera: 'clean_browser_opera',
      app_opera_gx: 'clean_browser_opera_gx',
      app_firefox: 'clean_browser_firefox',
      app_vivaldi: 'clean_browser_vivaldi',
      app_yandex: 'clean_browser_yandex'
    };

    const fallbackNames = {
      user_temp: currentLang === 'en' ? 'User Temp Files' : 'Kullanıcı Geçici Dosyaları',
      win_temp: currentLang === 'en' ? 'Windows Temp Files' : 'Windows Geçici Dosyaları',
      win_update: currentLang === 'en' ? 'Windows Update Cache' : 'Windows Güncelleme Önbelleği',
      prefetch: currentLang === 'en' ? 'Prefetch Traces' : 'Prefetch İzleri',
      win_logs: currentLang === 'en' ? 'Windows Log Files' : 'Windows Günlük Dosyaları',
      delivery_opt: currentLang === 'en' ? 'Delivery Optimization' : 'Teslim İyileştirme Dosyaları',
      minidumps: currentLang === 'en' ? 'Minidump Crash Files' : 'Minidump Hata Dökümleri',
      thumb_cache: currentLang === 'en' ? 'Thumbnail Cache' : 'Küçük Resim Önbelleği',
      defender: currentLang === 'en' ? 'Defender Scan Cache' : 'Defender Virüs Önbelleği',
      wer: currentLang === 'en' ? 'Windows Error Reports' : 'Windows Hata Raporları',
      inet_cache: currentLang === 'en' ? 'Temporary Internet Files' : 'Geçici İnternet Dosyaları',
      dx_cache: currentLang === 'en' ? 'DirectX Shader Cache' : 'DirectX Gölgelendirici Önbelleği',
      recycle_bin: currentLang === 'en' ? 'Recycle Bin' : 'Geri Dönüşüm Kutusu',
      app_brave: 'Brave Önbellek',
      app_chrome: 'Chrome Önbellek',
      app_edge: 'Edge Önbellek',
      app_opera: 'Opera Önbellek',
      app_opera_gx: 'Opera GX Önbellek',
      app_firefox: 'Firefox Önbellek',
      app_vivaldi: 'Vivaldi Önbellek',
      app_yandex: 'Yandex Önbellek'
    };

    history.slice().reverse().forEach(item => {
      const div = document.createElement('div');
      div.className = 'history-card';

      const mbNum = parseFloat(item.mb) || 0;
      let freedHtml = '';
      if (mbNum >= 1024) {
        const gb = (mbNum / 1024).toFixed(2);
        freedHtml = `<i class="fa-solid fa-sparkles"></i> ${gb} GB <span style="font-size:12px; opacity:0.85; font-weight:500;">(${Math.round(mbNum).toLocaleString()} MB)</span>`;
      } else {
        freedHtml = `<i class="fa-solid fa-sparkles"></i> ${mbNum.toFixed(1)} MB`;
      }

      const formatChipBytes = (bytes) => {
        const b = Number(bytes) || 0;
        if (b >= 1024 * 1024 * 1024) return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
        if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
        if (b > 0) return `${Math.round(b / 1024)} KB`;
        return '0 MB';
      };

      const chipsHtml = (item.targets || []).map(target => {
        const locKey = targetKeyMap[target];
        const name = (locKey && currentDictionary[locKey]) || fallbackNames[target] || target;
        if (item.breakdown && Object.prototype.hasOwnProperty.call(item.breakdown, target)) {
          return `<span class="history-chip">${name}<span class="history-chip-sep">•</span><span class="history-chip-size">${formatChipBytes(item.breakdown[target])}</span></span>`;
        }
        return `<span class="history-chip">${name}</span>`;
      }).join('');

      const rawDate = String(item.date || '').trim();
      let datePart = rawDate;
      let timePart = '';
      if (rawDate.includes(',')) {
        const parts = rawDate.split(',');
        datePart = parts[0].trim();
        timePart = parts.slice(1).join(',').trim();
      } else {
        const spaceIdx = rawDate.indexOf(' ');
        if (spaceIdx > 0) {
          datePart = rawDate.slice(0, spaceIdx).trim();
          timePart = rawDate.slice(spaceIdx + 1).trim();
        }
      }

      div.innerHTML = `
        <div class="history-card-header">
          <div class="history-card-date">
            <span class="history-date-part"><i class="fa-regular fa-calendar"></i> <span>${escapeHtml(datePart)}</span></span>
            ${timePart ? `<span class="history-time-pill"><i class="fa-regular fa-clock"></i> <span>${escapeHtml(timePart)}</span></span>` : ''}
          </div>
          <div class="history-freed-badge">
            ${freedHtml}
          </div>
        </div>
        <div class="history-card-body">
          <span class="history-targets-lbl">${currentLang === 'en' ? 'Cleaned Locations' : 'Temizlenen Konumlar'}</span>
          <div class="history-chips-container">
            ${chipsHtml}
          </div>
        </div>
      `;
      listDiv.appendChild(div);
    });
  }

  let junkSizesData = {};

  const systemItemsDef = [
    { id: 'user_temp', nameKey: 'chk_temp_u', defaultName: 'Geçici Dosyalar (Kullanıcı)', sub: '%TEMP%', defaultChecked: false },
    { id: 'win_temp', nameKey: 'chk_temp_w', defaultName: 'Geçici Dosyalar (Windows)', sub: 'C:\\Windows\\Temp', defaultChecked: false },
    { id: 'win_update', nameKey: 'chk_upd', defaultName: 'Windows Güncelleme Önbelleği', sub: 'C:\\Windows\\SoftwareDistribution\\Download', defaultChecked: false },
    { id: 'prefetch', nameKey: 'chk_pref', defaultName: 'Prefetch İzleri', sub: 'C:\\Windows\\Prefetch', defaultChecked: false },
    { id: 'win_logs', nameKey: 'chk_logs', defaultName: 'Windows Günlük Dosyaları', sub: 'C:\\Windows\\Logs & Panther', defaultChecked: false },
    { id: 'delivery_opt', nameKey: 'chk_opt', defaultName: 'Teslim İyileştirme Dosyaları', sub: 'SoftwareDistribution\\DeliveryOptimization', defaultChecked: false },
    { id: 'minidumps', nameKey: 'chk_minidump', defaultName: 'Mini Döküm Dosyaları', sub: 'Minidump & CrashDumps', defaultChecked: false },
    { id: 'thumb_cache', nameKey: 'chk_thumb', defaultName: 'Küçük Resim Önbelleği', sub: '%LOCALAPPDATA%\\Explorer', defaultChecked: false },
    { id: 'defender', nameKey: 'chk_def', defaultName: 'Microsoft Defender Önbelleği', sub: 'ProgramData\\Defender', defaultChecked: false },
    { id: 'wer', nameKey: 'chk_wer', defaultName: 'Windows Hata Raporları', sub: 'ProgramData\\Windows\\WER', defaultChecked: false },
    { id: 'inet_cache', nameKey: 'chk_inet', defaultName: 'Geçici İnternet Dosyaları', sub: 'INetCache & WebCache', defaultChecked: false },
    { id: 'dx_cache', nameKey: 'chk_dx', defaultName: 'DirectX Shader Önbelleği', sub: 'D3DSCache / shader cache', defaultChecked: false },
    { id: 'recycle_bin', nameKey: 'chk_recycle_bin', defaultName: 'Geri Dönüşüm Kutusu', sub: 'C:\\$Recycle.Bin', defaultChecked: false }
  ];

  function formatCardBadge(bytes) {
    const b = bytes || 0;
    if (b >= 1024 * 1024 * 1024) {
      return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    }
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  }

  function isZeroDisplaySize(bytes) {
    return formatCardBadge(bytes) === '0.00 MB';
  }

  function applyCardEmptyState(id, bytes) {
    const cb = document.querySelector(`#clean-page-options input[type="checkbox"][value="${id}"]:not(.group-master-checkbox)`);
    if (!cb) return;
    const card = cb.closest('.clean-card');
    if (isZeroDisplaySize(bytes)) {
      cb.checked = false;
      cb.disabled = true;
      if (card) card.classList.add('clean-card-empty');
    } else {
      cb.disabled = false;
      if (card) card.classList.remove('clean-card-empty');
    }
  }

  function updateSystemGroupUI() {
    const items = document.querySelectorAll('.chk-system-item');
    const selectableItems = document.querySelectorAll('.chk-system-item:not(:disabled)');
    const checkedItems = document.querySelectorAll('.chk-system-item:checked:not(:disabled)');
    const chkGroupSystem = document.getElementById('chk-group-system');
    if (chkGroupSystem) {
      if (selectableItems.length === 0) {
        chkGroupSystem.checked = false;
        chkGroupSystem.indeterminate = false;
        chkGroupSystem.disabled = true;
      } else {
        chkGroupSystem.disabled = false;
        if (checkedItems.length === 0) {
          chkGroupSystem.checked = false;
          chkGroupSystem.indeterminate = false;
        } else if (checkedItems.length === selectableItems.length) {
          chkGroupSystem.checked = true;
          chkGroupSystem.indeterminate = false;
        } else {
          chkGroupSystem.checked = false;
          chkGroupSystem.indeterminate = true;
        }
      }
    }

    let selectedBytes = 0;
    let totalBytes = 0;
    items.forEach(cb => {
      const b = junkSizesData[cb.value] || 0;
      totalBytes += b;
      if (cb.checked) selectedBytes += b;
    });

    const badge = document.getElementById('size-group-system');
    if (badge) badge.innerText = `${formatByteSize(selectedBytes)} / ${formatByteSize(totalBytes)}`;
  }

  function updateAppsGroupUI() {
    const items = document.querySelectorAll('.chk-app-item');
    const selectableItems = document.querySelectorAll('.chk-app-item:not(:disabled)');
    const checkedItems = document.querySelectorAll('.chk-app-item:checked:not(:disabled)');
    const chkGroupApps = document.getElementById('chk-group-apps');
    if (chkGroupApps) {
      if (selectableItems.length === 0) {
        chkGroupApps.checked = false;
        chkGroupApps.indeterminate = false;
        chkGroupApps.disabled = true;
      } else {
        chkGroupApps.disabled = false;
        if (checkedItems.length === 0) {
          chkGroupApps.checked = false;
          chkGroupApps.indeterminate = false;
        } else if (checkedItems.length === selectableItems.length) {
          chkGroupApps.checked = true;
          chkGroupApps.indeterminate = false;
        } else {
          chkGroupApps.checked = false;
          chkGroupApps.indeterminate = true;
        }
      }
    }

    let selectedBytes = 0;
    let totalBytes = 0;
    items.forEach(cb => {
      const b = junkSizesData[cb.value] || 0;
      totalBytes += b;
      if (cb.checked) selectedBytes += b;
    });

    const badge = document.getElementById('size-group-apps');
    if (badge) badge.innerText = `${formatByteSize(selectedBytes)} / ${formatByteSize(totalBytes)}`;
  }

  function updateTotalSelectedSize() {
    const currentDictionary = getDictionary();
    const currentLang = getCurrentLang();
    let totalBytes = 0;
    let checkedCount = 0;
    document.querySelectorAll('#clean-page-options input[type="checkbox"]:checked:not(.group-master-checkbox)').forEach(cb => {
      checkedCount++;
      if (junkSizesData[cb.value]) totalBytes += junkSizesData[cb.value];
    });
    const span = document.getElementById('total-selected-size');
    const label = currentDictionary.clean_summary || (currentLang === 'en' ? 'To Be Cleaned' : 'Temizlenecek');
    if (span) span.innerText = `${formatByteSize(totalBytes)} ${label}`;

    const btnStartClean = document.getElementById('btn-start-clean');
    if (btnStartClean) {
      btnStartClean.disabled = (checkedCount === 0);
    }
  }

  function updateAllCleanSizes() {
    updateSystemGroupUI();
    updateAppsGroupUI();
    updateTotalSelectedSize();
  }

  function renderSystemCards(sizesMap = null) {
    const currentDictionary = getDictionary();
    const sysContainer = document.getElementById('system-clean-container');
    if (!sysContainer) return;

    sysContainer.innerHTML = '';
    systemItemsDef.forEach(item => {
      const label = document.createElement('label');
      label.className = 'clean-card';
      const name = (item.nameKey && currentDictionary[item.nameKey]) || item.defaultName;
      const hasSize = Boolean(sizesMap && sizesMap[item.id] !== undefined);
      const isEmpty = !hasSize || isZeroDisplaySize(sizesMap[item.id]);
      const badgeHtml = hasSize
        ? formatCardBadge(sizesMap[item.id])
        : '<i class="fa-solid fa-spinner fa-spin" style="opacity:0.7;"></i>';
      if (hasSize && isEmpty) label.classList.add('clean-card-empty');

      label.innerHTML = `
        <input type="checkbox" value="${item.id}" class="chk-system-item" ${!isEmpty && item.defaultChecked ? 'checked' : ''} ${isEmpty ? 'disabled' : ''}>
        <div style="flex-grow: 1; text-align: left;">
          <span style="font-weight: 600; font-size: 15px; color: var(--text-main);">${name}</span>
          <span style="display:block; font-size:11px; color:var(--text-muted); margin-top:3px;">${item.sub}</span>
        </div>
        <span class="size-badge" id="size-${item.id}" style="align-self: center;">${badgeHtml}</span>
      `;
      sysContainer.appendChild(label);
    });

    sysContainer.querySelectorAll('.chk-system-item').forEach(cb => {
      cb.addEventListener('change', updateAllCleanSizes);
    });
  }

  function renderAppCards(apps, withSizes = false) {
    const currentDictionary = getDictionary();
    const currentLang = getCurrentLang();
    const appsContainer = document.getElementById('apps-clean-container');
    if (!appsContainer) return;

    appsContainer.innerHTML = '';
    if (!apps || apps.length === 0) {
      const noAppsMsg = currentDictionary.clean_no_apps_found || 'Desteklenen tarayıcı uygulaması bulunamadı.';
      appsContainer.innerHTML = `<div style="color:var(--text-muted); font-size:14px; padding:12px; grid-column: 1 / -1; text-align:center;">${noAppsMsg}</div>`;
      return;
    }

    const subText = currentDictionary.clean_browser_sub || (currentLang === 'en' ? 'Browser cache and temporary files' : 'Tarayıcı önbellek ve geçici dosyaları');
    apps.forEach(app => {
      const label = document.createElement('label');
      label.className = 'clean-card';
      const name = (app.nameKey && currentDictionary[app.nameKey]) || app.defaultName;
      const hasSize = Boolean(withSizes && app.size !== undefined);
      const isEmpty = !hasSize || isZeroDisplaySize(app.size);
      const badgeHtml = hasSize
        ? formatCardBadge(app.size)
        : '<i class="fa-solid fa-spinner fa-spin" style="opacity:0.7;"></i>';
      if (hasSize && isEmpty) label.classList.add('clean-card-empty');

      label.innerHTML = `
        <input type="checkbox" value="${app.id}" class="chk-app-item" ${isEmpty ? 'disabled' : ''}>
        <div style="flex-grow: 1; text-align: left;">
          <span style="font-weight: 600; font-size: 15px; color: var(--text-main); display:flex; align-items:center; gap:8px;">
            <i class="${app.icon || 'fa-solid fa-globe'}" style="color: var(--primary);"></i> ${name}
          </span>
          <span style="display:block; font-size:11px; color:var(--text-muted); margin-top:3px;">${subText}</span>
        </div>
        <span class="size-badge" id="size-${app.id}" style="align-self: center;">${badgeHtml}</span>
      `;
      appsContainer.appendChild(label);
    });

    appsContainer.querySelectorAll('.chk-app-item').forEach(cb => {
      cb.addEventListener('change', updateAllCleanSizes);
    });
  }

  // Progressive streaming listener from backend
  if (window.electronAPI && window.electronAPI.onJunkSizeUpdate) {
    window.electronAPI.onJunkSizeUpdate((payload) => {
      if (!payload) return;
      if (payload.type === 'apps-init') {
        renderAppCards(payload.apps || [], false);
        updateAppsGroupUI();
      } else if (payload.type === 'item' && payload.id) {
        junkSizesData[payload.id] = payload.size || 0;
        const badgeEl = document.getElementById(`size-${payload.id}`);
        if (badgeEl) {
          badgeEl.textContent = formatCardBadge(payload.size || 0);
        }
        applyCardEmptyState(payload.id, payload.size || 0);
        updateAllCleanSizes();
      }
    });
  }

  const accSystem = document.getElementById('accordion-system');
  const accHeaderSystem = document.getElementById('accordion-header-system');
  const accApps = document.getElementById('accordion-apps');
  const accHeaderApps = document.getElementById('accordion-header-apps');

  if (accHeaderSystem) {
    accHeaderSystem.addEventListener('click', (e) => {
      if (e.target.closest('.group-master-checkbox')) return;
      accSystem.classList.toggle('open');
    });
  }

  if (accHeaderApps) {
    accHeaderApps.addEventListener('click', (e) => {
      if (e.target.closest('.group-master-checkbox')) return;
      accApps.classList.toggle('open');
    });
  }

  const chkGroupSystem = document.getElementById('chk-group-system');
  const chkGroupApps = document.getElementById('chk-group-apps');

  if (chkGroupSystem) {
    chkGroupSystem.addEventListener('change', () => {
      const isChecked = chkGroupSystem.checked;
      document.querySelectorAll('.chk-system-item:not(:disabled)').forEach(cb => {
        cb.checked = isChecked;
      });
      updateAllCleanSizes();
    });
  }

  if (chkGroupApps) {
    chkGroupApps.addEventListener('change', () => {
      const isChecked = chkGroupApps.checked;
      document.querySelectorAll('.chk-app-item:not(:disabled)').forEach(cb => {
        cb.checked = isChecked;
      });
      updateAllCleanSizes();
    });
  }

  async function loadJunkSizes(force = false) {
    const currentDictionary = getDictionary();
    const calculatingLabel = currentDictionary.clean_calculating || '...';

    junkSizesData = {};

    // Render all 13 system cards instantly (0ms) with per-card spinners
    renderSystemCards(null);

    const appsContainer = document.getElementById('apps-clean-container');
    if (appsContainer) {
      appsContainer.innerHTML = `
        <div style="color:var(--text-muted); font-size:14px; padding:16px; grid-column: 1 / -1; text-align:center;">
          <i class="fa-solid fa-spinner fa-spin" style="margin-right:8px;"></i> <span>${calculatingLabel}</span>
        </div>
      `;
    }

    const badgeSys = document.getElementById('size-group-system');
    if (badgeSys) badgeSys.innerText = calculatingLabel;
    const badgeApps = document.getElementById('size-group-apps');
    if (badgeApps) badgeApps.innerText = calculatingLabel;

    const chkSys = document.getElementById('chk-group-system');
    if (chkSys) {
      chkSys.checked = false;
      chkSys.indeterminate = false;
    }
    const chkApps = document.getElementById('chk-group-apps');
    if (chkApps) {
      chkApps.checked = false;
      chkApps.indeterminate = false;
    }

    const btnStartClean = document.getElementById('btn-start-clean');
    if (btnStartClean) {
      btnStartClean.disabled = true;
    }

    if (window.electronAPI) {
      const res = await window.electronAPI.getJunkSizes(force);
      if (res && res.success && res.sizes) {
        junkSizesData = { ...res.sizes };

        // If served from 25s cache, populate all cards & badges immediately
        if (res.fromCache) {
          renderSystemCards(res.sizes);
          renderAppCards(res.apps || [], true);
        } else {
          // Ensure every badge is synced to final value
          for (const [id, bytes] of Object.entries(res.sizes)) {
            const badgeEl = document.getElementById(`size-${id}`);
            if (badgeEl) badgeEl.textContent = formatCardBadge(bytes);
            applyCardEmptyState(id, bytes);
          }
        }
        updateAllCleanSizes();
      } else {
        if (appsContainer) {
          const noAppsMsg = currentDictionary.clean_no_apps_found || 'Desteklenen tarayıcı uygulaması bulunamadı.';
          appsContainer.innerHTML = `<div style="color:var(--text-muted); font-size:14px; padding:12px; grid-column: 1 / -1; text-align:center;">${noAppsMsg}</div>`;
        }
        junkSizesData = {};
        updateAllCleanSizes();
      }
    }
  }

  if (window.electronAPI && window.electronAPI.onCleanProgress) {
    window.electronAPI.onCleanProgress((val) => {
      if (progressFill) progressFill.style.width = val + '%';
      if (progressText) progressText.innerText = val + '%';
    });
  }

  document.getElementById('btn-start-clean')?.addEventListener('click', async () => {
    const checkboxes = document.querySelectorAll('#clean-page-options input[type="checkbox"]:not(.group-master-checkbox):checked');
    const targets = Array.from(checkboxes).map(c => c.value).filter(v => v && v !== 'on');
    if (targets.length === 0) return showToast('msg_no_selection', 'error');

    if (window.electronAPI) {
      cleanOptions.classList.add('hidden');
      cleanProgress.classList.remove('hidden');

      try {
        const res = await window.electronAPI.cleanJunk(targets);

        setTimeout(() => {
          cleanOptions.classList.remove('hidden');
          cleanProgress.classList.add('hidden');

          if (res.success) {
            const freedNum = parseFloat(res.freed) || 0;
            if (freedNum > 0) {
              showToast(res.message, 'success', res.freed);
              const history = safeJsonParse(localStorage.getItem('cleanHistory'), []);
              history.push({ date: new Date().toLocaleString(), mb: res.freed, targets, breakdown: res.breakdown || {} });
              localStorage.setItem('cleanHistory', JSON.stringify(history));
            } else {
              showToast('msg_clean_nothing_freed', 'info');
            }
            loadJunkSizes(true);
          } else {
            showToast(res.message, 'error', res.freed);
          }
        }, 700);
      } catch (err) {
        cleanOptions.classList.remove('hidden');
        cleanProgress.classList.add('hidden');
        showToast('Hata: ' + err.message, 'error');
      }
    } else {
      showToast('err_electron_api', 'error');
    }
  });
}
