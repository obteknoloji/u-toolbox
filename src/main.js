// main.js - Vanilla JS Logic for UI
import '@fontsource/outfit/300.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import '@fortawesome/fontawesome-free/css/all.min.css';

window.mainViewForwardStack = [];
const t = (key) => (window.appTranslations && window.appTranslations[key]) ? window.appTranslations[key] : key;
let currentDictionary = {};
let currentLang = localStorage.getItem('appLang') || (navigator.language.startsWith('tr') ? 'tr' : 'en');
window.currentLang = currentLang;

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

async function applyLang(lang) {
  try {
    const res = await fetch(`./locales/${lang}.json`);
    if (!res.ok) throw new Error("HTTP error " + res.status);
    const data = await res.json();
    window.appTranslations = data;
    currentDictionary = data;

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key && currentDictionary[key]) {
        // If element has spans (like buttons with icons), only update the text-bearing span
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

    // Update Main process dictionary for menus and native elements
    if (window.electronAPI) {
      window.electronAPI.updateTrayLabels(currentDictionary);
    }

    // Refresh dynamic texts that evaluate on state changes
    if (typeof window.refreshStats === 'function') window.refreshStats();
    if (typeof window.updateDnsCurrentDisplay === 'function') window.updateDnsCurrentDisplay();
  } catch (error) {
    console.error("Localization loading failed:", error);
  }
}
window.applyLang = applyLang;
window.applyTranslations = () => applyLang(currentLang);


document.addEventListener('DOMContentLoaded', () => {
  // Navigation Logic
  const navLinks = document.querySelectorAll('.nav-links li');
  const views = document.querySelectorAll('.view');

  navLinks.forEach(link => {
    link.addEventListener('click', () => {
      window.mainViewForwardStack = [];
      // Remove active class from all links
      navLinks.forEach(l => l.classList.remove('active'));
      // Add active class to clicked link
      link.classList.add('active');

      // Hide all views
      views.forEach(view => {
        view.classList.remove('active');
      });
      document.querySelectorAll('.sub-view').forEach(sv => sv.classList.remove('active-sub'));
      viewStack = [];
      forwardStack = [];

      // Show target view
      const targetId = link.getAttribute('data-target');
      document.getElementById(targetId).classList.add('active');
    });
  });

  const aboutBtn = document.getElementById('about-btn');
  if (aboutBtn) {
    aboutBtn.addEventListener('click', () => {
      navLinks.forEach(l => l.classList.remove('active'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.querySelectorAll('.sub-view').forEach(sv => sv.classList.remove('active-sub'));
      viewStack = [];
      forwardStack = [];
      const aboutView = document.getElementById('about');
      if (aboutView) aboutView.classList.add('active');
    });
  }



  // Helper for translating with placeholders (like {0})
  function getT(key, ...args) {
    let text = currentDictionary[key] || key;
    args.forEach((arg, i) => {
      text = text.replace(`{${i}}`, arg);
    });
    return text;
  }

  // Example Toast Notification
  function showToast(message, type = 'info', ...args) {
    const toastContainer = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';

    let icon = '<i class="fa-solid fa-circle-info"></i>';
    if (type === 'success') icon = '<i class="fa-solid fa-circle-check"></i>';
    else if (type === 'error') icon = '<i class="fa-solid fa-circle-xmark"></i>';
    else if (type === 'warning') icon = '<i class="fa-solid fa-triangle-exclamation"></i>';

    // Translate and replace placeholders
    let translatedMsg = getT(message, ...args);

    toast.innerHTML = `<span>${icon}</span> <span>${escapeHtml(translatedMsg)}</span>`;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
  window.showToast = showToast;

  // --- Dashboard Logic ---
  if (window.electronAPI) {
    window.electronAPI.getSystemInfo().then(info => {
      document.getElementById('os-version').innerText = info.osVersion;
      
      const { days, hours, minutes } = info.uptimeRaw;
      let uptimeStr = '';
      if (days > 0) uptimeStr += `${days} ${currentDictionary.unit_day || 'Day'}, `;
      uptimeStr += `${hours} ${currentDictionary.unit_hour || 'Hour'}, ${minutes} ${currentDictionary.unit_min || 'Min'}`;
      
      document.getElementById('system-uptime').innerText = uptimeStr;

      const hwContainer = document.getElementById('hw-cards-container');
      const refreshBtn = document.getElementById('btn-refresh-hw');

      if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
          refreshBtn.style.transform = 'rotate(180deg)';
          setTimeout(() => refreshBtn.style.transform = 'rotate(0deg)', 300);
          loadHardwareCards(true);
        });
      }

      if (hwContainer) loadHardwareCards(false);

      function loadHardwareCards(forceReload) {
        const t = window.appTranslations || {};
        const getLbl = (k, f) => t[k] ? t[k] : f;

        const cached = localStorage.getItem('hwCache');
        let needsRefresh = forceReload || !cached;

        // Auto-refresh if cache is from an old version (missing new capacity keys)
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            if (parsed.totalRamGB === undefined) {
              needsRefresh = true;
            }
          } catch (e) {
            needsRefresh = true;
          }
        }

        if (needsRefresh) {
          hwContainer.innerHTML = `
                    <div id="hw-loading" style="color: var(--text-muted); font-size: 14px; display: flex; align-items: center; gap: 8px;">
                       <div class="spinner" style="width: 16px; height: 16px; border: 2px solid var(--primary); border-top-color: transparent; border-radius: 50%;"></div>
                       <span data-i18n="hw_loading">${getLbl('hw_loading', '...')}</span>
                    </div>
                  `;

          const executeHwFetch = () => {
            window.electronAPI.getHardwareInfo().then(hw => {
              localStorage.setItem('hwCache', JSON.stringify(hw));
              renderHwHTML(hw, getLbl);
            }).catch(e => console.error("HW fetch fail", e));
          };

          if (!forceReload) {
            // Defer initial WMI query slightly so window compositing and DWM settle smoothly
            setTimeout(executeHwFetch, 350);
          } else {
            executeHwFetch();
          }
        } else {
          renderHwHTML(JSON.parse(cached), getLbl);
        }
      }

      function renderHwHTML(hardware, getLbl) {
        const safeMb = escapeHtml(hardware.mb || getLbl('msg_hw_unknown', 'Unknown'));
        const safeCpu = escapeHtml(hardware.cpu || getLbl('msg_hw_unknown', 'Unknown'));
        const safeRam = escapeHtml(hardware.ram || getLbl('msg_hw_unknown', 'Unknown'));
        let html = `
                <div class="hw-card">
                  <div class="hw-icon"><i class="fa-solid fa-network-wired"></i></div>
                  <div class="hw-details">
                    <span class="hw-label" data-i18n="dash_hw_mb">${getLbl('dash_hw_mb', 'Motherboard')}</span>
                    <span class="hw-value" title="${safeMb}">${safeMb}</span>
                  </div>
                </div>
                <div class="hw-card">
                  <div class="hw-icon"><i class="fa-solid fa-microchip"></i></div>
                  <div class="hw-details">
                    <span class="hw-label" data-i18n="dash_hw_cpu">${getLbl('dash_hw_cpu', 'Processor')}</span>
                    <span class="hw-value" title="${safeCpu}">${safeCpu}</span>
                  </div>
                </div>
              `;

        if (hardware.gpus) {
          hardware.gpus.forEach(gpu => {
            const safeGpu = escapeHtml(gpu.name || getLbl('msg_hw_unknown', 'Unknown'));
            html += `
                <div class="hw-card">
                  <div class="hw-icon"><i class="fa-solid fa-gamepad"></i></div>
                  ${gpu.vramGB && gpu.vramGB > 0 ? `<div class="hw-badge">${gpu.vramGB} GB</div>` : ''}
                  <div class="hw-details">
                    <span class="hw-label" data-i18n="dash_hw_gpu">${getLbl('dash_hw_gpu', 'Graphics')}</span>
                    <span class="hw-value" title="${safeGpu}">${safeGpu}</span>
                  </div>
                </div>
            `;
          });
        }

        html += `
                <div class="hw-card">
                  <div class="hw-icon"><i class="fa-solid fa-memory"></i></div>
                  ${hardware.totalRamGB ? `<div class="hw-badge">${hardware.totalRamGB} GB</div>` : ''}
                  <div class="hw-details">
                    <span class="hw-label" data-i18n="dash_hw_ram">${getLbl('dash_hw_ram', 'Memory')}</span>
                    <span class="hw-value" title="${safeRam}">
                      ${safeRam} 
                      ${hardware.ramSlots ? `<span style="font-size:0.9em; opacity:0.8;">(<span id="hw-ram-slots">${hardware.ramSlots}</span> <span data-i18n="dash_slot">${getLbl('dash_slot', 'Slot')}</span>)</span>` : ''}
                    </span>
                  </div>
                </div>
              `;

        if (hardware.disks) {
          hardware.disks.forEach(disk => {
            html += `
                      <div class="hw-card" style="border-left: 3px solid var(--primary);">
                        <div class="hw-icon"><i class="fa-solid fa-hard-drive"></i></div>
                        <div class="hw-badge">${disk.sizeGB} GB</div>
                        <div class="hw-details">
                          <span class="hw-label"><span data-i18n="dash_hw_disk">${getLbl('dash_hw_disk', 'Storage')}</span> (${disk.type === 'HD' ? 'HDD' : disk.type})</span>
                          <span class="hw-value" title="${disk.name || getLbl('msg_hw_unknown', 'Unknown')}">${disk.name || getLbl('msg_hw_unknown', 'Unknown')}</span>
                        </div>
                      </div>
                    `;
          });
        }
        hwContainer.innerHTML = html;

        if (window.appTranslations) {
          hwContainer.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (window.appTranslations[key]) el.innerHTML = window.appTranslations[key];
          });
        }
      }
    }).catch(e => console.error(e));

    let uptimeTick = 0;
    const dashboardView = document.getElementById('dashboard');
    const ramCleanSubView = document.getElementById('subview-ram-clean');
    const systemUptimeEl = document.getElementById('system-uptime');
    const ramGaugeFillEl = document.getElementById('ram-gauge-fill');
    const ramGaugeValEl = document.getElementById('ram-gauge-value');
    const ramCardStandbyEl = document.getElementById('ram-card-standby');
    const ramCardTotalEl = document.getElementById('ram-card-total');

    async function refreshStats() {
      const isDashboardVisible = dashboardView && dashboardView.classList.contains('active');
      const isRamViewVisible = ramCleanSubView && ramCleanSubView.classList.contains('active-sub');

      // Eğer ne Sistem Özeti ne de RAM sayfası açıksa, arka planı hiç yorma!
      if (!isDashboardVisible && !isRamViewVisible) {
        return;
      }

      try {
        const stats = await window.electronAPI.getUsageStats();

        if (isDashboardVisible) {
          // 60 saniyede bir (12 * 5sn) veya ilk açılışta güncelle
          if (stats.uptimeRaw && (uptimeTick === 0 || uptimeTick % 12 === 0)) {
            const { days, hours, minutes } = stats.uptimeRaw;
            let uptimeStr = '';
            if (days > 0) uptimeStr += `${days} ${currentDictionary.unit_day || 'Day'}, `;
            uptimeStr += `${hours} ${currentDictionary.unit_hour || 'Hour'}, ${minutes} ${currentDictionary.unit_min || 'Min'}`;
            if (systemUptimeEl && systemUptimeEl.innerText !== uptimeStr) {
               systemUptimeEl.innerText = uptimeStr;
            }
          }
        }

        if (isRamViewVisible) {
          // RAM Viz Updates
          if (ramGaugeFillEl && ramGaugeValEl) {
            const pct = parseInt(stats.ramUsage) || 0;
            const newText = `${pct}%`;
            if (ramGaugeValEl.innerText !== newText) {
              ramGaugeValEl.innerText = newText;
              const offset = 628 - (628 * pct) / 100;
              ramGaugeFillEl.style.strokeDashoffset = offset;
            }
          }
          if (ramCardStandbyEl) {
            const standbyText = stats.usedGB ? `${stats.ramUsage} (${stats.usedGB} GB)` : stats.ramUsage;
            if (ramCardStandbyEl.innerText !== standbyText) {
              ramCardStandbyEl.innerText = standbyText;
            }
          }
          if (ramCardTotalEl && stats.hardware && ramCardTotalEl.innerText !== String(stats.hardware.ram)) ramCardTotalEl.innerText = stats.hardware.ram;
        }

        uptimeTick++;
      } catch (e) { }
    }
    window.refreshStats = refreshStats;
    
    // Switch olaylarında anında güncellenmesi için event listener ekle
    document.querySelectorAll('.nav-links li').forEach(link => {
      link.addEventListener('click', () => {
        if (link.getAttribute('data-target') === 'dashboard') {
          uptimeTick = 0; // Dashboard'a dönünce anında güncelle
          refreshStats();
        }
      });
    });
    
    refreshStats();
    setInterval(() => {
      refreshStats();
    }, 5000);

  } else {
    document.getElementById('os-version').innerText = 'Windows 11 (Mock)';
    document.getElementById('system-uptime').innerText = '2 Gün, 4 Saat';
  }

  // --- Settings Logic ---
  const themeToggle = document.getElementById('theme-toggle');
  const trayToggle = document.getElementById('tray-toggle');
  const langSelect = document.getElementById('lang-select');

  // Load Preferences
  const isDark = localStorage.getItem('theme') !== 'light';
  themeToggle.checked = isDark;
  if (!isDark) document.body.classList.add('light-theme');

  const isTray = localStorage.getItem('minimizeToTray') === 'true';
  trayToggle.checked = isTray;
  if (window.electronAPI) window.electronAPI.setTraySetting(isTray);

  langSelect.value = currentLang;
  applyLang(currentLang);

  // Settings Events
  themeToggle.addEventListener('change', (e) => {
    if (e.target.checked) {
      document.body.classList.remove('light-theme');
      localStorage.setItem('theme', 'dark');
    } else {
      document.body.classList.add('light-theme');
      localStorage.setItem('theme', 'light');
    }
  });

  trayToggle.addEventListener('change', (e) => {
    const val = e.target.checked;
    localStorage.setItem('minimizeToTray', val);
    if (window.electronAPI) window.electronAPI.setTraySetting(val);
  });

  langSelect.addEventListener('change', (e) => {
    applyLang(e.target.value);
  });

  // --- Cleaner Sub-View & History Logic ---
  const btnCleanCard = document.getElementById('btn-open-clean');
  const btnCleanHistory = document.getElementById('btn-clean-history');

  const subViewJunk = document.getElementById('subview-clean-junk');
  const subViewHistory = document.getElementById('subview-history');
  const subViewRam = document.getElementById('subview-ram-clean');
  const subViewAutoRam = document.getElementById('subview-auto-ram');

  const cleanOptions = document.getElementById('clean-page-options');
  const cleanProgress = document.getElementById('clean-page-progress');
  const progressFill = document.getElementById('clean-progress-fill');
  const progressText = document.getElementById('clean-progress-text');

  let viewStack = [];
  let forwardStack = [];

  function openSub(el) {
    if (!viewStack.includes(el)) {
      viewStack.push(el);
      forwardStack = [];
    }
    el.classList.add('active-sub');
  }

  function closeSub(el) {
    el.classList.remove('active-sub');
    if (viewStack[viewStack.length - 1] === el) {
      forwardStack.push(viewStack.pop());
    }

    // Reset specific states
    if (el === subViewJunk) {
      cleanOptions.classList.remove('hidden');
      cleanProgress.classList.add('hidden');
      progressFill.style.width = '0%';
      progressText.innerText = '0%';
    }
  }

  // Bind Mouse Forward / Back triggers
  window.addEventListener('mouseup', (e) => {
    if (e.button === 3) {
      if (viewStack.length > 0) {
        const topView = viewStack[viewStack.length - 1];
        closeSub(topView);
      } else {
        const svTweaks = document.getElementById('subview-tweaks');
        const svShutdown = document.getElementById('subview-shutdown');
        const svDesktop = document.getElementById('subview-desktop-layouts');
        if (svTweaks && svTweaks.classList.contains('active')) {
          const btn = document.getElementById('btn-back-tweaks');
          if (btn) btn.click();
        } else if (svShutdown && svShutdown.classList.contains('active')) {
          const btn = document.getElementById('btn-back-shutdown');
          if (btn) btn.click();
        } else if (svDesktop && svDesktop.classList.contains('active')) {
          const btn = document.getElementById('btn-back-desktop-layout');
          if (btn) btn.click();
        }
      }
    } else if (e.button === 4) {
      if (forwardStack.length > 0) {
        const nextView = forwardStack.pop();
        viewStack.push(nextView);
        nextView.classList.add('active-sub');
      } else if (window.mainViewForwardStack && window.mainViewForwardStack.length > 0) {
        const btn = window.mainViewForwardStack.pop();
        if (btn) btn.click();
      }
    }
  });

  window.addEventListener('app-command', (e) => {
    if (e.cmd === 'browser-backward') {
      if (viewStack.length > 0) {
        const topView = viewStack[viewStack.length - 1];
        closeSub(topView);
      } else {
        const svTweaks = document.getElementById('subview-tweaks');
        const svShutdown = document.getElementById('subview-shutdown');
        const svDesktop = document.getElementById('subview-desktop-layouts');
        if (svTweaks && svTweaks.classList.contains('active')) {
          const btn = document.getElementById('btn-back-tweaks');
          if (btn) btn.click();
        } else if (svShutdown && svShutdown.classList.contains('active')) {
          const btn = document.getElementById('btn-back-shutdown');
          if (btn) btn.click();
        } else if (svDesktop && svDesktop.classList.contains('active')) {
          const btn = document.getElementById('btn-back-desktop-layout');
          if (btn) btn.click();
        }
      }
    } else if (e.cmd === 'browser-forward') {
      if (forwardStack.length > 0) {
        const nextView = forwardStack.pop();
        viewStack.push(nextView);
        nextView.classList.add('active-sub');
      } else if (window.mainViewForwardStack && window.mainViewForwardStack.length > 0) {
        const btn = window.mainViewForwardStack.pop();
        if (btn) btn.click();
      }
    }
  });

  // Sub-View Routing Ties
  btnCleanCard.addEventListener('click', () => {
    openSub(subViewJunk);
    loadJunkSizes();
  });

  btnCleanHistory.addEventListener('click', () => {
    renderHistory();
    openSub(subViewHistory);
  });

  document.getElementById('btn-page-history').addEventListener('click', () => {
    renderHistory();
    openSub(subViewHistory);
  });

  document.getElementById('btn-back-clean').addEventListener('click', () => closeSub(subViewJunk));
  document.getElementById('btn-back-history').addEventListener('click', () => closeSub(subViewHistory));
  document.getElementById('btn-back-ram').addEventListener('click', () => closeSub(subViewRam));
  document.getElementById('btn-ram-done').addEventListener('click', () => {
    document.getElementById('ram-page-result').classList.add('hidden');
    document.getElementById('ram-page-options').classList.remove('hidden');
    refreshStats();
  });

  document.getElementById('btn-clear-history').addEventListener('click', () => {
    localStorage.removeItem('cleanHistory');
    renderHistory();
    showToast('msg_history_cleared', 'success');
  });

  function renderHistory() {
    const historyStr = localStorage.getItem('cleanHistory');
    const listDiv = document.getElementById('history-list');
    const emptyDiv = document.getElementById('history-empty');
    const btnClear = document.getElementById('btn-clear-history');
    listDiv.innerHTML = '';
    if (!historyStr) {
      listDiv.classList.add('hidden');
      emptyDiv.classList.remove('hidden');
      if (btnClear) btnClear.disabled = true;
      return;
    }
    const history = safeJsonParse(historyStr, []);
    if (history.length === 0) {
      listDiv.classList.add('hidden');
      emptyDiv.classList.remove('hidden');
      if (btnClear) btnClear.disabled = true;
      return;
    }
    if (btnClear) btnClear.disabled = false;
    listDiv.classList.remove('hidden');
    emptyDiv.classList.add('hidden');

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
      win_update: currentLang === 'en' ? 'Windows Update Cache' : 'Windows Gncelleme nbellei',
      prefetch: currentLang === 'en' ? 'Prefetch Traces' : 'Prefetch zleri',
      win_logs: currentLang === 'en' ? 'Windows Log Files' : 'Windows Gnlk Dosyalar',
      delivery_opt: currentLang === 'en' ? 'Delivery Optimization' : 'Teslim yiletirme Dosyalar',
      minidumps: currentLang === 'en' ? 'Minidump Crash Files' : 'Minidump Hata Dkmleri',
      thumb_cache: currentLang === 'en' ? 'Thumbnail Cache' : 'Kk Resim nbellei',
      defender: currentLang === 'en' ? 'Defender Scan Cache' : 'Defender Virs nbellei',
      wer: currentLang === 'en' ? 'Windows Error Reports' : 'Windows Hata Raporlar',
      inet_cache: currentLang === 'en' ? 'Temporary Internet Files' : 'Geçici İnternet Dosyaları',
      dx_cache: currentLang === 'en' ? 'DirectX Shader Cache' : 'DirectX Glgelendirici nbellei',
      recycle_bin: currentLang === 'en' ? 'Recycle Bin' : 'Geri Dnm Kutusu',
      app_brave: 'Brave nbellek',
      app_chrome: 'Chrome nbellek',
      app_edge: 'Edge nbellek',
      app_opera: 'Opera nbellek',
      app_opera_gx: 'Opera GX nbellek',
      app_firefox: 'Firefox nbellek',
      app_vivaldi: 'Vivaldi nbellek',
      app_yandex: 'Yandex nbellek'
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

      const chipsHtml = (item.targets || []).map(t => {
        const locKey = targetKeyMap[t];
        const name = (locKey && currentDictionary[locKey]) || fallbackNames[t] || t;
        return `<span class="history-chip">${name}</span>`;
      }).join('');

      div.innerHTML = `
        <div class="history-card-header">
          <div class="history-card-date">
            <i class="fa-regular fa-clock"></i>
            <span>${item.date}</span>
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
    { id: 'win_update', nameKey: 'chk_upd', defaultName: 'Windows Gncelleme nbellei', sub: 'C:\\Windows\\SoftwareDistribution\\Download', defaultChecked: false },
    { id: 'prefetch', nameKey: 'chk_pref', defaultName: 'Prefetch zleri', sub: 'C:\\Windows\\Prefetch', defaultChecked: false },
    { id: 'win_logs', nameKey: 'chk_logs', defaultName: 'Windows Gnlk Dosyalar', sub: 'C:\\Windows\\Logs & Panther', defaultChecked: false },
    { id: 'delivery_opt', nameKey: 'chk_opt', defaultName: 'Teslim yiletirme Dosyalar', sub: 'SoftwareDistribution\\DeliveryOptimization', defaultChecked: false },
    { id: 'minidumps', nameKey: 'chk_minidump', defaultName: 'Mini Dkm Dosyalar', sub: 'Minidump & CrashDumps', defaultChecked: false },
    { id: 'thumb_cache', nameKey: 'chk_thumb', defaultName: 'Kk Resim nbellei', sub: '%LOCALAPPDATA%\\Explorer', defaultChecked: false },
    { id: 'defender', nameKey: 'chk_def', defaultName: 'Microsoft Defender nbellei', sub: 'ProgramData\\Defender', defaultChecked: false },
    { id: 'wer', nameKey: 'chk_wer', defaultName: 'Windows Hata Raporlar', sub: 'ProgramData\\Windows\\WER', defaultChecked: false },
    { id: 'inet_cache', nameKey: 'chk_inet', defaultName: 'Geçici İnternet Dosyaları', sub: 'INetCache & WebCache', defaultChecked: false },
    { id: 'dx_cache', nameKey: 'chk_dx', defaultName: 'DirectX Shader nbellei', sub: 'D3DSCache / shader cache', defaultChecked: false },
    { id: 'recycle_bin', nameKey: 'chk_recycle_bin', defaultName: 'Geri Dnm Kutusu', sub: 'C:\\$Recycle.Bin', defaultChecked: false }
  ];

  function formatByteSize(bytes) {
    if (!bytes || bytes <= 0) return '0.00 MB';
    if (bytes >= 1024 * 1024 * 1024) {
      return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
    }
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function updateSystemGroupUI() {
    const items = document.querySelectorAll('.chk-system-item');
    const checkedItems = document.querySelectorAll('.chk-system-item:checked');
    const chkGroupSystem = document.getElementById('chk-group-system');
    if (chkGroupSystem) {
      if (items.length === 0 || checkedItems.length === 0) {
        chkGroupSystem.checked = false;
        chkGroupSystem.indeterminate = false;
      } else if (checkedItems.length === items.length) {
        chkGroupSystem.checked = true;
        chkGroupSystem.indeterminate = false;
      } else {
        chkGroupSystem.checked = false;
        chkGroupSystem.indeterminate = true;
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
    const checkedItems = document.querySelectorAll('.chk-app-item:checked');
    const chkGroupApps = document.getElementById('chk-group-apps');
    if (chkGroupApps) {
      if (items.length === 0 || checkedItems.length === 0) {
        chkGroupApps.checked = false;
        chkGroupApps.indeterminate = false;
      } else if (checkedItems.length === items.length) {
        chkGroupApps.checked = true;
        chkGroupApps.indeterminate = false;
      } else {
        chkGroupApps.checked = false;
        chkGroupApps.indeterminate = true;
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

  // Accordion Expand / Collapse Listeners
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

  // Master Checkbox Listeners
  const chkGroupSystem = document.getElementById('chk-group-system');
  const chkGroupApps = document.getElementById('chk-group-apps');

  if (chkGroupSystem) {
    chkGroupSystem.addEventListener('change', () => {
      const isChecked = chkGroupSystem.checked;
      document.querySelectorAll('.chk-system-item').forEach(cb => {
        cb.checked = isChecked;
      });
      updateAllCleanSizes();
    });
  }

  if (chkGroupApps) {
    chkGroupApps.addEventListener('change', () => {
      const isChecked = chkGroupApps.checked;
      document.querySelectorAll('.chk-app-item').forEach(cb => {
        cb.checked = isChecked;
      });
      updateAllCleanSizes();
    });
  }

  async function loadJunkSizes() {
    const calculatingLabel = currentDictionary.clean_calculating || '...';

    const sysContainer = document.getElementById('system-clean-container');
    if (sysContainer) {
      sysContainer.innerHTML = `
        <div style="color:var(--text-muted); font-size:14px; padding:16px; grid-column: 1 / -1; text-align:center;">
          <i class="fa-solid fa-spinner fa-spin" style="margin-right:8px;"></i> <span>${calculatingLabel}</span>
        </div>
      `;
    }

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
      const res = await window.electronAPI.getJunkSizes();
      if (res && res.success && res.sizes) {
        junkSizesData = res.sizes;

        // Render System Items dynamically
        if (sysContainer) {
          sysContainer.innerHTML = '';
          systemItemsDef.forEach(item => {
            const label = document.createElement('label');
            label.className = 'clean-card';
            const name = (item.nameKey && currentDictionary[item.nameKey]) || item.defaultName;
            const bytes = res.sizes[item.id] || 0;
            const mb = (bytes / (1024 * 1024)).toFixed(2);
            const sizeStr = bytes >= 1024 * 1024 * 1024 ? `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB` : `${mb} MB`;

            label.innerHTML = `
              <input type="checkbox" value="${item.id}" class="chk-system-item" ${item.defaultChecked ? 'checked' : ''}>
              <div style="flex-grow: 1; text-align: left;">
                <span style="font-weight: 600; font-size: 15px; color: var(--text-main);">${name}</span>
                <span style="display:block; font-size:11px; color:var(--text-muted); margin-top:3px;">${item.sub}</span>
              </div>
              <span class="size-badge" id="size-${item.id}" style="align-self: center;">${sizeStr}</span>
            `;
            sysContainer.appendChild(label);
          });

          sysContainer.querySelectorAll('.chk-system-item').forEach(cb => {
            cb.addEventListener('change', updateAllCleanSizes);
          });
        }

        // Render App Items dynamically
        if (appsContainer) {
          appsContainer.innerHTML = '';
          const detectedApps = res.apps || [];
          if (detectedApps.length === 0) {
            const noAppsMsg = currentDictionary.clean_no_apps_found || 'Desteklenen tarayıcı uygulaması bulunamadı.';
            appsContainer.innerHTML = `<div style="color:var(--text-muted); font-size:14px; padding:12px; grid-column: 1 / -1; text-align:center;">${noAppsMsg}</div>`;
          } else {
            const subText = currentDictionary.clean_browser_sub || (currentLang === 'en' ? 'Browser cache and temporary files' : 'Tarayıcı önbellek ve geçici dosyaları');
            detectedApps.forEach(app => {
              const label = document.createElement('label');
              label.className = 'clean-card';
              const name = (app.nameKey && currentDictionary[app.nameKey]) || app.defaultName;
              const mb = (app.size / (1024 * 1024)).toFixed(2);
              const sizeStr = app.size >= 1024 * 1024 * 1024 ? `${(app.size / (1024 * 1024 * 1024)).toFixed(2)} GB` : `${mb} MB`;
              
              label.innerHTML = `
                <input type="checkbox" value="${app.id}" class="chk-app-item">
                <div style="flex-grow: 1; text-align: left;">
                  <span style="font-weight: 600; font-size: 15px; color: var(--text-main); display:flex; align-items:center; gap:8px;">
                    <i class="${app.icon || 'fa-solid fa-globe'}" style="color: var(--primary);"></i> ${name}
                  </span>
                  <span style="display:block; font-size:11px; color:var(--text-muted); margin-top:3px;">${subText}</span>
                </div>
                <span class="size-badge" id="size-${app.id}" style="align-self: center;">${sizeStr}</span>
              `;
              appsContainer.appendChild(label);
            });

            appsContainer.querySelectorAll('.chk-app-item').forEach(cb => {
              cb.addEventListener('change', updateAllCleanSizes);
            });
          }
        }

        updateAllCleanSizes();
      } else {
        if (sysContainer) {
          sysContainer.innerHTML = '<div style="color:var(--text-muted); font-size:14px; padding:12px; grid-column: 1 / -1; text-align:center;">Hata oluştu.</div>';
        }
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
      progressFill.style.width = val + '%';
      progressText.innerText = val + '%';
    });
  }

  document.getElementById('btn-start-clean').addEventListener('click', async () => {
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

          showToast(res.message, res.success ? 'success' : 'error', res.freed);
          if (res.success) {
            const history = safeJsonParse(localStorage.getItem('cleanHistory'), []);
            history.push({ date: new Date().toLocaleString(), mb: res.freed, targets });
            localStorage.setItem('cleanHistory', JSON.stringify(history));
            
            // Refresh sizes in the UI
            loadJunkSizes();
          }
        }, 700);
      } catch (err) {
        cleanOptions.classList.remove('hidden');
        cleanProgress.classList.add('hidden');
        showToast('Hata: ' + err.message, 'error');
      }
    } else {
      showToast('Electron API bulunamadı.', 'error');
    }
  });

  // --- Buttons Events ---


  // Initial privacy tweaks sync
  async function syncPrivacyTweaks() {
    if (!window.electronAPI) return;
    
    const tweaks = {
      'sec-tweak-telemetry': 'tweak-telemetry',
      'sec-tweak-location': 'tweak-location',
      'sec-tweak-activity': 'tweak-activity',
      'sec-tweak-ndu': 'tweak-disable-ndu',
      'sec-tweak-copilot': 'tweak-copilot-recall',
      'sec-tweak-typing': 'tweak-typing-telemetry',
      'sec-tweak-adv-id': 'tweak-advertising-id',
      'sec-tweak-wersvc': 'tweak-error-reporting',
      'perf-tweak-ultimate-power': 'tweak-ultimate-power',
      'perf-tweak-hibernate': 'tweak-hibernate',
      'perf-tweak-hags': 'tweak-hags',
      'perf-tweak-trim': 'tweak-trim'
    };

    const tweakIds = Object.values(tweaks);
    const statuses = await window.electronAPI.getAllTweakStatuses(tweakIds);

    for (const [uiId, tweakId] of Object.entries(tweaks)) {
      const el = document.getElementById(uiId);
      if (el) {
        const isEnabled = statuses[tweakId] || false;
        el.checked = isEnabled;
        
        el.addEventListener('change', async (e) => {
          const state = e.target.checked;
          const res = await window.electronAPI.applyTweak(tweakId, state);
          showToast(res.message, res.success ? 'success' : 'error');
          if (!res.success) {
            e.target.checked = !state;
          }
        });
      }
    }
  }

  async function syncAdvancedTweaks() {
    if (!window.electronAPI) return;
    const tweakIds = [
      'tweak-disable-nagle', 'tweak-disable-network-throttle',
      'tweak-system-responsiveness', 'tweak-disable-gamedvr',
      'tweak-classic-context', 'tweak-remove-bing', 'tweak-show-hidden',
      'tweak-verbose-status', 'tweak-disable-lock-screen'
    ];
    const statuses = await window.electronAPI.getAllTweakStatuses(tweakIds);
    for (const tId of tweakIds) {
      const isEnabled = statuses[tId] || false;
      const checkbox = document.getElementById(tId);
      if (checkbox) {
        checkbox.checked = isEnabled;
      }
    }
  }

  syncPrivacyTweaks();
  syncAdvancedTweaks();

  // --- Auto RAM Manager Logic ---
  const btnAutoRamSettings = document.getElementById('btn-auto-ram-settings');
  if (btnAutoRamSettings) {
    btnAutoRamSettings.addEventListener('click', () => openSub(subViewAutoRam));
  }
  const btnBackAutoRam = document.getElementById('btn-back-auto-ram');
  if (btnBackAutoRam) {
    btnBackAutoRam.addEventListener('click', () => closeSub(subViewAutoRam));
  }

  const chkAutoRamPercent = document.getElementById('auto-ram-percent-chk');
  const valAutoRamPercent = document.getElementById('auto-ram-percent-val');
  const chkAutoRamTimer = document.getElementById('auto-ram-timer-chk');
  const valAutoRamTimer = document.getElementById('auto-ram-timer-val');
  const unitAutoRamTimer = document.getElementById('auto-ram-timer-unit');
  const chkAutoRamNotify = document.getElementById('auto-ram-notify-chk');

  let autoRamInterval = null;
  let autoRamTimerInterval = null;
  let isCleaningRam = false;

  function loadAutoRamSettings() {
    if (chkAutoRamPercent) chkAutoRamPercent.checked = localStorage.getItem('autoRamPercentEnabled') === 'true';
    if (valAutoRamPercent) {
      const savedPct = parseInt(localStorage.getItem('autoRamPercentValue'), 10);
      valAutoRamPercent.value = String(Number.isFinite(savedPct) ? Math.max(50, Math.min(99, savedPct)) : 85);
    }
    
    if (chkAutoRamTimer) chkAutoRamTimer.checked = localStorage.getItem('autoRamTimerEnabled') === 'true';
    if (valAutoRamTimer) {
      const savedTimer = parseInt(localStorage.getItem('autoRamTimerValue'), 10);
      valAutoRamTimer.value = String(Number.isFinite(savedTimer) ? Math.max(1, Math.min(999, savedTimer)) : 30);
    }
    if (unitAutoRamTimer) unitAutoRamTimer.value = localStorage.getItem('autoRamTimerUnit') || 'min';

    if (chkAutoRamNotify) chkAutoRamNotify.checked = localStorage.getItem('autoRamNotifyEnabled') === 'true';
  }

  function saveAutoRamSettings() {
    if (chkAutoRamPercent) localStorage.setItem('autoRamPercentEnabled', chkAutoRamPercent.checked);
    if (valAutoRamPercent) {
      const pct = Math.max(50, Math.min(99, parseInt(valAutoRamPercent.value, 10) || 85));
      valAutoRamPercent.value = String(pct);
      localStorage.setItem('autoRamPercentValue', String(pct));
    }
    
    if (chkAutoRamTimer) localStorage.setItem('autoRamTimerEnabled', chkAutoRamTimer.checked);
    if (valAutoRamTimer) {
      const tVal = Math.max(1, Math.min(999, parseInt(valAutoRamTimer.value, 10) || 1));
      valAutoRamTimer.value = String(tVal);
      localStorage.setItem('autoRamTimerValue', String(tVal));
    }
    if (unitAutoRamTimer) localStorage.setItem('autoRamTimerUnit', unitAutoRamTimer.value);

    if (chkAutoRamNotify) localStorage.setItem('autoRamNotifyEnabled', chkAutoRamNotify.checked);
    
    startAutoRamWatchdog();
  }

  [valAutoRamPercent, valAutoRamTimer].forEach(inputEl => {
    if (!inputEl) return;
    inputEl.addEventListener('keydown', (e) => {
      if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
        e.preventDefault();
      }
    });
    inputEl.addEventListener('blur', saveAutoRamSettings);
  });

  [chkAutoRamPercent, valAutoRamPercent, chkAutoRamTimer, valAutoRamTimer, unitAutoRamTimer, chkAutoRamNotify].forEach(el => {
    if (el) el.addEventListener('change', saveAutoRamSettings);
  });

  async function performSilentRamClean(triggerReason) {
    if (isCleaningRam || !window.electronAPI) return;
    isCleaningRam = true;
    try {
      const res = await window.electronAPI.freeRam();
      if (res && res.success) {
        const notifyEnabled = localStorage.getItem('autoRamNotifyEnabled') === 'true';
        if (notifyEnabled && window.electronAPI.showNotification) {
          const freedMB = parseFloat(res.freedMB) || 0;
          const freedGB = (freedMB / 1024).toFixed(1);
          const freedText = freedMB >= 1024 ? `${freedGB} GB (${Math.round(freedMB)} MB)` : `${Math.round(freedMB)} MB`;

          const title = 'Ü Toolbox - Otomatik RAM Temizliği';
          const body = `Bellek başarıyla boşaltıldı: ${freedText} alan açıldı.\n[Neden: ${triggerReason || 'Otomatik Koşul'}]`;

          window.electronAPI.showNotification(title, body);
        }
      }
    } catch (e) {
      console.error("Auto RAM clean error", e);
    }
    isCleaningRam = false;
  }

  function startAutoRamWatchdog() {
    if (autoRamInterval) clearInterval(autoRamInterval);
    if (autoRamTimerInterval) clearInterval(autoRamTimerInterval);

    const percentEnabled = localStorage.getItem('autoRamPercentEnabled') === 'true';
    const percentValue = Math.max(50, Math.min(99, parseInt(localStorage.getItem('autoRamPercentValue'), 10) || 85));

    const timerEnabled = localStorage.getItem('autoRamTimerEnabled') === 'true';
    const timerValue = Math.max(1, parseInt(localStorage.getItem('autoRamTimerValue'), 10) || 30);
    const timerUnit = localStorage.getItem('autoRamTimerUnit') || 'min';

    if (percentEnabled && window.electronAPI) {
      // Check every 30 seconds
      autoRamInterval = setInterval(async () => {
        if (isCleaningRam) return;
        try {
          const stats = await window.electronAPI.getUsageStats();
          if (stats && stats.ramUsage) {
            const currentPct = parseInt(stats.ramUsage, 10) || 0;
            if (currentPct >= percentValue) {
              performSilentRamClean(`RAM kullanımı %${currentPct} (Eşik: %${percentValue})`);
            }
          }
        } catch (e) {
          console.error('Auto RAM watchdog error:', e);
        }
      }, 30000);
    }

    if (timerEnabled && window.electronAPI) {
      let multiplier = 60000; // minutes to ms
      if (timerUnit === 'hour') multiplier = 3600000; // hours to ms
      const delayMs = timerValue * multiplier;
      
      autoRamTimerInterval = setInterval(() => {
        const unitLabel = timerUnit === 'hour' ? 'Saat' : 'Dakika';
        performSilentRamClean(`Döngü Zamanlayıcısı: Her ${timerValue} ${unitLabel}`);
      }, delayMs);
    }
  }

  loadAutoRamSettings();
  startAutoRamWatchdog();


  document.getElementById('btn-free-ram').addEventListener('click', async () => {
    openSub(subViewRam);
    document.getElementById('ram-page-options').classList.remove('hidden');
    document.getElementById('ram-page-progress').classList.add('hidden');
    document.getElementById('ram-page-result').classList.add('hidden');

    if (window.electronAPI) {
      refreshStats(); // Trigger immediate update for the new gauge
    }
  });

  const btnRunTrim = document.getElementById('btn-run-trim');
  if (btnRunTrim) {
    btnRunTrim.addEventListener('click', async () => {
      if (!window.electronAPI || !window.electronAPI.optimizeTrim) return;
      const originalText = btnRunTrim.innerHTML;
      btnRunTrim.disabled = true;
      btnRunTrim.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${(currentDictionary && currentDictionary['perf_trim_running']) || 'Trim Yapılıyor...'}`;
      try {
        const res = await window.electronAPI.optimizeTrim();
        if (res && res.success) {
          const successTpl = (currentDictionary && currentDictionary['perf_trim_success']) || 'SSD hücre optimizasyonu (TRIM) başarıyla tamamlandı: {drives}.';
          showToast(successTpl.replace('{drives}', res.drives || 'C:'), 'success');
        } else {
          showToast((res && res.error) ? res.error : 'TRIM optimizasyonu sırasında bir hata oluştu.', 'error');
        }
      } catch (err) {
        showToast('Hata: ' + (err.message || err), 'error');
      } finally {
        btnRunTrim.disabled = false;
        btnRunTrim.innerHTML = originalText;
      }
    });
  }

  if (window.electronAPI && window.electronAPI.onRamProgress) {
    window.electronAPI.onRamProgress((val) => {
      const pFill = document.getElementById('ram-progress-fill');
      const pText = document.getElementById('ram-progress-text');
      if (pFill) pFill.style.width = val + '%';
      if (pText) pText.innerText = val + '%';
    });
  }

  document.getElementById('btn-start-ram-clean').addEventListener('click', async () => {
    document.getElementById('ram-page-options').classList.add('hidden');
    document.getElementById('ram-page-progress').classList.remove('hidden');

    const pFill = document.getElementById('ram-progress-fill');
    const pText = document.getElementById('ram-progress-text');

    pFill.style.width = '0%'; pText.innerText = '0%';

    if (window.electronAPI) {

      // Helper for smart memory formatting
      const formatMemorySize = (mb) => {
        const uGB = 'GB';
        const uMB = 'MB';
        if (mb >= 1024) {
          const gb = (mb / 1024).toFixed(1);
          return `${gb} ${uGB} (${Math.round(mb)} ${uMB})`;
        }
        return `${Math.round(mb)} ${uMB}`;
      };

      const res = await window.electronAPI.freeRam();

      setTimeout(() => {
        document.getElementById('ram-page-progress').classList.add('hidden');
        document.getElementById('ram-page-result').classList.remove('hidden');
        if (res.success) {
          const b = parseFloat(res.beforeMB) || 0;
          const a = parseFloat(res.afterMB) || 0;
          const f = parseFloat(res.freedMB) || 0;
          
          const uMB = 'MB';

          // Calculate percentages if we have total memory
          window.electronAPI.getSystemInfo().then(info => {
             const totalGB = parseInt(info.hardware.ram) || 0;
             const totalMB = totalGB * 1024;
             
             if (totalMB > 0) {
                const bPct = Math.round((b / totalMB) * 100);
                const aPct = Math.round((a / totalMB) * 100);
                
                document.getElementById('ram-res-before').innerText = `${bPct}% (${Math.round(b)} ${uMB})`;
                document.getElementById('ram-res-after').innerText = `${aPct}% (${Math.round(a)} ${uMB})`;
                
                // Update the result gauge
                const resGaugeFill = document.getElementById('ram-res-gauge-fill');
                const resGaugeVal = document.getElementById('ram-res-gauge-value');
                if (resGaugeFill && resGaugeVal) {
                   resGaugeVal.innerText = `${aPct}%`;
                   const offset = 628 - (628 * aPct) / 100;
                   resGaugeFill.style.strokeDashoffset = offset;
                }
             } else {
                document.getElementById('ram-res-before').innerText = Math.round(b) + ` ${uMB}`;
                document.getElementById('ram-res-after').innerText = Math.round(a) + ` ${uMB}`;
             }
          });

          document.getElementById('ram-res-freed').innerText = formatMemorySize(f);
        }
      }, 600);
    }
  });

  function handleOpenRamOptimizer() {
    // Switch to performance view first
    const perfLink = Array.from(document.querySelectorAll('.nav-links li')).find(l => l.getAttribute('data-target') === 'performance');
    if (perfLink) perfLink.click();
    
    // Trigger the RAM sub-view
    const btnFreeRam = document.getElementById('btn-free-ram');
    if (btnFreeRam) btnFreeRam.click();
  }

  if (window.electronAPI && window.electronAPI.onOpenRamOptimizer) {
    window.electronAPI.onOpenRamOptimizer(() => {
      handleOpenRamOptimizer();
    });
  }

  // --- PC History Logic ---
  const subViewPcHistory = document.getElementById('subview-pc-history');
  document.getElementById('btn-open-pc-history')?.addEventListener('click', () => {
    openSub(subViewPcHistory);
    loadPcHistory();
  });
  document.getElementById('btn-back-pc-history')?.addEventListener('click', () => closeSub(subViewPcHistory));

  async function loadPcHistory() {
    const container = document.getElementById('gantt-container');
    const content = document.getElementById('pc-history-content');
    const loading = document.getElementById('pc-history-loading');

    loading.style.display = 'flex';
    content.classList.add('hidden');
    container.innerHTML = '';

    let events = [];
    if (window.electronAPI) events = await window.electronAPI.getPcUsageHistory();

    events.sort((a, b) => new Date(a.Time) - new Date(b.Time));

    let sessions = [];
    let currentSession = null;

    for (let ev of events) {
      const date = new Date(ev.Time);
      if (ev.Id === 6005 || ev.Id === 1) {
        if (!currentSession) {
          currentSession = { start: date, end: null };
        }
      }
      else if (ev.Id === 6006 || ev.Id === 42) {
        if (currentSession) {
          currentSession.end = date;
          sessions.push(currentSession);
          currentSession = null;
        }
      }
    }
    if (currentSession) {
      currentSession.end = new Date();
      sessions.push(currentSession);
    }

    function splitSessionAcrossDays(start, end) {
      let current = new Date(start);
      let pieces = [];
      while (current < end) {
        let nextMidnight = new Date(current);
        nextMidnight.setHours(24, 0, 0, 0);
        let pieceEnd = nextMidnight < end ? nextMidnight : end;
        pieces.push({ start: new Date(current), end: new Date(pieceEnd) });
        current = new Date(nextMidnight);
      }
      return pieces;
    }

    const formatDayKey = (d) => {
      const tzDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
      return tzDate.toISOString().split('T')[0];
    };

    let dailyData = {};
    for (let s of sessions) {
      let pieces = splitSessionAcrossDays(s.start, s.end);
      for (let p of pieces) {
        let dayKey = formatDayKey(p.start);
        if (!dailyData[dayKey]) dailyData[dayKey] = { date: p.start, blocks: [] };
        dailyData[dayKey].blocks.push(p);
      }
    }

    let sortedDays = Object.keys(dailyData).sort().reverse();
    const t = window.appTranslations || {};
    const getLbl = (k, f) => t[k] ? t[k] : f;

    let html = `
        <div class="gantt-header">
           <span>00:00</span><span>03:00</span><span>06:00</span><span>09:00</span>
           <span>12:00</span><span>15:00</span><span>18:00</span><span>21:00</span><span>24:00</span>
        </div>
      `;

    let totalSeconds = 0;
    for (let dayKey of sortedDays) {
      const dayInfo = dailyData[dayKey];
      const localeOpts = window.currentLang === 'en' ? 'en-US' : 'tr-TR';
      const options = window.currentLang === 'en' ? { month: 'short', day: 'numeric', weekday: 'short' } : { day: 'numeric', month: 'short', weekday: 'short' };
      const dateStr = dayInfo.date.toLocaleDateString(localeOpts, options);

      let rowHtml = `<div class="gantt-row"><div class="gantt-label">${dateStr}</div><div class="gantt-track">`;
      let dailySeconds = 0;

      for (let b of dayInfo.blocks) {
        const startOfDay = new Date(b.start);
        startOfDay.setHours(0, 0, 0, 0);

        const startSec = (b.start - startOfDay) / 1000;
        const endSec = (b.end - startOfDay) / 1000;
        const totalSec = 86400;

        dailySeconds += (endSec - startSec);

        const leftPct = (startSec / totalSec) * 100;
        const widthPct = ((endSec - startSec) / totalSec) * 100;

        const timeOpts = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
        const timeRangeStr = b.start.toLocaleTimeString([], timeOpts) + ' - ' +
          b.end.toLocaleTimeString([], timeOpts);

        const blockDurationSec = Math.max(0, Math.round(endSec - startSec));
        const bHrs = Math.floor(blockDurationSec / 3600);
        const bMins = Math.floor((blockDurationSec % 3600) / 60);
        const bSecs = blockDurationSec % 60;
        const isTr = (window.currentLang || '').startsWith('tr') || !window.currentLang;

        let parts = [];
        if (bHrs > 0) parts.push(isTr ? `${bHrs} saat` : `${bHrs} hr`);
        if (bMins > 0) parts.push(isTr ? `${bMins} dakika` : `${bMins} min`);
        if (bSecs > 0) parts.push(isTr ? `${bSecs} saniye` : `${bSecs} sec`);

        let durationText = parts.length > 0 ? parts.join(' ') : (isTr ? '0 saniye' : '0 sec');

        rowHtml += `<div class="gantt-bar" style="left: ${leftPct}%; width: ${widthPct}%;">
                            <div class="gantt-tooltip">
                              <div class="gantt-tooltip-range"><i class="fa-regular fa-clock" style="font-size: 10px; opacity: 0.85;"></i><span>${timeRangeStr}</span></div>
                              <div class="gantt-tooltip-duration">${durationText}</div>
                            </div>
                          </div>`;
      }

      totalSeconds += dailySeconds;
      const hrs = Math.floor(dailySeconds / 3600);
      const mins = Math.floor((dailySeconds % 3600) / 60);
      const durationStr = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

      rowHtml += `</div><div class="gantt-duration" style="width: 50px; text-align: right; font-size: 13px; color: var(--text-main); font-weight: 500; margin-left: 12px; white-space: nowrap;">${durationStr}</div></div>`;
      html += rowHtml;
    }

    if (sortedDays.length === 0) {
      html = `<div style="text-align:center; padding: 20px; color:var(--text-muted);">${getLbl('pc_history_empty', 'Kayıt bulunamadı.')}</div>`;
    } else {
      const tHrs = Math.floor(totalSeconds / 3600);
      const tMins = Math.floor((totalSeconds % 3600) / 60);

      const avgSeconds = totalSeconds / sortedDays.length;
      const aHrs = Math.floor(avgSeconds / 3600);
      const aMins = Math.floor((avgSeconds % 3600) / 60);

      const isTr = (window.currentLang || '').startsWith('tr') || !window.currentLang;
      const formatDuration = (hours, minutes) => {
        if (isTr) {
          if (hours > 0 && minutes > 0) return `${hours} saat ${minutes} dakika`;
          if (hours > 0) return `${hours} saat`;
          return `${minutes} dakika`;
        } else {
          const hrUnit = hours === 1 ? 'hour' : 'hours';
          const minUnit = minutes === 1 ? 'min' : 'mins';
          if (hours > 0 && minutes > 0) return `${hours} ${hrUnit} ${minutes} ${minUnit}`;
          if (hours > 0) return `${hours} ${hrUnit}`;
          return `${minutes} ${minUnit}`;
        }
      };

      const totalFormatted = formatDuration(tHrs, tMins);
      const avgFormatted = formatDuration(aHrs, aMins);

      const rawTotalTitle = (currentDictionary && currentDictionary.pc_history_total_title) || (isTr ? 'Toplam Açık Süre (Son 1 Ay)' : 'Total Uptime (Last 1 Month)');
      const rawAvgTitle = (currentDictionary && currentDictionary.pc_history_avg_title) || (isTr ? 'Günlük Ortalama Süre' : 'Daily Average');
      const cleanTotalTitle = rawTotalTitle.replace(/:$/, '').trim();
      const cleanAvgTitle = rawAvgTitle.replace(/:$/, '').trim();

      html += `
            <div class="gantt-footer">
                <div class="gantt-stat-card">
                    <div class="gantt-stat-icon total">
                        <i class="fa-solid fa-hourglass-half"></i>
                    </div>
                    <div class="gantt-stat-content">
                        <div class="gantt-stat-label">${cleanTotalTitle}</div>
                        <div class="gantt-stat-value">${totalFormatted}</div>
                    </div>
                </div>
                <div class="gantt-stat-card">
                    <div class="gantt-stat-icon avg">
                        <i class="fa-solid fa-chart-line"></i>
                    </div>
                    <div class="gantt-stat-content">
                        <div class="gantt-stat-label">${cleanAvgTitle}</div>
                        <div class="gantt-stat-value">${avgFormatted}</div>
                    </div>
                </div>
            </div>
          `;
    }

    container.innerHTML = html;
    loading.style.display = 'none';
    content.classList.remove('hidden');
  }

  // --- Shutdown Scheduler Logic ---
  const subViewShutdown = document.getElementById('subview-shutdown');
  let shutdownCaller = 'dashboard';
  
  document.getElementById('btn-open-shutdown').addEventListener('click', () => {
    shutdownCaller = 'dashboard';
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    subViewShutdown.classList.add('active');
    checkShutdownState();
  });
  document.getElementById('btn-open-shutdown-tools')?.addEventListener('click', () => {
    shutdownCaller = 'tools';
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    subViewShutdown.classList.add('active');
    checkShutdownState();
  });
  document.getElementById('btn-back-shutdown').addEventListener('click', () => {
    window.mainViewForwardStack.push(document.getElementById(shutdownCaller === 'tools' ? 'btn-open-shutdown-tools' : 'btn-open-shutdown'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(shutdownCaller).classList.add('active');
  });

  const tabRel = document.getElementById('tab-shut-relative');
  const tabAbs = document.getElementById('tab-shut-absolute');
  const tabSmart = document.getElementById('tab-shut-smart');
  const paneRel = document.getElementById('pane-shut-relative');
  const paneAbs = document.getElementById('pane-shut-absolute');
  const paneSmart = document.getElementById('pane-shut-smart');

  tabRel.addEventListener('click', () => {
    tabRel.classList.add('active'); tabRel.style.borderBottomColor = 'var(--primary)'; tabRel.style.color = 'var(--primary)';
    tabAbs.classList.remove('active'); tabAbs.style.borderBottomColor = 'transparent'; tabAbs.style.color = 'var(--text-muted)';
    tabSmart.classList.remove('active'); tabSmart.style.borderBottomColor = 'transparent'; tabSmart.style.color = 'var(--text-muted)';
    paneRel.classList.remove('hidden'); paneAbs.classList.add('hidden'); paneSmart.classList.add('hidden');
    const btnSpan = document.querySelector('#btn-set-shutdown span');
    if (btnSpan) btnSpan.textContent = window.appTranslations?.btn_shut_s || 'Zamanlamayı Başlat';
  });

  tabAbs.addEventListener('click', () => {
    tabAbs.classList.add('active'); tabAbs.style.borderBottomColor = 'var(--primary)'; tabAbs.style.color = 'var(--primary)';
    tabRel.classList.remove('active'); tabRel.style.borderBottomColor = 'transparent'; tabRel.style.color = 'var(--text-muted)';
    tabSmart.classList.remove('active'); tabSmart.style.borderBottomColor = 'transparent'; tabSmart.style.color = 'var(--text-muted)';
    paneAbs.classList.remove('hidden'); paneRel.classList.add('hidden'); paneSmart.classList.add('hidden');
    const btnSpan = document.querySelector('#btn-set-shutdown span');
    if (btnSpan) btnSpan.textContent = window.appTranslations?.btn_shut_s || 'Zamanlamayı Başlat';
  });

  tabSmart.addEventListener('click', () => {
    tabSmart.classList.add('active'); tabSmart.style.borderBottomColor = 'var(--primary)'; tabSmart.style.color = 'var(--primary)';
    tabRel.classList.remove('active'); tabRel.style.borderBottomColor = 'transparent'; tabRel.style.color = 'var(--text-muted)';
    tabAbs.classList.remove('active'); tabAbs.style.borderBottomColor = 'transparent'; tabAbs.style.color = 'var(--text-muted)';
    paneSmart.classList.remove('hidden'); paneRel.classList.add('hidden'); paneAbs.classList.add('hidden');
    const btnSpan = document.querySelector('#btn-set-shutdown span');
    if (btnSpan) btnSpan.textContent = window.appTranslations?.btn_shut_smart || 'Akıllı Kapatmayı Başlat';
  });

  function formatMmSs(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  // Smart Shutdown input guards (block negative/scientific characters)
  ['shut-smart-mb', 'shut-smart-dur', 'shut-smart-delay'].forEach(inputId => {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.addEventListener('keydown', (e) => {
      const blocked = inputId === 'shut-smart-mb' ? ['-', '+', 'e', 'E'] : ['-', '+', 'e', 'E', '.', ','];
      if (blocked.includes(e.key)) e.preventDefault();
    });
    el.addEventListener('blur', () => {
      if (inputId === 'shut-smart-mb') {
        const v = parseFloat(el.value);
        el.value = String(Number.isFinite(v) && v >= 0.1 ? v : 0.1);
      } else if (inputId === 'shut-smart-dur') {
        const v = parseInt(el.value, 10);
        el.value = String(Number.isFinite(v) ? Math.max(1, Math.min(1440, v)) : 5);
      } else if (inputId === 'shut-smart-delay') {
        const v = parseInt(el.value, 10);
        el.value = String(Number.isFinite(v) ? Math.max(0, Math.min(1440, v)) : 1);
      }
    });
  });

  if (window.electronAPI && window.electronAPI.onSmartShutdownUpdate) {
    window.electronAPI.onSmartShutdownUpdate((data) => {
      if (!data) return;
      if (data.triggered && data.triggerTime) {
        localStorage.setItem('shutdownActive', String(data.triggerTime));
        checkShutdownState();
        return;
      }
      const speedEl = document.getElementById('smart-live-speed');
      const timerEl = document.getElementById('smart-live-timer');
      if (speedEl && typeof data.currentMBs === 'number') {
        speedEl.textContent = `${data.currentMBs.toFixed(2)} MB/s`;
      }
      if (timerEl && typeof data.lowSpeedCounter === 'number' && typeof data.requiredSeconds === 'number') {
        timerEl.textContent = `${formatMmSs(data.lowSpeedCounter)} / ${formatMmSs(data.requiredSeconds)}`;
      }
    });
  }

  async function checkShutdownState() {
    let activeState = localStorage.getItem('shutdownActive');
    const setupView = document.getElementById('shutdown-setup-view');
    const activeView = document.getElementById('shutdown-active-view');

    if (window.shutdownInterval) {
      clearInterval(window.shutdownInterval);
      window.shutdownInterval = null;
    }

    if (activeState === 'smart') {
      if (window.electronAPI && window.electronAPI.getSmartShutdownStatus) {
        const status = await window.electronAPI.getSmartShutdownStatus();
        if (status && status.triggered && status.triggerTime) {
          activeState = String(status.triggerTime);
          localStorage.setItem('shutdownActive', activeState);
          // Fall through to real countdown UI so Cancel button remains available!
        } else if (!status || (!status.watching && status !== true)) {
          localStorage.removeItem('shutdownActive');
          setupView.classList.remove('hidden');
          activeView.classList.add('hidden');
          return;
        }
      }
      if (activeState === 'smart') {
        setupView.classList.add('hidden');
        activeView.classList.remove('hidden');
        const speedLbl = (currentDictionary && currentDictionary['shut_smart_live_speed']) || 'Anlık Hız';
        const timerLbl = (currentDictionary && currentDictionary['shut_smart_low_timer']) || 'Düşük Hız Süresi';
        activeView.querySelector('#shut-active-text').innerHTML = `
            <div style="font-size: 15px; color: var(--text-muted); margin-bottom: 18px; line-height: 1.6;">
              ${currentDictionary.shut_smart_active_desc || 'İndirme hızınız belirlenen şartların altına düştüğünde bilgisayarınız otomatik olarak kapatılacaktır.'}
            </div>
            <div style="background: rgba(46, 213, 115, 0.1); border: 1px solid rgba(46, 213, 115, 0.2); padding: 10px 20px; border-radius: 100px; font-size: 14px; font-weight: 600; color: #2ed573; display: inline-flex; align-items: center; gap: 8px; box-shadow: 0 4px 15px rgba(46, 213, 115, 0.1); margin-bottom: 16px;">
              <i class="fa-solid fa-bolt"></i>
              ${currentDictionary.shut_smart_active_title || 'Akıllı İndirme Bekçisi Çalışıyor'}
            </div>
            <div style="display:flex; gap:14px; justify-content:center; flex-wrap:wrap; font-size:13px; color:var(--text-muted);">
              <span style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); padding:6px 14px; border-radius:8px;">
                ${escapeHtml(speedLbl)}: <strong id="smart-live-speed" style="color:var(--primary);">-- MB/s</strong>
              </span>
              <span style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); padding:6px 14px; border-radius:8px;">
                ${escapeHtml(timerLbl)}: <strong id="smart-live-timer" style="color:var(--text-main);">00:00</strong>
              </span>
            </div>
          `;
        return;
      }
    }

    if (activeState && parseInt(activeState) > Date.now()) {
      setupView.classList.add('hidden');
      activeView.classList.remove('hidden');
      
      const updateUI = () => {
        const now = Date.now();
        const targetTime = parseInt(activeState);
        const remainingMs = targetTime - now;

        if (remainingMs <= 0) {
          setupView.classList.remove('hidden');
          activeView.classList.add('hidden');
          localStorage.removeItem('shutdownActive');
          if (window.shutdownInterval) clearInterval(window.shutdownInterval);
          return;
        }

        const targetDate = new Date(targetTime);
        const nowDate = new Date();
        
        const timeStr = targetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        const isTomorrow = targetDate.getDate() !== nowDate.getDate() || targetDate.getMonth() !== nowDate.getMonth();
        const dayText = isTomorrow ? (currentDictionary.shut_tomorrow || 'Yarın') : (currentDictionary.shut_today || 'Bugün');
        
        const remainingSecs = Math.floor(remainingMs / 1000);
        const remainingMins = Math.floor(remainingSecs / 60);
        
        let countdownStr = '';
        if (remainingMins >= 60) {
          const h = Math.floor(remainingMins / 60);
          const m = remainingMins % 60;
          const h_str = currentDictionary.shut_hour || 'Saat';
          const m_str = currentDictionary.shut_min_short || 'Dakika';
          countdownStr = `${h} ${h_str} ${m} ${m_str}`;
        } else {
          const m = remainingMins;
          const s = remainingSecs % 60;
          const m_str = currentDictionary.shut_min_short || 'Dakika';
          const s_str = currentDictionary.shut_sec || 'Saniye';
          countdownStr = `${m} ${m_str} ${s} ${s_str}`;
        }

        activeView.querySelector('#shut-active-text').innerHTML = `
          <div style="color: var(--text-muted); font-size: 15px; margin-bottom: 12px; display: flex; align-items: center; gap: 8px; font-weight: 500;">
            <i class="fa-regular fa-calendar" style="opacity: 0.7;"></i> ${dayText} ${timeStr}
          </div>
          <div class="shut-countdown-text">
            ${countdownStr}
          </div>
        `;
      };

      updateUI();
      window.shutdownInterval = setInterval(updateUI, 1000);
    } else {
      setupView.classList.remove('hidden');
      activeView.classList.add('hidden');
      localStorage.removeItem('shutdownActive');
    }
  }

  document.getElementById('btn-set-shutdown').addEventListener('click', async () => {
    if (!paneSmart.classList.contains('hidden')) {
      const mbThreshold = parseFloat(document.getElementById('shut-smart-mb').value);
      const durationMin = parseInt(document.getElementById('shut-smart-dur').value, 10);
      const delayMin = parseInt(document.getElementById('shut-smart-delay').value, 10);
      
      if (!Number.isFinite(mbThreshold) || mbThreshold < 0.1 || !Number.isFinite(durationMin) || durationMin < 1 || !Number.isFinite(delayMin) || delayMin < 0) {
        return showToast('Lütfen geçerli değerler girin (Hız en az 0.1 MB/s, süre en az 1 dk olmalıdır).', 'error');
      }
      
      if (window.electronAPI) {
        const res = await window.electronAPI.scheduleSmartShutdown(mbThreshold, durationMin, delayMin);
        if (res.success) {
          localStorage.setItem('shutdownActive', 'smart');
          checkShutdownState();
          showToast('Akıllı kapatma başarıyla başlatıldı!', 'success');
        } else {
          showToast('Başlatma başarısız: ' + res.message, 'error');
        }
      }
      return;
    }

    let seconds = 0;
    if (!paneRel.classList.contains('hidden')) {
      const hrs = parseInt(document.getElementById('shut-hrs').value) || 0;
      const mins = parseInt(document.getElementById('shut-mins').value) || 0;
      seconds = (hrs * 3600) + (mins * 60);
      if (seconds <= 0) return showToast('Lütfen sıfırdan büyük bir süre girin.', 'error');
    } else {
      const timeStr = document.getElementById('shut-time').value;
      if (!timeStr) return showToast('Lütfen geçerli bir saat seçin.', 'error');
      const [h, m] = timeStr.split(':').map(Number);
      const now = new Date();
      let target = new Date();
      target.setHours(h, m, 0, 0);
      if (target <= now) target.setDate(target.getDate() + 1);
      seconds = Math.floor((target - now) / 1000);
    }

    if (window.electronAPI) {
      const res = await window.electronAPI.scheduleShutdown(seconds);
      if (res.success) {
        const triggerTime = Date.now() + (seconds * 1000);
        localStorage.setItem('shutdownActive', triggerTime.toString());
        checkShutdownState();
        showToast('Kapatma başarıyla zamanlandı!', 'success');
      } else {
        showToast('Zamanlama başarısız: ' + res.message, 'error');
      }
    }
  });

  document.getElementById('btn-cancel-shutdown').addEventListener('click', async () => {
    if (window.electronAPI) {
      const res = await window.electronAPI.cancelShutdown();
      if (res.success) {
        localStorage.removeItem('shutdownActive');
        checkShutdownState();
        showToast('Zamanlanmış kapatma iptal edildi.', 'success');
      } else {
        showToast('İptal başarısız: ' + res.message, 'error');
      }
    }
  });

  // --- Restore Point Logic ---
  const btnCreateRestore = document.getElementById('btn-create-restore');
  const toggleRestoreHelp = document.getElementById('toggle-restore-help');
  const restoreHelpContent = document.getElementById('restore-help-content');
  const restoreHelpIcon = document.getElementById('restore-help-icon');

  if (btnCreateRestore) {
    btnCreateRestore.addEventListener('click', async () => {
      if (window.electronAPI) {
        const originalText = btnCreateRestore.innerHTML;
        btnCreateRestore.innerHTML = currentDictionary.msg_creating_restore || '...';
        btnCreateRestore.disabled = true;

        try {
          showToast('msg_uac_info', 'info');
          const res = await window.electronAPI.createRestorePoint();
          showToast(res.message, res.success ? 'success' : 'error');
        } catch (err) {
          showToast('Hata: ' + err.message, 'error');
        } finally {
          btnCreateRestore.innerHTML = originalText;
          btnCreateRestore.disabled = false;
        }
      } else {
        showToast('msg_api_not_found', 'error');
      }
    });
  }

  if (toggleRestoreHelp) {
    toggleRestoreHelp.addEventListener('click', () => {
      const isHidden = restoreHelpContent.classList.contains('hidden');
      if (isHidden) {
        restoreHelpContent.classList.remove('hidden');
        restoreHelpIcon.innerText = '▲';
      } else {
        restoreHelpContent.classList.add('hidden');
        restoreHelpIcon.innerText = '▼';
      }
    });
  }

  // --- Tweaks Sub-System Logic ---
  const subViewTweaks = document.getElementById('subview-tweaks');
  // subViewRam is already declared earlier
  const subViewShredWarning = document.getElementById('subview-shredder-warning');
  const subViewShredProgress = document.getElementById('subview-shredder-progress');
  const subViewShredResult = document.getElementById('subview-shredder-result');
  // btnBackRam is already declared earlier
  const btnOpenTweaks = document.getElementById('btn-open-tweaks');
  const btnBackTweaks = document.getElementById('btn-back-tweaks');

  if (btnOpenTweaks) {
    btnOpenTweaks.addEventListener('click', async () => {
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      subViewTweaks.classList.add('active');
      checkDebloatStatus();
      if (window.electronAPI) {
        const tweakIds = [
          'tweak-disable-nagle', 'tweak-disable-network-throttle',
          'tweak-system-responsiveness', 'tweak-disable-gamedvr',
          'tweak-classic-context', 'tweak-remove-bing', 'tweak-show-hidden',
          'tweak-verbose-status', 'tweak-disable-lock-screen'
        ];
        
        const statuses = await window.electronAPI.getAllTweakStatuses(tweakIds);
        
        for (const tId of tweakIds) {
          const isEnabled = statuses[tId] || false;
          const checkbox = document.getElementById(tId);
          if (checkbox) {
            checkbox.checked = isEnabled;

            // Clone node to remove existing listeners to avoid multi-triggering on re-opens
            const newCb = checkbox.cloneNode(true);
            checkbox.parentNode.replaceChild(newCb, checkbox);

            newCb.addEventListener('change', async (e) => {
              const state = e.target.checked;
              const res = await window.electronAPI.applyTweak(tId, state);
              showToast(res.message, res.success ? 'success' : 'error');
              if (!res.success) {
                e.target.checked = !state; // Revert visually on fail or cancel
              }
            });
          }
        }
      }
    });
  }

  async function checkDebloatStatus() {
    if (!window.electronAPI) return;
    const status = await window.electronAPI.checkDebloatStatus();
    
    if (btnUninstallEdge) {
      if (!status.edgeInstalled) {
        const span = btnUninstallEdge.querySelector('[data-i18n]');
        if (span) span.innerText = currentDictionary.debloat_not_installed || 'Not installed';
        btnUninstallEdge.disabled = true;
        btnUninstallEdge.style.opacity = '0.6';
        btnUninstallEdge.style.cursor = 'not-allowed';
      } else {
        const span = btnUninstallEdge.querySelector('[data-i18n]');
        if (span) span.innerText = currentDictionary.btn_edge || 'Uninstall Edge';
        btnUninstallEdge.disabled = false;
        btnUninstallEdge.style.opacity = '1';
        btnUninstallEdge.style.cursor = 'pointer';
      }
    }

    if (btnUninstallOnedrive) {
      if (!status.onedriveInstalled) {
        const span = btnUninstallOnedrive.querySelector('[data-i18n]');
        if (span) span.innerText = currentDictionary.debloat_not_installed || 'Not installed';
        btnUninstallOnedrive.disabled = true;
        btnUninstallOnedrive.style.opacity = '0.6';
        btnUninstallOnedrive.style.cursor = 'not-allowed';
      } else {
        const span = btnUninstallOnedrive.querySelector('[data-i18n]');
        if (span) span.innerText = currentDictionary.btn_od || 'Remove OneDrive';
        btnUninstallOnedrive.disabled = false;
        btnUninstallOnedrive.style.opacity = '1';
        btnUninstallOnedrive.style.cursor = 'pointer';
      }
    }
  }

  if (btnBackTweaks) {
    btnBackTweaks.addEventListener('click', () => {
      window.mainViewForwardStack.push(document.getElementById('btn-open-tweaks'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById('tools').classList.add('active');
    });
  }

  const btnUninstallEdge = document.getElementById('btn-uninstall-edge');
  if (btnUninstallEdge) {
    btnUninstallEdge.addEventListener('click', async () => {
      if (!confirm(currentDictionary.msg_edge_confirm || 'Microsoft Edge will be removed. Are you sure?')) return;
      showToast('msg_uninstalling', 'info');
      if (window.electronAPI) {
        const res = await window.electronAPI.runDebloatAction('btn-uninstall-edge');
        showToast(res.message, res.success ? 'success' : 'error');
        if (res.success) checkDebloatStatus();
      }
    });
  }

  const btnUninstallOnedrive = document.getElementById('btn-uninstall-onedrive');
  if (btnUninstallOnedrive) {
    btnUninstallOnedrive.addEventListener('click', async () => {
      if (!confirm(currentDictionary.msg_od_confirm || 'OneDrive will be removed. Are you sure?')) return;
      showToast('msg_uninstalling', 'info');
      if (window.electronAPI) {
        const res = await window.electronAPI.runDebloatAction('btn-uninstall-onedrive');
        showToast(res.message, res.success ? 'success' : 'error');
        if (res.success) checkDebloatStatus();
      }
    });
  }

  // Shredder Logic
  const btnShred = document.getElementById('btn-shred');
  const btnShredCancel = document.getElementById('btn-shred-cancel');
  const btnShredConfirm = document.getElementById('btn-shred-confirm');
  const btnShredDone = document.getElementById('btn-shred-done');
  
  if (btnShred) {
    btnShred.addEventListener('click', () => {
      openSub(subViewShredWarning);
    });
  }

  if (btnShredCancel) {
    btnShredCancel.addEventListener('click', () => {
      closeSub(subViewShredWarning);
    });
  }

  if (btnShredConfirm) {
    btnShredConfirm.addEventListener('click', async () => {
      if (window.electronAPI) {
        const type = await window.electronAPI.showShredMenu();
        if (!type) return;

        const res = await window.electronAPI.shredFile(type);
        if (res.success) {
          // Success state handled by onShredProgress and final result
        } else if (!res.cancel) {
          showToast(res.message || 'Error occurred', 'error');
          closeSub(subViewShredWarning);
        }
      }
    });
  }

  if (window.electronAPI) {
    window.electronAPI.onShredProgress((data) => {
      // Switch view on first progress if not already there
      if (!subViewShredProgress.classList.contains('active-sub')) {
        openSub(subViewShredProgress);
        // Also close the warning subview if it's open
        closeSub(subViewShredWarning);
      }
      
      const fill = document.getElementById('shred-gauge-fill');
      const valText = document.getElementById('shred-gauge-value');
      const fileText = document.getElementById('shred-filename');
      
      if (fill && valText) {
        const offset = 628 - (628 * data.percent) / 100;
        fill.style.strokeDashoffset = offset;
        valText.innerText = data.percent + '%';
      }
      if (fileText && data.fileName) {
        fileText.innerText = data.fileName;
      }

      if (data.percent === 100) {
        setTimeout(() => {
          openSub(subViewShredResult);
        }, 800);
      }
    });
  }

  if (btnShredDone) {
    btnShredDone.addEventListener('click', () => {
      closeSub(subViewShredResult);
      closeSub(subViewShredProgress);
    });
  }

  // --- Desktop Layout Manager Logic ---
  const subViewDesktopLayouts = document.getElementById('subview-desktop-layouts');
  const btnOpenDesktopLayout = document.getElementById('btn-open-desktop-layout');
  const btnBackDesktopLayout = document.getElementById('btn-back-desktop-layout');
  const desktopLayoutList = document.getElementById('desktop-layout-list');
  const desktopLayoutNameInput = document.getElementById('desktop-layout-name');
  const btnSaveDesktopLayout = document.getElementById('btn-save-desktop-layout');

  if (btnOpenDesktopLayout) {
    btnOpenDesktopLayout.addEventListener('click', async () => {
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      subViewDesktopLayouts.classList.add('active');
      await refreshDesktopLayouts();
    });
  }

  if (btnBackDesktopLayout) {
    btnBackDesktopLayout.addEventListener('click', () => {
      window.mainViewForwardStack.push(document.getElementById('btn-open-desktop-layout'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById('tools').classList.add('active');
    });
  }

  async function refreshDesktopLayouts() {
    if (!desktopLayoutList || !window.electronAPI) return;
    desktopLayoutList.innerHTML = '<div style="color:var(--text-muted); text-align:center;">Yükleniyor...</div>';
    
    try {
      const layouts = await window.electronAPI.getDesktopLayouts();
      desktopLayoutList.innerHTML = '';
      const keys = Object.keys(layouts);
      if (keys.length === 0) {
        desktopLayoutList.innerHTML = '<div style="color:var(--text-muted); text-align:center;" data-i18n="dl_no_layout">Henüz kaydedilmiş bir düzen yok.</div>';
        if (typeof applyTranslations === 'function') applyTranslations();
        return;
      }
      
      keys.forEach(key => {
        const layout = layouts[key];
        const dateStr = new Date(layout.createdAt).toLocaleString();
        const div = document.createElement('div');
        div.className = 'dl-item-card';

        const iconsLabel = (typeof currentDictionary !== 'undefined' && currentDictionary['dl_icons']) ? currentDictionary['dl_icons'] : 'simge';
        const iconCount = layout.icons ? layout.icons.length : 0;
        const iconBadge = `<span class="dl-badge"><i class="fa-solid fa-shapes" style="color:#00d2d3;"></i> <span>${iconCount} ${iconsLabel}</span></span>`;

        let monitorBadge = '';
        if (layout.monitorInfo) {
          const monitorLabel = (typeof currentDictionary !== 'undefined' && currentDictionary['dl_monitors']) ? currentDictionary['dl_monitors'] : 'Monitör';
          const resolutions = Array.isArray(layout.monitorInfo.resolutions) ? layout.monitorInfo.resolutions.join(', ') : '';
          const resText = resolutions ? ` (${resolutions})` : '';
          monitorBadge = `<span class="dl-badge"><i class="fa-solid fa-desktop" style="color:#a208ff;"></i> <span>${layout.monitorInfo.count} ${monitorLabel}${resText}</span></span>`;
        }

        const dateBadge = `<span class="dl-badge"><i class="fa-regular fa-clock" style="color:#ff9f43;"></i> <span>${dateStr}</span></span>`;

        const safeKey = escapeHtml(key);
        div.innerHTML = `
          <div style="flex: 1; min-width: 0; margin-right: 16px;">
            <div style="font-weight: 600; font-size: 16px; margin-bottom: 6px;">${safeKey}</div>
            <div class="dl-badges-container">
              ${iconBadge}
              ${monitorBadge}
              ${dateBadge}
            </div>
          </div>
          <div style="display:flex; gap:8px; flex-shrink: 0;">
            <button class="btn btn-primary btn-restore-layout" data-name="${safeKey}" style="padding:8px 16px; font-size:13px; background:var(--primary); border:none;" data-i18n="dl_restore_btn">Yükle</button>
            <button class="btn btn-danger btn-delete-layout" data-name="${safeKey}" style="padding:8px 16px; font-size:13px;" data-i18n="dl_delete_btn">Sil</button>
          </div>
        `;
        desktopLayoutList.appendChild(div);
      });

      if (typeof applyTranslations === 'function') applyTranslations();

      document.querySelectorAll('.btn-restore-layout').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const targetBtn = e.currentTarget;
          const name = targetBtn.getAttribute('data-name');
          targetBtn.innerHTML = '<i class="fa-solid fa-hourglass-half"></i>';
          targetBtn.disabled = true;
          try {
            const res = await window.electronAPI.restoreDesktopLayout(name);
            if (res.success) {
              showToast('Düzen başarıyla yüklendi!');
            } else {
              showToast('Hata: ' + res.message, 'error');
            }
          } catch (err) {
            showToast('Hata: ' + err.message, 'error');
          } finally {
            targetBtn.disabled = false;
            refreshDesktopLayouts();
          }
        });
      });

      document.querySelectorAll('.btn-delete-layout').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const name = e.currentTarget.getAttribute('data-name');
          try {
            const res = await window.electronAPI.deleteDesktopLayout(name);
            if (res.success) {
              showToast('Düzen silindi.');
              refreshDesktopLayouts();
            } else {
              showToast('Hata: ' + res.message, 'error');
            }
          } catch (err) {
            showToast('Hata: ' + err.message, 'error');
          }
        });
      });
    } catch (e) {
      desktopLayoutList.innerHTML = '<div style="color:red; text-align:center;">' + escapeHtml(e.message) + '</div>';
    }
  }

  if (btnSaveDesktopLayout) {
    btnSaveDesktopLayout.addEventListener('click', async () => {
      const name = desktopLayoutNameInput.value.trim();
      if (!name) {
        showToast('Lütfen bir isim girin.', 'error');
        return;
      }
      if (!window.electronAPI) return;
      btnSaveDesktopLayout.innerHTML = '<i class="fa-solid fa-hourglass-half"></i>';
      btnSaveDesktopLayout.disabled = true;
      try {
        const res = await window.electronAPI.saveDesktopLayout(name);
        if (res.success) {
          showToast('Masaüstü düzeni kaydedildi!');
          desktopLayoutNameInput.value = '';
          refreshDesktopLayouts();
        } else {
          showToast('Hata: ' + res.message, 'error');
        }
      } catch (err) {
        showToast('Hata: ' + err.message, 'error');
      } finally {
        btnSaveDesktopLayout.innerText = currentDictionary['dl_save_btn'] || 'Mevcut Düzeni Kaydet';
        btnSaveDesktopLayout.disabled = false;
      }
    });
  }
  // --- Folder Compressor Logic ---
  const subViewFolderCompressor = document.getElementById('subview-folder-compressor');
  const btnOpenFolderCompressor = document.getElementById('btn-open-folder-compressor');
  const btnBackFolderCompressor = document.getElementById('btn-back-folder-compressor');
  const btnFcSelectFolder = document.getElementById('btn-fc-select-folder');
  const fcStatsName = document.getElementById('fc-stats-name');
  const fcStatsPath = document.getElementById('fc-stats-path');
  const fcUncompressedSize = document.getElementById('fc-uncompressed-size');
  const fcContainedFiles = document.getElementById('fc-contained-files');
  const fcStatusIndicator = document.getElementById('fc-status-indicator');
  const fcStatusText = document.getElementById('fc-status-text');

  const btnFcCompress = document.getElementById('btn-fc-compress');
  const btnFcUncompress = document.getElementById('btn-fc-uncompress');
  
  const fcProgressContainer = document.getElementById('fc-progress-container');
  const fcProgressBar = document.getElementById('fc-progress-bar');
  const fcProgressPercent = document.getElementById('fc-progress-percent');

  let fcCurrentFolder = null;
  let fcCurrentMode = 'LZX';
  let fcTotalFiles = 0;
  let fcQueue = [];
  try {
    const saved = localStorage.getItem('fcQueue');
    if (saved) fcQueue = JSON.parse(saved);
  } catch(e) {}

  const fcQueueList = document.getElementById('fc-queue-list');
  const fcCompressedSize = document.getElementById('fc-compressed-size');
  const fcSavingsPercent = document.getElementById('fc-savings-percent');

  function resetFcUI() {
    renderFcQueue();
    fcCurrentFolder = null;
    fcStatsName.innerHTML = `<span style="opacity:0.5;">...</span>`;
    fcStatsPath.innerText = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_stats_path_empty']) ? currentDictionary['fc_stats_path_empty'] : 'Lütfen bir klasör seçin';
    fcUncompressedSize.innerText = '-';
    if(fcCompressedSize) fcCompressedSize.innerText = '-';
    if(fcSavingsPercent) {
      fcSavingsPercent.style.display = 'none';
      fcSavingsPercent.innerText = '-%0';
    }
    fcContainedFiles.innerText = '-';
    fcStatusIndicator.style.background = '#555';
    fcStatusText.innerText = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_status_waiting']) ? currentDictionary['fc_status_waiting'] : 'Awaiting Folder';
    btnFcCompress.disabled = true;
    btnFcUncompress.style.display = 'none';
    fcProgressContainer.style.display = 'none';
  }

  function renderFcQueue() {
    if(!fcQueueList) return;
    fcQueueList.innerHTML = '';
    fcQueue.forEach((folder, idx) => {
      const el = document.createElement('div');
      el.style.padding = '12px 16px';
      el.style.borderRadius = '8px';
      el.style.cursor = 'pointer';
      el.style.transition = 'none';
      
      if (fcCurrentFolder === folder.path) {
        el.style.background = 'rgba(0,136,255,0.1)';
        el.style.borderLeft = '3px solid var(--primary)';
      } else {
        el.style.background = 'rgba(255,255,255,0.02)';
        el.style.borderLeft = '3px solid transparent';
      }

      el.addEventListener('mouseenter', () => {
        if(fcCurrentFolder !== folder.path) el.style.background = 'rgba(255,255,255,0.05)';
      });
      el.addEventListener('mouseleave', () => {
        if(fcCurrentFolder !== folder.path) el.style.background = 'rgba(255,255,255,0.02)';
      });

      const textContainer = document.createElement('div');
      textContainer.style.overflow = 'hidden';
      textContainer.style.flex = '1';

      const nameEl = document.createElement('div');
      nameEl.style.fontWeight = '600';
      nameEl.style.fontSize = '14px';
      nameEl.style.marginBottom = '4px';
      nameEl.style.whiteSpace = 'nowrap';
      nameEl.style.overflow = 'hidden';
      nameEl.style.textOverflow = 'ellipsis';
      nameEl.innerText = folder.name;

      const pathEl = document.createElement('div');
      pathEl.style.fontSize = '11px';
      pathEl.style.color = 'var(--text-muted)';
      pathEl.style.whiteSpace = 'nowrap';
      pathEl.style.overflow = 'hidden';
      pathEl.style.textOverflow = 'ellipsis';
      pathEl.innerText = folder.path;

      textContainer.appendChild(nameEl);
      textContainer.appendChild(pathEl);

      const removeBtn = document.createElement('div');
      removeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
      removeBtn.style.color = 'var(--text-muted)';
      removeBtn.style.fontSize = '14px';
      removeBtn.style.padding = '4px 8px';
      removeBtn.style.cursor = 'pointer';
      removeBtn.title = 'Listeden Kaldır';
      removeBtn.addEventListener('mouseenter', () => removeBtn.style.color = '#ff4757');
      removeBtn.addEventListener('mouseleave', () => removeBtn.style.color = 'var(--text-muted)');
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fcQueue.splice(idx, 1);
        localStorage.setItem('fcQueue', JSON.stringify(fcQueue));
        if (fcCurrentFolder === folder.path) {
          if(fcQueue.length > 0) selectFolderFromQueue(fcQueue[0]);
          else resetFcUI();
        } else {
          renderFcQueue();
        }
      });

      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'space-between';
      
      el.appendChild(textContainer);
      el.appendChild(removeBtn);

      el.addEventListener('click', () => {
        selectFolderFromQueue(folder);
      });

      fcQueueList.appendChild(el);
    });
  }

  async function selectFolderFromQueue(folder) {
    fcCurrentFolder = folder.path;
    renderFcQueue();
    
    fcStatsName.innerHTML = `${folder.name}`;
    fcStatsPath.innerText = folder.path;
    
    fcUncompressedSize.innerText = '...';
    if(fcCompressedSize) fcCompressedSize.innerText = '...';
    if(fcSavingsPercent) fcSavingsPercent.style.display = 'none';
    fcContainedFiles.innerText = '...';
    
    fcStatusIndicator.style.background = '#eba334';
    fcStatusText.innerText = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_status_analyzing']) ? currentDictionary['fc_status_analyzing'] : 'Analyzing...';
    btnFcCompress.disabled = true;
    btnFcUncompress.style.display = 'none';
    fcProgressContainer.style.display = 'none';

    if (!window.electronAPI) return;
    const stats = await window.electronAPI.fcAnalyzeFolder(folder.path);
    fcTotalFiles = stats.count;
    
    const sizeGB = (stats.size / (1024 * 1024 * 1024)).toFixed(2);
    fcUncompressedSize.innerText = sizeGB > 0.01 ? `${sizeGB} GB` : `${(stats.size / (1024 * 1024)).toFixed(2)} MB`;
    
    if (fcCompressedSize) {
       const compGB = (stats.compressedSize / (1024 * 1024 * 1024)).toFixed(2);
       fcCompressedSize.innerText = compGB > 0.01 ? `${compGB} GB` : `${(stats.compressedSize / (1024 * 1024)).toFixed(2)} MB`;
       
       if (fcSavingsPercent && stats.size > 0) {
         const savings = Math.max(0, 100 - (stats.compressedSize / stats.size * 100)).toFixed(1);
         if (savings > 0) {
           fcSavingsPercent.innerText = `-%${savings}`;
           fcSavingsPercent.style.display = 'inline-block';
         } else {
           fcSavingsPercent.style.display = 'none';
         }
       }
    }

    fcContainedFiles.innerText = stats.count.toLocaleString();
    
    fcStatusIndicator.style.background = '#08a4ff';
    fcStatusText.innerText = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_status_ready']) ? currentDictionary['fc_status_ready'] : 'Awaiting Compression';
    btnFcCompress.disabled = false;
    btnFcUncompress.style.display = 'block';
  }

  if (btnOpenFolderCompressor) {
    btnOpenFolderCompressor.addEventListener('click', () => {
      openSub(subViewFolderCompressor);
      if(fcQueue.length === 0) {
        resetFcUI();
      } else {
        renderFcQueue();
        if(!fcCurrentFolder) selectFolderFromQueue(fcQueue[0]);
      }
    });
  }
  if (btnBackFolderCompressor) {
    btnBackFolderCompressor.addEventListener('click', () => closeSub(subViewFolderCompressor));
  }

  // Mode selection
  document.querySelectorAll('.fc-mode-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.fc-mode-card').forEach(c => {
        c.classList.remove('active');
        c.style.background = 'rgba(255,255,255,0.05)';
        c.style.borderColor = 'rgba(255,255,255,0.1)';
        c.querySelector('div:last-child').style.color = 'var(--text-muted)';
      });
      card.classList.add('active');
      card.style.background = 'rgba(0,136,255,0.1)';
      card.style.borderColor = 'var(--primary)';
      card.querySelector('div:last-child').style.color = 'var(--primary)';
      fcCurrentMode = card.getAttribute('data-mode');
    });
  });

  if (btnFcSelectFolder) {
    btnFcSelectFolder.addEventListener('click', async () => {
      if (!window.electronAPI) return;
      
      const folderPath = await window.electronAPI.fcSelectFolder();
      if (!folderPath) return;

      const folderName = folderPath.split('\\').pop() || folderPath;
      const newFolder = { name: folderName, path: folderPath };
      
      if (!fcQueue.find(f => f.path === folderPath)) {
        fcQueue.push(newFolder);
        localStorage.setItem('fcQueue', JSON.stringify(fcQueue));
      }
      
      selectFolderFromQueue(newFolder);
    });
  }

  function startFcProgress() {
    btnFcCompress.disabled = true;
    btnFcUncompress.disabled = true;
    btnFcSelectFolder.disabled = true;
    fcProgressContainer.style.display = 'block';
    fcProgressBar.style.width = '0%';
    fcProgressPercent.innerText = '0%';
    fcStatusIndicator.style.background = '#eba334';
    fcStatusText.innerText = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_status_compressing']) ? currentDictionary['fc_status_compressing'] : 'Compressing...';
  }

  if (window.electronAPI && window.electronAPI.onFcProgress) {
    window.electronAPI.onFcProgress((data) => {
      if (fcTotalFiles > 0) {
        let percent = Math.min(100, Math.round((data.processedFiles / fcTotalFiles) * 100));
        fcProgressBar.style.width = `${percent}%`;
        fcProgressPercent.innerText = `${percent}%`;
      }
    });
  }

  function endFcProgress(success, message, isCompress = true) {
    btnFcCompress.disabled = false;
    btnFcUncompress.disabled = false;
    btnFcSelectFolder.disabled = false;
    
    if (success) {
      fcProgressBar.style.width = '100%';
      fcProgressPercent.innerText = '100%';
      fcStatusIndicator.style.background = 'var(--success)';
      fcStatusText.innerText = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_status_done']) ? currentDictionary['fc_status_done'] : 'Finished';
      showToast((typeof currentDictionary !== 'undefined' && currentDictionary['fc_success_msg']) ? currentDictionary['fc_success_msg'] : 'İşlem başarıyla tamamlandı!');
      
      // Re-analyze after completion
      if (fcCurrentFolder) {
        const targetFolder = fcCurrentFolder;
        setTimeout(async () => {
          const foundFolder = fcQueue.find(f => f.path === targetFolder);
          if (foundFolder) {
            await selectFolderFromQueue(foundFolder);
          }
          if (isCompress) {
            const history = safeJsonParse(localStorage.getItem('fcHistory'), []);
            history.push({
               path: targetFolder,
               originalSize: fcUncompressedSize.innerText,
               compressedSize: fcCompressedSize ? fcCompressedSize.innerText : '-',
               savings: fcSavingsPercent ? fcSavingsPercent.innerText : '',
               algorithm: fcCurrentMode,
               date: new Date().toLocaleString()
            });
            localStorage.setItem('fcHistory', JSON.stringify(history));
            if (typeof renderFcHistory === 'function') renderFcHistory();
          }
        }, 500);
      }
    } else {
      fcStatusIndicator.style.background = '#ff4757';
      fcStatusText.innerText = 'Error';
      showToast('Hata: ' + message, 'error');
    }
  }

  if (btnFcCompress) {
    btnFcCompress.addEventListener('click', async () => {
      if (!fcCurrentFolder || !window.electronAPI) return;
      startFcProgress();
      try {
        const res = await window.electronAPI.fcCompressFolder(fcCurrentFolder, fcCurrentMode, false);
        endFcProgress(res.success, res.message, true);
      } catch (err) {
        endFcProgress(false, err.message, true);
      }
    });
  }

  if (btnFcUncompress) {
    btnFcUncompress.addEventListener('click', async () => {
      if (!fcCurrentFolder || !window.electronAPI) return;
      startFcProgress();
      fcStatusText.innerText = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_status_uncompressing']) ? currentDictionary['fc_status_uncompressing'] : 'Uncompressing...';
      try {
        const res = await window.electronAPI.fcUncompressFolder(fcCurrentFolder);
        endFcProgress(res.success, res.message, false);
      } catch (err) {
        endFcProgress(false, err.message, false);
      }
    });
  }


  // --- Folder Compressor History ---
  const subViewFcHistory = document.getElementById('subview-fc-history');
  const btnOpenFcHistory = document.getElementById('btn-open-fc-history');
  const btnBackFcHistory = document.getElementById('btn-back-fc-history');
  const btnClearFcHistory = document.getElementById('btn-clear-fc-history');
  const fcHistoryList = document.getElementById('fc-history-list');

  if (btnOpenFcHistory && subViewFcHistory) {
    btnOpenFcHistory.addEventListener('click', () => {
      openSub(subViewFcHistory);
      renderFcHistory();
    });

    btnBackFcHistory.addEventListener('click', () => {
      closeSub(subViewFcHistory);
    });

    btnClearFcHistory.addEventListener('click', () => {
      const history = safeJsonParse(localStorage.getItem('fcHistory'), []);
      if (history.length === 0) return;
      localStorage.removeItem('fcHistory');
      renderFcHistory();
      showToast('msg_history_cleared', 'success');
    });
  }

  function renderFcHistory() {
    if (!fcHistoryList) return;
    const history = safeJsonParse(localStorage.getItem('fcHistory'), []);
    fcHistoryList.innerHTML = '';
    
    if (history.length === 0) {
      if (btnClearFcHistory) btnClearFcHistory.disabled = true;
      const emptyText = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_history_empty']) ? currentDictionary['fc_history_empty'] : 'Henüz klasör sıkıştırmadınız. Geçmiş tertemiz!';
      fcHistoryList.innerHTML = `<div style="text-align:center; color:var(--text-muted); margin-top:40px;"><i class="fa-solid fa-folder-open" style="font-size:48px; margin-bottom:16px; opacity:0.5;"></i><p>${emptyText}</p></div>`;
      return;
    }
    
    if (btnClearFcHistory) btnClearFcHistory.disabled = false;
    
    // Reverse to show newest first
    [...history].reverse().forEach(item => {
      const card = document.createElement('div');
      card.className = 'glass-panel';
      card.style.padding = '20px';
      card.style.borderRadius = '12px';
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      card.style.gap = '12px';

      const tOrig = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_history_original']) ? currentDictionary['fc_history_original'] : 'Gerçek Boyut';
      const tComp = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_history_compressed']) ? currentDictionary['fc_history_compressed'] : 'Sıkıştırılmış Boyut';
      const tAlgo = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_history_algorithm']) ? currentDictionary['fc_history_algorithm'] : 'Algoritma';
      const tDate = (typeof currentDictionary !== 'undefined' && currentDictionary['fc_history_date']) ? currentDictionary['fc_history_date'] : 'Tarih';

      const safePath = escapeHtml(item.path);
      const safeDate = escapeHtml(item.date);
      const safeAlgo = escapeHtml(item.algorithm);
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <div style="flex:1; overflow:hidden;">
            <h3 style="margin:0; font-size:16px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${safePath}">${safePath}</h3>
            <span style="font-size:12px; color:var(--text-muted);">${tDate}: ${safeDate}</span>
          </div>
          <div style="background:rgba(0,136,255,0.1); color:var(--primary); padding:4px 12px; border-radius:20px; font-size:12px; font-weight:600;">
            ${tAlgo}: ${safeAlgo}
          </div>
        </div>
        <div style="display:flex; gap:24px; margin-top:8px; border-top:1px solid rgba(255,255,255,0.05); padding-top:12px;">
          <div><span style="color:var(--text-muted); font-size:12px;">${tOrig}</span><br><b style="font-size:14px;">${item.originalSize}</b></div>
          <div><span style="color:var(--text-muted); font-size:12px;">${tComp}</span><br><b style="font-size:14px; color:var(--primary);">${item.compressedSize} ${item.savings}</b></div>
        </div>
      `;
      fcHistoryList.appendChild(card);
    });
  }

  // -------------------------------------------------------------
  // Task Scheduler Logic
  // -------------------------------------------------------------
  const btnOpenTaskScheduler = document.getElementById('btn-open-task-scheduler');
  const btnBackTaskScheduler = document.getElementById('btn-back-task-scheduler');
  const subviewTaskScheduler = document.getElementById('subview-task-scheduler');
  
  if (btnOpenTaskScheduler && subviewTaskScheduler && btnBackTaskScheduler) {
    btnOpenTaskScheduler.addEventListener('click', () => {
      openSub(subviewTaskScheduler);
      loadTsTasks();
    });
    
    btnBackTaskScheduler.addEventListener('click', () => {
      closeSub(subviewTaskScheduler);
    });
  }

  const tsTriggerType = document.getElementById('ts-trigger-type');
  const tsTimeContainer = document.getElementById('ts-time-container');
  // btnTsSelectFile removed
  const tsFilePath = document.getElementById('ts-file-path');
  const btnTsCreate = document.getElementById('btn-ts-create');
  
  if (tsTriggerType) {
    tsTriggerType.addEventListener('change', () => {
      if (tsTriggerType.value === 'DAILY' || tsTriggerType.value === 'WEEKLY') {
        tsTimeContainer.style.display = 'block';
      } else {
        tsTimeContainer.style.display = 'none';
      }
    });
  }

  if (tsFilePath && window.electronAPI) {
    tsFilePath.addEventListener('click', async () => {
      const result = await window.electronAPI.tsSelectFile();
      if (result) {
        tsFilePath.value = result;
      }
    });
  }

  if (btnTsCreate && window.electronAPI) {
    btnTsCreate.addEventListener('click', async () => {
      const name = document.getElementById('ts-task-name').value.trim();
      const filePath = tsFilePath.value.trim();
      const triggerType = tsTriggerType.value;
      const time = document.getElementById('ts-time').value;

      if (!name || !filePath) {
        showToast('Please fill all required fields.', 'error');
        return;
      }

      btnTsCreate.disabled = true;
      btnTsCreate.textContent = '...';

      const res = await window.electronAPI.tsCreateTask({ name, filePath, triggerType, time });
      if (res && res.success) {
        showToast(t('ts_toast_created'), 'success');
        document.getElementById('ts-task-name').value = '';
        tsFilePath.value = '';
        loadTsTasks();
      } else {
        showToast(t('ts_toast_error').replace('{error}', res?.error || 'Unknown'), 'error');
      }

      btnTsCreate.disabled = false;
      btnTsCreate.textContent = t('ts_btn_save');
    });
  }

  window.deleteTsTask = async (taskName) => {
    if (!window.electronAPI) return;
    const res = await window.electronAPI.tsDeleteTask(taskName);
    if (res && res.success) {
      showToast(t('ts_toast_deleted'), 'success');
      loadTsTasks();
    } else {
      showToast(t('ts_toast_error').replace('{error}', res?.error || 'Unknown'), 'error');
    }
  };

  window.runTsTask = async (taskName) => {
    if (!window.electronAPI) return;
    const res = await window.electronAPI.tsRunTask(taskName);
    if (res && res.success) {
      showToast(t('ts_toast_run'), 'success');
    } else {
      showToast(t('ts_toast_error').replace('{error}', res?.error || 'Unknown'), 'error');
    }
  };

  async function loadTsTasks() {
    if (!window.electronAPI) return;
    const listContainer = document.getElementById('ts-list-container');
    if (!listContainer) return;
    
    listContainer.innerHTML = '<div style="text-align:center; padding:32px; color:var(--text-muted);">...</div>';

    const res = await window.electronAPI.tsListTasks();
    if (!res || !res.success || !res.data || res.data.length === 0) {
      listContainer.innerHTML = `<div style="text-align:center; padding:32px; color:var(--text-muted); font-size:14px;" data-i18n="ts_no_tasks">${t('ts_no_tasks')}</div>`;
      return;
    }

    let html = '';
    const getT = (key, fallback) => (window.appTranslations && window.appTranslations[key]) ? window.appTranslations[key] : fallback;

    for (const task of res.data) {
      // Translate Status
      let displayStatus = task.status;
      if (displayStatus.toLowerCase() === 'ready') displayStatus = getT('ts_status_ready', 'Hazır');
      else if (displayStatus.toLowerCase() === 'running') displayStatus = getT('ts_status_running', 'Çalışıyor');
      else if (displayStatus.toLowerCase() === 'disabled') displayStatus = getT('ts_status_disabled', 'Devre Dışı');
      
      // Translate Trigger
      let displayTrigger = task.scheduleType || '';
      if (displayTrigger.toLowerCase().includes('daily')) displayTrigger = getT('ts_trigger_type_daily', 'Her gün');
      else if (displayTrigger.toLowerCase().includes('weekly')) displayTrigger = getT('ts_trigger_type_weekly', 'Her hafta');
      else if (displayTrigger.toLowerCase().includes('logon')) displayTrigger = getT('ts_trigger_type_logon', 'Oturum açıldığında');
      else if (displayTrigger.toLowerCase().includes('startup') || displayTrigger.toLowerCase().includes('start up')) displayTrigger = getT('ts_trigger_type_startup', 'Açılışta');
      
      if (task.startTime && task.startTime !== 'N/A' && task.startTime !== '') {
        displayTrigger += ` (${task.startTime.substring(0, 5)})`;
      }

      const safeDisplayName = escapeHtml(task.taskName.replace(/^UToolbox_/, ''));
      const safeTaskNameAttr = escapeHtml(task.taskName);
      const safeNextRun = escapeHtml(task.nextRunTime);
      const safeStatus = escapeHtml(displayStatus);
      const safeTrigger = escapeHtml(displayTrigger);
      const safeRunCmd = escapeHtml(task.taskToRun);

      html += `
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.05); border-radius:8px; padding:16px;">
          <div>
            <div style="font-weight:600; font-size:15px; color:var(--text-main); margin-bottom:6px;">${safeDisplayName}</div>
            <div style="font-size:13px; color:var(--text-muted); margin-bottom:4px;">
              <span style="color:var(--primary); font-weight:500;" data-i18n="ts_next_run">${getT('ts_next_run', 'Sonraki Çalışma:')}</span> ${safeNextRun}
              <span style="margin: 0 6px;">|</span> 
              <span style="color:#00f2fe; font-weight:500;" data-i18n="ts_status">${getT('ts_status', 'Durum:')}</span> ${safeStatus}
              ${safeTrigger ? `<span style="margin: 0 6px;">|</span> <span style="color:#00f2fe; font-weight:500;" data-i18n="ts_trigger_label">${getT('ts_trigger_label', 'Tetikleyici:')}</span> ${safeTrigger}` : ''}
            </div>
            <div style="font-size:12px; color:var(--text-muted); font-family:monospace; background:rgba(0,0,0,0.2); padding:4px 8px; border-radius:4px; margin-top:6px; display:inline-block; max-width:500px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${safeRunCmd}">
              ${safeRunCmd}
            </div>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-secondary btn-ts-run" style="font-size:12px; padding:6px 12px; white-space:nowrap;" data-task="${safeTaskNameAttr}" data-i18n="ts_btn_run_now">${getT('ts_btn_run_now', 'Şimdi Çalıştır')}</button>
            <button class="btn btn-danger btn-ts-delete" style="font-size:12px; padding:6px 12px; white-space:nowrap;" data-task="${safeTaskNameAttr}" data-i18n="ts_btn_delete">${getT('ts_btn_delete', 'Sil')}</button>
          </div>
        </div>
      `;
    }
    listContainer.innerHTML = html;
    listContainer.querySelectorAll('.btn-ts-run').forEach(btn => {
      btn.addEventListener('click', () => window.runTsTask(btn.getAttribute('data-task')));
    });
    listContainer.querySelectorAll('.btn-ts-delete').forEach(btn => {
      btn.addEventListener('click', () => window.deleteTsTask(btn.getAttribute('data-task')));
    });
  }

  // --- Quick App Installer (Winget) ---
  const btnOpenQuickInstall = document.getElementById('btn-open-quick-install');
  const btnBackQuickInstall = document.getElementById('btn-back-quick-install');
  const subviewQuickInstall = document.getElementById('subview-quick-install');
  const btnQuickInstallStart = document.getElementById('btn-quick-install-start');
  const qiProgressContainer = document.getElementById('qi-progress-container');
  const qiProgressLog = document.getElementById('qi-progress-log');

  const curatedApps = [
    { id: 'Google.Chrome', name: 'Google Chrome', category: 'cat_browsers', match: ['Google.Chrome', 'Google Chrome'] },
    { id: 'Mozilla.Firefox', name: 'Mozilla Firefox', category: 'cat_browsers', match: ['Mozilla.Firefox', 'Mozilla Firefox'] },
    { id: 'Brave.Brave', name: 'Brave', category: 'cat_browsers', match: ['Brave.Brave', 'Brave-Browser', 'BraveSoftware'] },
    { id: 'Opera.Opera', name: 'Opera', category: 'cat_browsers', match: ['Opera.Opera', 'Opera Stable', 'Opera GX'] },
    { id: 'VivaldiTechnologies.Vivaldi', name: 'Vivaldi', category: 'cat_browsers', match: ['VivaldiTechnologies.Vivaldi', 'Vivaldi'] },
    { id: 'Zen-Team.Zen-Browser', name: 'Zen Browser', category: 'cat_browsers', match: ['Zen-Team.Zen-Browser', 'Zen Browser', 'zen.exe'] },
    { id: 'ImputNet.Helium', name: 'Helium', category: 'cat_browsers', match: ['ImputNet.Helium', 'Helium'] },
    
    { id: 'Discord.Discord', name: 'Discord', category: 'cat_social', match: ['Discord.Discord', 'Discord'] },
    { id: 'Zoom.Zoom', name: 'Zoom', category: 'cat_social', match: ['Zoom.Zoom', 'Zoom Workplace', 'Zoom Cloud Meetings'] },
    { id: 'SlackTechnologies.Slack', name: 'Slack', category: 'cat_social', match: ['SlackTechnologies.Slack', 'Slack'] },
    { id: 'Microsoft.Teams', name: 'Microsoft Teams', category: 'cat_social', match: ['Microsoft.Teams', 'Microsoft Teams', 'MSTeams'] },
    { id: 'Telegram.TelegramDesktop', name: 'Telegram', category: 'cat_social', match: ['Telegram.TelegramDesktop', 'Telegram Desktop'] },
    { id: 'WhatsApp.WhatsApp', name: 'WhatsApp', category: 'cat_social', match: ['WhatsApp.WhatsApp', 'WhatsAppDesktop', 'WhatsApp'] },
    { id: 'Mozilla.Thunderbird', name: 'Thunderbird', category: 'cat_social', match: ['Mozilla.Thunderbird', 'Mozilla Thunderbird', 'Thunderbird'] },

    { id: 'Valve.Steam', name: 'Steam', category: 'cat_games', match: ['Valve.Steam', 'Steam'] },
    { id: 'EpicGames.EpicGamesLauncher', name: 'Epic Games', category: 'cat_games', match: ['EpicGames.EpicGamesLauncher', 'Epic Games Launcher'] },
    { id: 'GOG.Galaxy', name: 'GOG Galaxy', category: 'cat_games', match: ['GOG.Galaxy', 'GOG GALAXY'] },
    { id: 'ElectronicArts.EADesktop', name: 'EA app', category: 'cat_games', match: ['ElectronicArts.EADesktop', 'EA app', 'EA Desktop'] },
    { id: 'Ubisoft.Connect', name: 'Ubisoft Connect', category: 'cat_games', match: ['Ubisoft.Connect', 'Ubisoft Connect'] },
    { id: 'Blizzard.BattleNet', name: 'Battle.net', category: 'cat_games', match: ['Blizzard.BattleNet', 'Battle.net'] },

    { id: 'Spotify.Spotify', name: 'Spotify', category: 'cat_media', match: ['Spotify.Spotify', 'Spotify'] },
    { id: 'VideoLAN.VLC', name: 'VLC Media Player', category: 'cat_media', match: ['VideoLAN.VLC', 'VLC media player'] },
    { id: 'CodecGuide.K-LiteCodecPack.Standard', name: 'K-Lite Codec Pack', category: 'cat_media', match: ['CodecGuide.K-LiteCodecPack', 'K-Lite Codec Pack'] },
    { id: 'OBSProject.OBSStudio', name: 'OBS Studio', category: 'cat_media', match: ['OBSProject.OBSStudio', 'OBS Studio'] },
    { id: 'ShareX.ShareX', name: 'ShareX', category: 'cat_media', match: ['ShareX.ShareX', 'ShareX'] },
    { id: 'GIMP.GIMP', name: 'GIMP', category: 'cat_media', match: ['GIMP.GIMP', 'GIMP 2'] },
    { id: 'dotPDN.PaintDotNet', name: 'Paint.NET', category: 'cat_media', match: ['dotPDN.PaintDotNet', 'paint.net'] },
    { id: 'Audacity.Audacity', name: 'Audacity', category: 'cat_media', match: ['Audacity.Audacity', 'Audacity'] },
    { id: 'Figma.Figma', name: 'Figma', category: 'cat_media', match: ['Figma.Figma', 'Figma'] },
    { id: 'BlenderFoundation.Blender', name: 'Blender', category: 'cat_media', match: ['BlenderFoundation.Blender', 'Blender'] },

    { id: 'voidtools.Everything', name: 'Everything', category: 'cat_tools', match: ['voidtools.Everything', 'Everything'] },
    { id: '7zip.7zip', name: '7-Zip', category: 'cat_tools', match: ['7zip.7zip', '7-Zip'] },
    { id: 'RARLab.WinRAR', name: 'WinRAR', category: 'cat_tools', match: ['RARLab.WinRAR', 'WinRAR'] },
    { id: 'GeekUninstaller.GeekUninstaller', name: 'Geek Uninstaller', category: 'cat_tools', match: ['GeekUninstaller.GeekUninstaller', 'Geek Uninstaller'] },
    { id: 'Microsoft.PowerToys', name: 'PowerToys', category: 'cat_tools', match: ['Microsoft.PowerToys', 'PowerToys'] },
    { id: 'Rufus.Rufus', name: 'Rufus', category: 'cat_tools', match: ['Rufus.Rufus', 'Rufus'] },
    { id: 'AnyDeskSoftwareGmbH.AnyDesk', name: 'AnyDesk', category: 'cat_tools', match: ['AnyDeskSoftwareGmbH.AnyDesk', 'AnyDesk'] },
    { id: 'TeamViewer.TeamViewer', name: 'TeamViewer', category: 'cat_tools', match: ['TeamViewer.TeamViewer', 'TeamViewer'] },
    { id: 'qBittorrent.qBittorrent', name: 'qBittorrent', category: 'cat_tools', match: ['qBittorrent.qBittorrent', 'qBittorrent'] },

    { id: 'Notepad++.Notepad++', name: 'Notepad++', category: 'cat_dev', match: ['Notepad++.Notepad++', 'Notepad++'] },
    { id: 'Microsoft.VisualStudioCode', name: 'VS Code', category: 'cat_dev', match: ['Microsoft.VisualStudioCode', 'Visual Studio Code'] },
    { id: 'Git.Git', name: 'Git', category: 'cat_dev', match: ['Git.Git', 'Git'] },
    { id: 'GitHub.GitHubDesktop', name: 'GitHub Desktop', category: 'cat_dev', match: ['GitHub.GitHubDesktop', 'GitHub Desktop'] },
    { id: 'Termius.Termius', name: 'Termius', category: 'cat_dev', match: ['Termius.Termius', 'Termius'] },
    { id: 'Docker.DockerDesktop', name: 'Docker Desktop', category: 'cat_dev', match: ['Docker.DockerDesktop', 'Docker Desktop'] },
    { id: 'OpenJS.NodeJS', name: 'Node.js', category: 'cat_dev', match: ['OpenJS.NodeJS', 'Node.js'] },
    { id: 'Python.Python.3.12', name: 'Python 3.12', category: 'cat_dev', match: ['Python.Python.3', 'Python 3.'] },

    { id: 'Notion.Notion', name: 'Notion', category: 'cat_cloud', match: ['Notion.Notion', 'Notion'] },
    { id: 'Obsidian.Obsidian', name: 'Obsidian', category: 'cat_cloud', match: ['Obsidian.Obsidian', 'Obsidian'] },
    { id: 'Google.GoogleDrive', name: 'Google Drive', category: 'cat_cloud', match: ['Google.GoogleDrive', 'Google Drive'] },
    { id: 'Dropbox.Dropbox', name: 'Dropbox', category: 'cat_cloud', match: ['Dropbox.Dropbox', 'Dropbox'] },
    { id: 'TheDocumentFoundation.LibreOffice', name: 'LibreOffice', category: 'cat_cloud', match: ['TheDocumentFoundation.LibreOffice', 'LibreOffice'] },

    { id: 'Bitwarden.Bitwarden', name: 'Bitwarden', category: 'cat_security', match: ['Bitwarden.Bitwarden', 'Bitwarden'] },
    { id: 'Malwarebytes.Malwarebytes', name: 'Malwarebytes', category: 'cat_security', match: ['Malwarebytes.Malwarebytes', 'Malwarebytes'] },
    { id: 'ProtonTechnologies.ProtonVPN', name: 'Proton VPN', category: 'cat_security', match: ['ProtonTechnologies.ProtonVPN', 'Proton VPN', 'ProtonVPN'] },
    { id: 'Cloudflare.Warp', name: 'Cloudflare WARP', category: 'cat_security', match: ['Cloudflare.Warp', 'Cloudflare WARP'] }
  ];

  let installedAppIds = new Set();

  function updateQuickInstallButtonState() {
    const activeCheckboxes = document.querySelectorAll('.qi-checkbox:checked:not(:disabled)');
    if (btnQuickInstallStart) {
      btnQuickInstallStart.disabled = (activeCheckboxes.length === 0);
    }
  }

  function renderQuickInstallGrid() {
    const container = document.getElementById('qi-apps-grid');
    if (!container) return;

    const grouped = {};
    curatedApps.forEach(app => {
      if (!grouped[app.category]) grouped[app.category] = [];
      grouped[app.category].push(app);
    });

    const installedText = currentDictionary.qi_installed || 'Yüklü';
    const alreadyInstalledTip = currentDictionary.qi_already_installed_tip || 'Bu program sisteminizde zaten yüklü';

    let html = '';
    for (const [category, apps] of Object.entries(grouped)) {
      const catTitle = currentDictionary[category] || category;
      html += `<div class="qi-category-header" style="grid-column: 1 / -1; margin-top:16px; margin-bottom:6px; border-bottom:1px solid var(--panel-border); padding-bottom:4px;">
                 <h3 style="font-size:15px; color:var(--primary); margin:0; text-transform:uppercase; letter-spacing:0.5px;" data-i18n="${category}">${catTitle}</h3>
               </div>`;
      apps.forEach(app => {
        const isInstalled = installedAppIds.has(app.id);
        if (isInstalled) {
          html += `
            <div class="qi-card qi-card-installed" id="card-${app.id.replace(/\./g, '-')}" title="${alreadyInstalledTip}">
              <div style="display:flex; align-items:center; gap:10px; width:100%;">
                <input type="checkbox" class="qi-checkbox" value="${app.id}" id="chk-${app.id}" disabled style="width:16px; height:16px; cursor:not-allowed; opacity:0.4; flex-shrink:0;">
                <label style="cursor:default; margin:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex-grow:1;">
                  <span style="font-weight:600; font-size:14px; color:var(--text-muted);">${app.name}</span>
                </label>
                <span class="badge-installed"><i class="fa-solid fa-check"></i> <span>${installedText}</span></span>
              </div>
            </div>
          `;
        } else {
          html += `
            <div class="qi-card" id="card-${app.id.replace(/\./g, '-')}">
              <input type="checkbox" class="qi-checkbox" value="${app.id}" id="chk-${app.id}" style="width:16px; height:16px; accent-color:var(--primary); cursor:pointer; flex-shrink:0;">
              <label for="chk-${app.id}" style="display:flex; align-items:center; gap:10px; cursor:pointer; width:100%; margin:0;">
                <span style="font-weight:600; font-size:14px; color:var(--text-main);">${app.name}</span>
              </label>
            </div>
          `;
        }
      });
    }
    container.innerHTML = html;

    container.querySelectorAll('.qi-checkbox:not(:disabled)').forEach(cb => {
      cb.addEventListener('change', updateQuickInstallButtonState);
    });

    updateQuickInstallButtonState();
  }

  async function loadQuickInstallApps() {
    const scanningBanner = document.getElementById('qi-scanning-banner');
    const summaryBanner = document.getElementById('qi-installed-summary');
    const summaryText = document.getElementById('qi-installed-summary-text');

    if (scanningBanner) scanningBanner.classList.remove('hidden');
    if (summaryBanner) summaryBanner.classList.add('hidden');
    if (btnQuickInstallStart) btnQuickInstallStart.disabled = true;

    // Render initial grid while scanning
    renderQuickInstallGrid();

    if (window.electronAPI && window.electronAPI.getInstalledApps) {
      try {
        const res = await window.electronAPI.getInstalledApps(curatedApps);
        if (res && res.success && res.installedIds) {
          installedAppIds = new Set(res.installedIds);
        }
      } catch (e) {
        console.error('Error fetching installed apps:', e);
      }
    }

    if (scanningBanner) scanningBanner.classList.add('hidden');

    if (summaryBanner && summaryText) {
      const installedCount = installedAppIds.size;
      const totalCount = curatedApps.length;
      let statTemplate = currentDictionary.qi_installed_stats || '{installed} / {total} program sisteminizde zaten kurulu';
      summaryText.innerText = statTemplate.replace('{installed}', installedCount).replace('{total}', totalCount);
      summaryBanner.classList.remove('hidden');
    }

    // Re-render grid with installed states
    renderQuickInstallGrid();
  }

  if (btnOpenQuickInstall && btnBackQuickInstall && subviewQuickInstall) {
    btnOpenQuickInstall.addEventListener('click', () => {
      openSub(subviewQuickInstall);
      loadQuickInstallApps();
    });
    btnBackQuickInstall.addEventListener('click', () => closeSub(subviewQuickInstall));
  }

  const btnQiProgressClose = document.getElementById('btn-qi-progress-close');
  if (btnQiProgressClose) {
    btnQiProgressClose.addEventListener('click', () => {
      if (qiProgressContainer) qiProgressContainer.style.display = 'none';
    });
  }

  if (btnQuickInstallStart) {
    btnQuickInstallStart.addEventListener('click', async () => {
      const checkboxes = document.querySelectorAll('.qi-checkbox:checked:not(:disabled)');
      const selectedIds = Array.from(checkboxes).map(cb => cb.value);
      
      if (selectedIds.length === 0) {
        showToast(currentDictionary['msg_no_selection'] || 'Please select at least one item!', 'warning');
        return;
      }
      
      btnQuickInstallStart.disabled = true;
      if (qiProgressContainer) qiProgressContainer.style.display = 'flex';
      if (qiProgressLog) qiProgressLog.innerHTML = `<div style="color:#08a4ff;">Starting installation for ${selectedIds.length} apps...</div>`;
      
      await window.electronAPI.quickInstall(selectedIds);
      
      btnQuickInstallStart.disabled = false;
      showToast(currentDictionary['msg_tweak_applied'] || 'Installation process completed!', 'success');
      
      // Reload installed list to refresh UI
      loadQuickInstallApps();

      // 5 saniye sonra popup'ı otomatik kapat
      setTimeout(() => {
        if (qiProgressContainer && qiProgressContainer.style.display !== 'none') {
          qiProgressContainer.style.display = 'none';
        }
      }, 5000);
    });
  }

  if (window.electronAPI && window.electronAPI.onQuickInstallProgress) {
    window.electronAPI.onQuickInstallProgress((data) => {
      const { status, appId, error, text: outText } = data;
      let color = '#fff';
      let text = '';
      
      const appName = curatedApps.find(a => a.id === appId)?.name || appId;
      
      if (!qiProgressLog) return;

      if (status === 'output') {
         let outDiv = document.getElementById('qi-out-' + appId.replace(/\./g, '-'));
         if (!outDiv) {
           outDiv = document.createElement('div');
           outDiv.id = 'qi-out-' + appId.replace(/\./g, '-');
           outDiv.style.color = '#888';
           outDiv.style.marginLeft = '12px';
           outDiv.style.fontSize = '12px';
           qiProgressLog.appendChild(outDiv);
         }
         // Process output
         let lines = outText.split(/[\r\n]+/).map(l => l.trim()).filter(l => l.length > 1 && /[a-zA-Z0-9]/.test(l));
         if (lines.length > 0) {
           let lastLine = lines[lines.length - 1];
           outDiv.innerText = '> ' + lastLine.substring(0, 80) + (lastLine.length > 80 ? '...' : '');
           
           // Add UAC warning if it's installing
           if (lastLine.includes('Starting package install')) {
              let uacWarn = document.getElementById('uac-warn-' + appId.replace(/\./g, '-'));
              if (!uacWarn) {
                 uacWarn = document.createElement('div');
                 uacWarn.id = 'uac-warn-' + appId.replace(/\./g, '-');
                 uacWarn.style.color = '#ffcc00';
                 uacWarn.style.marginTop = '4px';
                 uacWarn.style.fontSize = '12px';
                 uacWarn.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> Lütfen görev çubuğunda yanıp sönen bir Yönetici İzni (UAC) kalkanı olup olmadığını kontrol edin!';
                 outDiv.appendChild(uacWarn);
              }
           }
         }
         qiProgressLog.scrollTop = qiProgressLog.scrollHeight;
         return;
      }

      if (status === 'installing') {
        color = '#ff9900';
        text = `[INSTALLING] Downloading and installing ${appName}...`;
      } else if (status === 'success') {
        color = '#00cc99';
        text = `[SUCCESS] ${appName} installed successfully!`;
        installedAppIds.add(appId);
        // remove output div
        let outDiv = document.getElementById('qi-out-' + appId.replace(/\./g, '-'));
        if (outDiv) outDiv.remove();
      } else if (status === 'error') {
        color = '#ff4757';
        text = `[ERROR] Failed to install ${appName}: ${error}`;
      }
      
      const logLine = document.createElement('div');
      logLine.style.color = color;
      logLine.style.marginTop = '4px';
      logLine.textContent = text;
      qiProgressLog.appendChild(logLine);
      qiProgressLog.scrollTop = qiProgressLog.scrollHeight;
    });
  }

  // --- Version & Auto-Updater UI Integration ---
  if (window.electronAPI && window.electronAPI.getAppVersion) {
    window.electronAPI.getAppVersion().then(v => {
      window.appVersion = v;
      const versionNum = document.getElementById('updater-version-number');
      if (versionNum) versionNum.textContent = 'v' + v;
      const sidebarVersionNum = document.getElementById('sidebar-version-number');
      if (sidebarVersionNum) sidebarVersionNum.textContent = 'v' + v;
    });
  }

  const btnUpdaterAction = document.getElementById('btn-updater-action');
  const updaterStatusText = document.getElementById('updater-status-text');
  const updaterProgressContainer = document.getElementById('updater-progress-container');
  const updaterProgressFill = document.getElementById('updater-progress-fill');

  let updateState = 'idle'; // idle | checking | available | downloading | ready | error

  if (btnUpdaterAction && window.electronAPI) {
    btnUpdaterAction.addEventListener('click', async () => {
      if (updateState === 'ready') {
        if (window.electronAPI.quitAndInstall) {
          window.electronAPI.quitAndInstall();
        }
        return;
      }

      if (updateState === 'checking' || updateState === 'downloading') return;

      // Check for updates
      updateState = 'checking';
      btnUpdaterAction.disabled = true;
      const checkingText = (currentDictionary && currentDictionary['updater_checking']) || 'Denetleniyor...';
      btnUpdaterAction.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><span class="i18n-text">${checkingText}</span>`;

      try {
        const res = await window.electronAPI.checkForUpdates();
        if (!res || !res.success) {
          updateState = 'idle';
          btnUpdaterAction.disabled = false;
          const defaultBtnText = (currentDictionary && currentDictionary['updater_check_btn']) || 'Güncellemeleri Denetle';
          btnUpdaterAction.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i><span class="i18n-text">${defaultBtnText}</span>`;
          if (updaterStatusText) {
            const prefix = (currentDictionary && currentDictionary['updater_version_prefix']) || 'Sürüm:';
            updaterStatusText.innerHTML = `<span>${prefix}</span> <span id="updater-version-number">v${window.appVersion || '0.0.7'}</span>`;
          }
          const errDetail = res?.error ? ((currentDictionary && currentDictionary['updater_error_toast']) ? currentDictionary['updater_error_toast'].replace('{error}', res.error) : `Güncelleme hatası: ${res.error}`) : ((currentDictionary && currentDictionary['updater_error']) || 'Güncelleme denetlenemedi.');
          showToast(errDetail, 'error');
        }
      } catch (err) {
        updateState = 'idle';
        btnUpdaterAction.disabled = false;
        const defaultBtnText = (currentDictionary && currentDictionary['updater_check_btn']) || 'Güncellemeleri Denetle';
        btnUpdaterAction.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i><span class="i18n-text">${defaultBtnText}</span>`;
        if (updaterStatusText) {
          const prefix = (currentDictionary && currentDictionary['updater_version_prefix']) || 'Sürüm:';
          updaterStatusText.innerHTML = `<span>${prefix}</span> <span id="updater-version-number">v${window.appVersion || '0.0.7'}</span>`;
        }
        showToast('Hata: ' + (err.message || err), 'error');
      }
    });

    if (window.electronAPI.onUpdaterEvent) {
      window.electronAPI.onUpdaterEvent((event) => {
        if (!event) return;

        if (event.type === 'update-not-available') {
          updateState = 'idle';
          btnUpdaterAction.disabled = false;
          const defaultBtnText = (currentDictionary && currentDictionary['updater_check_btn']) || 'Güncellemeleri Denetle';
          btnUpdaterAction.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i><span class="i18n-text">${defaultBtnText}</span>`;
          
          if (updaterStatusText) {
            const upToDateText = (currentDictionary && currentDictionary['updater_up_to_date_toast']) || 'Uygulamanız güncel!';
            updaterStatusText.innerHTML = `<span style="color: var(--success, #00cc99);"><i class="fa-solid fa-circle-check" style="margin-right: 4px;"></i>${upToDateText}</span> <span style="color:var(--text-muted); font-size:12px;">(v${window.appVersion || '0.0.7'})</span>`;
          }
          showToast((currentDictionary && currentDictionary['updater_up_to_date_toast']) || 'Uygulamanız güncel!', 'success');
        } else if (event.type === 'update-available') {
          updateState = 'downloading';
          const newVer = event.info?.version || '';
          const msg = (currentDictionary && currentDictionary['updater_new_found'])
            ? currentDictionary['updater_new_found'].replace('{version}', newVer)
            : `Yeni sürüm bulundu (${newVer}). İndiriliyor...`;
          
          btnUpdaterAction.disabled = true;
          const dlText = (currentDictionary && currentDictionary['updater_downloading']) || 'İndiriliyor...';
          btnUpdaterAction.innerHTML = `<i class="fa-solid fa-cloud-arrow-down fa-bounce"></i><span class="i18n-text">${dlText}</span>`;
          
          if (updaterProgressContainer) updaterProgressContainer.classList.remove('hidden');
          if (updaterProgressFill) updaterProgressFill.style.width = '0%';
          if (updaterStatusText) {
            updaterStatusText.innerHTML = `<span style="color: var(--primary);"><i class="fa-solid fa-cloud-arrow-down" style="margin-right:4px;"></i>v${newVer} ${dlText}</span>`;
          }
          showToast(msg, 'info');

          // Trigger download if available
          if (window.electronAPI.downloadUpdate) {
            window.electronAPI.downloadUpdate();
          }
        } else if (event.type === 'download-progress') {
          updateState = 'downloading';
          const percent = Math.round(event.progress?.percent || 0);
          if (updaterProgressFill) updaterProgressFill.style.width = `${percent}%`;
          const progText = (currentDictionary && currentDictionary['updater_downloading_progress'])
            ? currentDictionary['updater_downloading_progress'].replace('{percent}', percent)
            : `İndiriliyor... %${percent}`;
          btnUpdaterAction.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i><span class="i18n-text">${progText}</span>`;
        } else if (event.type === 'update-downloaded') {
          updateState = 'ready';
          btnUpdaterAction.disabled = false;
          const restartText = (currentDictionary && currentDictionary['updater_restart_btn']) || 'Yeniden Başlat ve Kur';
          btnUpdaterAction.innerHTML = `<i class="fa-solid fa-arrow-rotate-right"></i><span class="i18n-text">${restartText}</span>`;
          if (updaterProgressFill) updaterProgressFill.style.width = '100%';
          if (updaterStatusText) {
            const readyText = (currentDictionary && currentDictionary['updater_ready']) || 'Güncelleme hazır.';
            updaterStatusText.innerHTML = `<span style="color: var(--success, #00cc99);"><i class="fa-solid fa-circle-check" style="margin-right: 4px;"></i>${readyText}</span>`;
          }
          showToast((currentDictionary && currentDictionary['updater_ready_toast']) || 'Yeni sürüm indirildi! Kurmak için butona tıklayın.', 'success');
        } else if (event.type === 'error') {
          updateState = 'idle';
          btnUpdaterAction.disabled = false;
          const defaultBtnText = (currentDictionary && currentDictionary['updater_check_btn']) || 'Güncellemeleri Denetle';
          btnUpdaterAction.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i><span class="i18n-text">${defaultBtnText}</span>`;
          if (updaterProgressContainer) updaterProgressContainer.classList.add('hidden');
          if (updaterStatusText) {
            const prefix = (currentDictionary && currentDictionary['updater_version_prefix']) || 'Sürüm:';
            updaterStatusText.innerHTML = `<span>${prefix}</span> <span id="updater-version-number">v${window.appVersion || '0.0.7'}</span>`;
          }
          const errMsg = (currentDictionary && currentDictionary['updater_error_toast'])
            ? currentDictionary['updater_error_toast'].replace('{error}', event.error || '')
            : `Güncelleme hatası: ${event.error || ''}`;
          showToast(errMsg, 'error');
        }
      });
    }
  }

  // Clamping validation for shutdown inputs
  ['shut-hrs', 'shut-mins', 'shut-smart-mb', 'shut-smart-dur', 'shut-smart-delay'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => {
        if (el.value === '') return;
        const val = parseFloat(el.value);
        if (el.hasAttribute('max')) {
          const max = parseFloat(el.getAttribute('max'));
          if (val > max) el.value = max;
        }
        if (el.hasAttribute('min')) {
          const min = parseFloat(el.getAttribute('min'));
          if (val < min) el.value = min;
        }
      });
    }
  });

  // -------------------------------------------------------------
  // Smart DNS Benchmark & Switcher Logic
  // -------------------------------------------------------------
  const btnOpenDnsBenchmark = document.getElementById('btn-open-dns-benchmark');
  const btnBackDnsBenchmark = document.getElementById('btn-back-dns-benchmark');
  const subviewDnsBenchmark = document.getElementById('subview-dns-benchmark');

  const dnsActiveAdapterName = document.getElementById('dns-active-adapter-name');
  const dnsCurrentVal = document.getElementById('dns-current-val');
  const btnStartDnsRace = document.getElementById('btn-start-dns-race');
  const btnResetDhcpDns = document.getElementById('btn-reset-dhcp-dns');
  const btnFlushDnsCache = document.getElementById('btn-flush-dns-cache');
  const dnsStatusMessage = document.getElementById('dns-status-message');
  const dnsTestingSpinner = document.getElementById('dns-testing-spinner');
  const dnsProvidersContainer = document.getElementById('dns-providers-container');

  let currentNetworkInfo = null;
  let isDnsRaceRunning = false;

  const DNS_INFO_CACHE_KEY = 'dns_network_info_cache';
  try {
    const cachedDns = localStorage.getItem(DNS_INFO_CACHE_KEY);
    if (cachedDns) {
      currentNetworkInfo = JSON.parse(cachedDns);
      if (dnsActiveAdapterName && currentNetworkInfo.adapterName) {
        dnsActiveAdapterName.innerText = `${currentNetworkInfo.adapterName} (${currentNetworkInfo.adapterDesc || ''})`;
      }
    }
  } catch (e) {}

  const DEFAULT_PROVIDERS_UI = [
    {
      id: 'cloudflare',
      name: 'Cloudflare DNS',
      primary: '1.1.1.1',
      secondary: '1.0.0.1',
      tagTr: 'Ultra Hızlı • Gizlilik Odaklı',
      tagEn: 'Ultra Fast • Privacy Focused',
      icon: 'fa-bolt',
      color: '#f6821f'
    },
    {
      id: 'google',
      name: 'Google Public DNS',
      primary: '8.8.8.8',
      secondary: '8.8.4.4',
      tagTr: 'Küresel Ağ • Yüksek Güvenilirlik',
      tagEn: 'Global Network • High Reliability',
      icon: 'fa-globe',
      color: '#4285f4'
    },
    {
      id: 'quad9',
      name: 'Quad9 Security DNS',
      primary: '9.9.9.9',
      secondary: '149.112.112.112',
      tagTr: 'Zararlı Yazılım & Oltalama Koruması',
      tagEn: 'Malware & Phishing Protection',
      icon: 'fa-shield-halved',
      color: '#eb144c'
    },
    {
      id: 'adguard',
      name: 'AdGuard DNS',
      primary: '94.140.14.14',
      secondary: '94.140.15.15',
      tagTr: 'Reklam & İzleyici Engelleyici',
      tagEn: 'Ad & Tracker Blocker',
      icon: 'fa-ban',
      color: '#68bc71'
    },
    {
      id: 'opendns',
      name: 'OpenDNS (Cisco)',
      primary: '208.67.222.222',
      secondary: '208.67.220.220',
      tagTr: 'Cisco Altyapısı • Güvenli & Hızlı',
      tagEn: 'Cisco Umbrella • Secure & Fast',
      icon: 'fa-network-wired',
      color: '#ff7700'
    },
    {
      id: 'controld',
      name: 'Control D',
      primary: '76.76.2.0',
      secondary: '76.76.10.0',
      tagTr: 'Kötü Amaçlı Yazılım Filtreleme',
      tagEn: 'Malware & Threat Blocker',
      icon: 'fa-lock',
      color: '#00d2d3'
    },
    {
      id: 'yandex',
      name: 'Yandex DNS (Standart)',
      nameEn: 'Yandex DNS (Standard)',
      primary: '77.88.8.8',
      secondary: '77.88.8.1',
      tagTr: 'Hızlı & Kararlı • DNSSEC Korumalı',
      tagEn: 'Fast & Reliable • DNSSEC Protected',
      icon: 'fa-globe',
      color: '#ff3333'
    }
  ];

  let lastBenchmarkResults = null;

  function isProviderActive(p) {
    if (!currentNetworkInfo || currentNetworkInfo.isDhcp === true) return false;
    const dnsList = currentNetworkInfo.currentDns || [];
    if (!dnsList[0] || dnsList[0] !== p.primary) return false;
    if (p.secondary && dnsList[1] && dnsList[1] !== p.secondary) return false;
    return true;
  }

  function updateDnsCurrentDisplay() {
    if (!dnsCurrentVal) return;
    const dhcpLabel = (currentDictionary && currentDictionary['dns_dhcp_active']) || 'Otomatik (DHCP)';
    if (currentNetworkInfo && currentNetworkInfo.currentDns && currentNetworkInfo.currentDns.length > 0) {
      const dnsList = currentNetworkInfo.currentDns;
      if (currentNetworkInfo.isDhcp === true) {
        dnsCurrentVal.innerHTML = `<span style="color:var(--text-main); font-weight:700; margin-right:6px;">${escapeHtml(dhcpLabel)}</span><span style="color:var(--primary); font-weight:600;">${escapeHtml(dnsList.join(' • '))}</span>`;
        return;
      }
      const matched = DEFAULT_PROVIDERS_UI.find(p => isProviderActive(p));
      const isEn = (typeof currentLang !== 'undefined' ? currentLang : window.currentLang) === 'en';
      if (matched) {
        const providerName = (isEn && matched.nameEn) ? matched.nameEn : matched.name;
        dnsCurrentVal.innerHTML = `<span style="color:var(--text-main); font-weight:700; margin-right:6px;">${escapeHtml(providerName)}</span><span style="color:var(--primary); font-weight:600;">${escapeHtml(dnsList.join(' • '))}</span>`;
      } else {
        const isPrivateIp = dnsList.some(ip => /^192\.168\./.test(ip) || /^10\./.test(ip) || /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(ip));
        if (isPrivateIp) {
          dnsCurrentVal.innerHTML = `<span style="color:var(--text-main); font-weight:700; margin-right:6px;">${escapeHtml(dhcpLabel)}</span><span style="color:var(--primary); font-weight:600;">${escapeHtml(dnsList.join(' • '))}</span>`;
        } else {
          dnsCurrentVal.innerText = dnsList.join(' • ');
        }
      }
    } else {
      dnsCurrentVal.innerText = dhcpLabel;
    }
  }
  window.updateDnsCurrentDisplay = updateDnsCurrentDisplay;

  async function loadDnsNetworkInfo() {
    if (!window.electronAPI || !window.electronAPI.dnsGetNetworkInfo) return;
    try {
      const info = await window.electronAPI.dnsGetNetworkInfo();
      if (info.success) {
        currentNetworkInfo = info;
        try {
          localStorage.setItem(DNS_INFO_CACHE_KEY, JSON.stringify(info));
        } catch (e) {}
        if (dnsActiveAdapterName) {
          dnsActiveAdapterName.innerText = `${info.adapterName} (${info.adapterDesc || ''})`;
        }
        updateDnsCurrentDisplay();
      } else {
        if (dnsActiveAdapterName) dnsActiveAdapterName.innerText = 'Aktif bağdaştırıcı bulunamadı';
      }
    } catch (e) {
      console.error('DNS Network info error:', e);
    }
    if (lastBenchmarkResults) {
      renderBenchmarkResults(lastBenchmarkResults);
    } else {
      renderInitialDnsCards();
    }
  }

  function renderInitialDnsCards() {
    if (!dnsProvidersContainer) return;
    const isEn = window.currentLang === 'en';
    const currentPrimary = currentNetworkInfo && currentNetworkInfo.currentDns && currentNetworkInfo.currentDns[0];

    let html = '';
    for (const p of DEFAULT_PROVIDERS_UI) {
      const isCurrentActive = isProviderActive(p);
      const displayName = (isEn && p.nameEn) ? p.nameEn : p.name;
      const tagText = isEn ? p.tagEn : p.tagTr;
      const activeBadge = isCurrentActive 
        ? `<span class="badge-active"><i class="fa-solid fa-check"></i> ${(currentDictionary && currentDictionary['dns_applied_badge']) || 'Aktif'}</span>` 
        : '';
      const applyBtnHtml = isCurrentActive
        ? `<button class="btn btn-secondary" disabled style="opacity:0.6; padding:8px 16px; font-size:13px; font-weight:600;"><i class="fa-solid fa-check"></i> ${(currentDictionary && currentDictionary['dns_applied_badge']) || 'Kullanılıyor'}</button>`
        : `<button class="btn btn-primary btn-apply-dns" data-primary="${p.primary}" data-secondary="${p.secondary}" data-name="${displayName}" style="padding:8px 18px; font-size:13px; font-weight:600;"><i class="fa-solid fa-bolt"></i> ${(currentDictionary && currentDictionary['dns_apply_btn']) || 'Uygula'}</button>`;

      html += `
        <div class="dns-card ${isCurrentActive ? 'active-dns' : ''}" id="dns-card-${p.id}">
          <div class="dns-left">
            <div class="dns-icon-box" style="background:${p.color}1a; color:${p.color};">
              <i class="fa-solid ${p.icon}"></i>
            </div>
            <div class="dns-info">
              <div class="dns-name-row">
                <span class="dns-name">${displayName}</span>
                <span class="dns-ips"><span class="dns-ip-code">${p.primary}</span>${p.secondary ? `<span class="dns-ip-dot">•</span><span class="dns-ip-code">${p.secondary}</span>` : ''}</span>
                <div class="dns-badges">
                  ${activeBadge}
                </div>
              </div>
              <div class="dns-tag">${tagText}</div>
            </div>
          </div>
          <div class="dns-middle">
            <div class="dns-latency-val" id="dns-latency-val-${p.id}">
              <span style="font-size:12px; color:var(--text-muted); font-weight:normal;">--</span>
            </div>
            <div class="dns-latency-bar-bg">
              <div class="dns-latency-bar-fill" id="dns-bar-${p.id}" style="width:0%;"></div>
            </div>
          </div>
          <div class="dns-right">
            ${applyBtnHtml}
          </div>
        </div>
      `;
    }
    dnsProvidersContainer.innerHTML = html;
    bindApplyButtons();
  }

  function bindApplyButtons() {
    if (!dnsProvidersContainer) return;
    const applyBtns = dnsProvidersContainer.querySelectorAll('.btn-apply-dns');
    applyBtns.forEach(btn => {
      btn.addEventListener('click', async () => {
        const primary = btn.getAttribute('data-primary');
        const secondary = btn.getAttribute('data-secondary');
        const name = btn.getAttribute('data-name');
        if (!currentNetworkInfo || !currentNetworkInfo.ifIndex) {
          showToast('Aktif ağ kartı tespit edilemedi.', 'error');
          return;
        }

        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';

        try {
          const res = await window.electronAPI.dnsApply({
            ifIndex: currentNetworkInfo.ifIndex,
            primaryDns: primary,
            secondaryDns: secondary
          });
          if (res.success) {
            const successMsg = (currentDictionary && currentDictionary['dns_success_applied']) || 'DNS başarıyla uygulandı!';
            showToast(`${name}: ${successMsg}`, 'success');
            await loadDnsNetworkInfo();
          } else {
            showToast(`DNS uygulanamadı: ${res.error || ''}`, 'error');
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-bolt"></i> ${(currentDictionary && currentDictionary['dns_apply_btn']) || 'Uygula'}`;
          }
        } catch (err) {
          showToast(`Hata: ${err.message}`, 'error');
          btn.disabled = false;
          btn.innerHTML = `<i class="fa-solid fa-bolt"></i> ${(currentDictionary && currentDictionary['dns_apply_btn']) || 'Uygula'}`;
        }
      });
    });
  }

  if (btnOpenDnsBenchmark && subviewDnsBenchmark && btnBackDnsBenchmark) {
    btnOpenDnsBenchmark.addEventListener('click', () => {
      openSub(subviewDnsBenchmark);
      // Immediately render DNS cards with 0ms delay
      if (lastBenchmarkResults) {
        renderBenchmarkResults(lastBenchmarkResults);
      } else {
        renderInitialDnsCards();
      }
      if (currentNetworkInfo) {
        if (dnsActiveAdapterName && currentNetworkInfo.adapterName) {
          dnsActiveAdapterName.innerText = `${currentNetworkInfo.adapterName} (${currentNetworkInfo.adapterDesc || ''})`;
        }
        updateDnsCurrentDisplay();
      }
      loadDnsNetworkInfo();
    });

    btnBackDnsBenchmark.addEventListener('click', () => {
      closeSub(subviewDnsBenchmark);
    });
  }

  // Live DNS progress listener
  if (window.electronAPI && window.electronAPI.onDnsProgress) {
    window.electronAPI.onDnsProgress((item) => {
      const valEl = document.getElementById(`dns-latency-val-${item.id}`);
      const barEl = document.getElementById(`dns-bar-${item.id}`);
      if (valEl && barEl) {
        if (item.isTimeout) {
          valEl.innerHTML = `<span class="latency-slow"><i class="fa-solid fa-triangle-exclamation"></i> ${(currentDictionary && currentDictionary['dns_timeout']) || 'Zaman Aşımı'}</span>`;
          barEl.style.width = '100%';
          barEl.style.background = '#e74c3c';
        } else {
          let latClass = 'latency-fast';
          let barBg = '#2ecc71';
          if (item.avgMs > 80) {
            latClass = 'latency-slow';
            barBg = '#e74c3c';
          } else if (item.avgMs > 35) {
            latClass = 'latency-medium';
            barBg = '#f1c40f';
          }
          const barWidth = Math.min(100, Math.max(8, Math.round((item.avgMs / 150) * 100)));
          const displayMs = typeof item.avgMs === 'number' ? (item.avgMs % 1 === 0 ? item.avgMs.toFixed(1) : item.avgMs) : item.avgMs;
          valEl.innerHTML = `<span class="${latClass}">${displayMs} ms</span>`;
          barEl.style.width = `${barWidth}%`;
          barEl.style.background = barBg;
        }
      }
    });
  }

  if (btnStartDnsRace) {
    btnStartDnsRace.addEventListener('click', async () => {
      if (isDnsRaceRunning || !window.electronAPI) return;
      isDnsRaceRunning = true;
      btnStartDnsRace.disabled = true;
      btnStartDnsRace.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Test Ediliyor...</span>';
      if (dnsTestingSpinner) dnsTestingSpinner.classList.remove('hidden');
      if (dnsStatusMessage) {
        dnsStatusMessage.innerText = (currentDictionary && currentDictionary['dns_race_running_hint']) || 'DNS sunucuları test ediliyor...';
      }

      DEFAULT_PROVIDERS_UI.forEach(p => {
        const valEl = document.getElementById(`dns-latency-val-${p.id}`);
        const barEl = document.getElementById(`dns-bar-${p.id}`);
        if (valEl) valEl.innerHTML = `<span style="font-size:12px; color:var(--primary);"><i class="fa-solid fa-spinner fa-spin"></i> ${(currentDictionary && currentDictionary['dns_testing']) || 'Test...'}</span>`;
        if (barEl) {
          barEl.style.width = '10%';
          barEl.style.background = 'var(--primary)';
        }
      });

      try {
        const currentDnsArray = currentNetworkInfo && currentNetworkInfo.currentDns ? currentNetworkInfo.currentDns : [];
        const res = await window.electronAPI.dnsRunBenchmark(currentDnsArray);
        if (res.success && res.results) {
          renderBenchmarkResults(res.results);
          if (dnsStatusMessage) {
            dnsStatusMessage.innerText = (currentDictionary && currentDictionary['dns_race_finished_hint']) || 'Test tamamlandı! En hızlı DNS sunucusunu tek tıkla uygulayabilirsiniz.';
          }
        }
      } catch (err) {
        showToast(`Benchmark hatası: ${err.message}`, 'error');
      } finally {
        isDnsRaceRunning = false;
        btnStartDnsRace.disabled = false;
        btnStartDnsRace.innerHTML = `<i class="fa-solid fa-play"></i> <span>${(currentDictionary && currentDictionary['dns_start_race_btn']) || 'Yarışı Başlat'}</span>`;
        if (dnsTestingSpinner) dnsTestingSpinner.classList.add('hidden');
      }
    });
  }

  function renderBenchmarkResults(results) {
    if (!dnsProvidersContainer) return;
    lastBenchmarkResults = results;
    const isEn = window.currentLang === 'en';
    const currentPrimary = currentNetworkInfo && currentNetworkInfo.currentDns && currentNetworkInfo.currentDns[0];
    
    const validResults = results.filter(r => !r.isTimeout);
    const minAvgMs = validResults.length > 0 ? validResults[0].avgMs : null;

    let html = '';
    results.forEach((p) => {
      const isFastest = minAvgMs !== null && !p.isTimeout && Math.abs(p.avgMs - minAvgMs) < 0.05;
      const isCurrentActive = isProviderActive(p);
      const displayName = (isEn && p.nameEn) ? p.nameEn : p.name;
      const tagText = isEn ? p.tagEn : p.tagTr;

      let fastestBadge = '';
      if (isFastest) {
        fastestBadge = `<span class="badge-fastest"><i class="fa-solid fa-trophy"></i> ${(currentDictionary && currentDictionary['dns_fastest_badge']) || 'EN HIZLI'}</span>`;
      }

      const activeBadge = isCurrentActive 
        ? `<span class="badge-active"><i class="fa-solid fa-check"></i> ${(currentDictionary && currentDictionary['dns_applied_badge']) || 'Aktif'}</span>` 
        : '';

      const applyBtnHtml = isCurrentActive
        ? `<button class="btn btn-secondary" disabled style="opacity:0.6; padding:8px 16px; font-size:13px; font-weight:600;"><i class="fa-solid fa-check"></i> ${(currentDictionary && currentDictionary['dns_applied_badge']) || 'Kullanılıyor'}</button>`
        : `<button class="btn btn-primary btn-apply-dns" data-primary="${p.primary}" data-secondary="${p.secondary}" data-name="${displayName}" style="padding:8px 18px; font-size:13px; font-weight:600;"><i class="fa-solid fa-bolt"></i> ${(currentDictionary && currentDictionary['dns_apply_btn']) || 'Uygula'}</button>`;

      let latHtml = '';
      let barWidth = 0;
      let barBg = '#2ecc71';

      if (p.isTimeout) {
        latHtml = `<span class="latency-slow"><i class="fa-solid fa-triangle-exclamation"></i> ${(currentDictionary && currentDictionary['dns_timeout']) || 'Zaman Aşımı'}</span>`;
        barWidth = 100;
        barBg = '#e74c3c';
      } else {
        let latClass = 'latency-fast';
        if (p.avgMs > 80) {
          latClass = 'latency-slow';
          barBg = '#e74c3c';
        } else if (p.avgMs > 35) {
          latClass = 'latency-medium';
          barBg = '#f1c40f';
        }
        barWidth = Math.min(100, Math.max(8, Math.round((p.avgMs / 150) * 100)));
        const displayMs = typeof p.avgMs === 'number' ? (p.avgMs % 1 === 0 ? p.avgMs.toFixed(1) : p.avgMs) : p.avgMs;
        latHtml = `<span class="${latClass}">${displayMs} ms</span>`;
      }

      html += `
        <div class="dns-card ${isFastest ? 'fastest' : ''} ${isCurrentActive ? 'active-dns' : ''}" id="dns-card-${p.id}">
          <div class="dns-left">
            <div class="dns-icon-box" style="background:${p.color}1a; color:${p.color};">
              <i class="fa-solid ${p.icon}"></i>
            </div>
            <div class="dns-info">
              <div class="dns-name-row">
                <span class="dns-name">${displayName}</span>
                <span class="dns-ips"><span class="dns-ip-code">${p.primary}</span>${p.secondary ? `<span class="dns-ip-dot">•</span><span class="dns-ip-code">${p.secondary}</span>` : ''}</span>
                <div class="dns-badges">
                  ${fastestBadge}
                  ${activeBadge}
                </div>
              </div>
              <div class="dns-tag">${tagText}</div>
            </div>
          </div>
          <div class="dns-middle">
            <div class="dns-latency-val" id="dns-latency-val-${p.id}">
              ${latHtml}
            </div>
            <div class="dns-latency-bar-bg">
              <div class="dns-latency-bar-fill" id="dns-bar-${p.id}" style="width:${barWidth}%; background:${barBg};"></div>
            </div>
          </div>
          <div class="dns-right">
            ${applyBtnHtml}
          </div>
        </div>
      `;
    });

    dnsProvidersContainer.innerHTML = html;
    bindApplyButtons();
  }

  if (btnResetDhcpDns) {
    btnResetDhcpDns.addEventListener('click', async () => {
      if (!currentNetworkInfo || !currentNetworkInfo.ifIndex) {
        showToast('Aktif ağ kartı tespit edilemedi.', 'error');
        return;
      }
      btnResetDhcpDns.disabled = true;
      const oldHtml = btnResetDhcpDns.innerHTML;
      btnResetDhcpDns.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${(currentDictionary && currentDictionary['dns_resetting']) || 'Sıfırlanıyor...'}</span>`;
      try {
        const res = await window.electronAPI.dnsResetDhcp(currentNetworkInfo.ifIndex);
        if (res.success) {
          const msg = (currentDictionary && currentDictionary['dns_success_reset']) || 'DNS otomatik moda sıfırlandı!';
          showToast(msg, 'success');
          await loadDnsNetworkInfo();
        } else {
          showToast(`Sıfırlama hatası: ${res.error || ''}`, 'error');
        }
      } catch (err) {
        showToast(`Hata: ${err.message}`, 'error');
      } finally {
        btnResetDhcpDns.disabled = false;
        btnResetDhcpDns.innerHTML = oldHtml;
      }
    });
  }

  if (btnFlushDnsCache) {
    btnFlushDnsCache.addEventListener('click', async () => {
      btnFlushDnsCache.disabled = true;
      const oldHtml = btnFlushDnsCache.innerHTML;
      btnFlushDnsCache.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${(currentDictionary && currentDictionary['dns_flushing']) || 'Temizleniyor...'}</span>`;
      try {
        const res = await window.electronAPI.dnsFlushCache();
        if (res.success) {
          const msg = (currentDictionary && currentDictionary['dns_success_flushed']) || 'DNS önbelleği temizlendi!';
          showToast(msg, 'success');
        } else {
          showToast(`Önbellek temizlenemedi: ${res.error || ''}`, 'error');
        }
      } catch (err) {
        showToast(`Hata: ${err.message}`, 'error');
      } finally {
        btnFlushDnsCache.disabled = false;
        btnFlushDnsCache.innerHTML = oldHtml;
      }
    });
  }

  // Pre-render DNS cards instantly so opening the subview has 0ms latency
  renderInitialDnsCards();
  updateDnsCurrentDisplay();
          // =========================================================
  // Multi-Audio Output & Synchronizer Controller (WASAPI & Hybrid Fallback)
  // =========================================================
  const btnOpenAudioSync = document.getElementById('btn-open-audio-sync');
  const btnBackAudioSync = document.getElementById('btn-back-audio-sync');
  const subviewAudioSync = document.getElementById('subview-audio-sync');

  const btnToggleAudioSync = document.getElementById('btn-toggle-audio-sync');
  const btnToggleAudioSyncText = document.getElementById('btn-toggle-audio-sync-text');
  const btnRefreshAudioDevices = document.getElementById('btn-refresh-audio-devices');
  const audioSyncStatusVal = document.getElementById('audio-sync-status-val');
  const audioSyncStatusDot = document.getElementById('audio-sync-status-dot');
  const audioDevicesContainer = document.getElementById('audio-devices-container');
  const audioDevicesCount = document.getElementById('audio-devices-count');
  const audioSyncMasterIcon = document.getElementById('audio-sync-master-icon');

  let isAudioSyncRunning = false;
  let audioDevicesList = [];
  let selectedSecondaryIds = new Set();
  let deviceVolumeMap = new Map();
  let deviceMuteMap = new Map();

  async function getAudioOutputDevices() {
    let nativeList = [];
    if (window.electronAPI && window.electronAPI.audioSyncGetDevices) {
      try {
        const res = await window.electronAPI.audioSyncGetDevices();
        if (res && res.success && Array.isArray(res.devices) && res.devices.length > 0) {
          nativeList = res.devices;
        }
      } catch (e) {
        console.warn('Native audio bridge query warning:', e);
      }
    }

    // Always query Web Audio as standard fallback
    let webList = [];
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      try {
        const all = await navigator.mediaDevices.enumerateDevices();
        webList = all.filter(d => d.kind === 'audiooutput');
      } catch (e) {
        console.warn('Web mediaDevices query warning:', e);
      }
    }

    // If native WASAPI list succeeded, return it (sorted default first)
    if (nativeList.length > 0) {
      return nativeList.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
    }

    // Fallback to Web Audio if native was empty
    if (webList.length > 0) {
      const fallbackList = [];
      const seen = new Set();

      webList.forEach((w, idx) => {
        let label = (w.label || '').trim();
        if (label.startsWith('Communications - ')) return;
        if (label.startsWith('Default - ')) {
          label = label.replace('Default - ', '');
        }
        if (!label) {
          label = (w.deviceId === 'default' ? 'Varsayılan Ses Aygıtı' : `Ses Çıkışı ${idx + 1}`);
        }

        if (!seen.has(label)) {
          seen.add(label);
          fallbackList.push({
            id: w.deviceId,
            name: label,
            isDefault: w.deviceId === 'default' || idx === 0,
            volume: 100,
            isMuted: false
          });
        }
      });

      return fallbackList;
    }

    return [];
  }

  function getDeviceIconAndMeta(name) {
    const lower = (name || '').toLowerCase();
    if (lower.includes('kulaklık') || lower.includes('headphone') || lower.includes('headset') || lower.includes('earphone')) {
      return { icon: 'fa-headphones-simple', color: '#eb144c', bg: 'rgba(235, 20, 76, 0.12)', type: 'Kulaklık' };
    } else if (lower.includes('hoparlör') || lower.includes('speaker') || lower.includes('realtek')) {
      return { icon: 'fa-volume-high', color: '#00f2fe', bg: 'rgba(0, 242, 254, 0.12)', type: 'Hoparlör' };
    } else if (lower.includes('hdmi') || lower.includes('nvidia') || lower.includes('tv') || lower.includes('monitör') || lower.includes('display') || lower.includes('vg27') || lower.includes('ultragear') || lower.includes('mp245')) {
      return { icon: 'fa-tv', color: '#f1c40f', bg: 'rgba(241, 196, 15, 0.12)', type: 'HDMI / Ekran Ses Çıkışı' };
    } else if (lower.includes('usb') || lower.includes('yeti')) {
      return { icon: 'fa-microphone-lines', color: '#a55eea', bg: 'rgba(165, 94, 234, 0.12)', type: 'USB Ses Aygıtı' };
    } else {
      return { icon: 'fa-bullhorn', color: '#2ecc71', bg: 'rgba(46, 204, 113, 0.12)', type: 'Ses Çıkışı' };
    }
  }

  function getVolumeIcon(vol, isMuted) {
    if (isMuted || vol === 0) return 'fa-volume-xmark';
    if (vol <= 35) return 'fa-volume-low';
    if (vol <= 70) return 'fa-volume';
    return 'fa-volume-high';
  }

  async function refreshAudioDevices() {
    if (!audioDevicesContainer) return;
    audioDevicesContainer.innerHTML = '<div style="text-align:center; padding:30px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Ses aygıtları taranıyor...</div>';
    try {
      audioDevicesList = await getAudioOutputDevices();
      if (audioDevicesCount) {
        audioDevicesCount.innerText = `${audioDevicesList.length} Aygıt Bulundu`;
      }
      renderAudioDeviceCards();
    } catch (err) {
      audioDevicesContainer.innerHTML = `<div style="text-align:center; padding:30px; color:#ff4757;">Aygıtlar listelenemedi: ${escapeHtml(err.message)}</div>`;
    }
  }

  function renderAudioDeviceCards() {
    if (!audioDevicesContainer) return;
    if (!audioDevicesList || audioDevicesList.length === 0) {
      const noDevText = (currentDictionary && currentDictionary['audio_sync_no_devices']) || 'Aktif ses çıkış aygıtı bulunamadı.';
      audioDevicesContainer.innerHTML = `<div class="glass-panel" style="text-align:center; padding:30px; color:var(--text-muted); font-size:14px;"><i class="fa-solid fa-triangle-exclamation" style="color:#f1c40f; margin-right:8px;"></i> ${noDevText}</div>`;
      return;
    }

    let html = '';
    audioDevicesList.forEach((dev) => {
      const isDefault = dev.isDefault === true;
      if (dev.volume !== undefined && !deviceVolumeMap.has(dev.id)) {
        deviceVolumeMap.set(dev.id, dev.volume);
      }
      if (dev.isMuted !== undefined && !deviceMuteMap.has(dev.id)) {
        deviceMuteMap.set(dev.id, dev.isMuted);
      }

      const isChecked = isDefault || selectedSecondaryIds.has(dev.id);
      const vol = deviceVolumeMap.has(dev.id) ? deviceVolumeMap.get(dev.id) : (dev.volume !== undefined ? dev.volume : 100);
      const isMuted = deviceMuteMap.has(dev.id) ? deviceMuteMap.get(dev.id) : (dev.isMuted === true);
      const meta = getDeviceIconAndMeta(dev.name);
      const isStreaming = isAudioSyncRunning && (isDefault || selectedSecondaryIds.has(dev.id));

      const defaultBadge = isDefault ? `<span class="badge-default-audio"><i class="fa-solid fa-star"></i> ${(currentDictionary && currentDictionary['audio_sync_default_badge']) || 'Varsayılan (Ana Çıkış)'}</span>` : '';
      const streamBadge = `<span class="badge-streaming-audio ${isStreaming ? '' : 'hidden'}" id="badge-stream-${dev.id}"><i class="fa-solid fa-tower-broadcast fa-fade"></i> ${(currentDictionary && currentDictionary['audio_sync_live_badge']) || 'Senkronize Çalıyor'}</span>`;

      html += `
        <div class="audio-device-card ${isDefault ? 'default-device' : ''} ${isChecked ? 'selected' : ''} ${isStreaming ? 'streaming-active' : ''}" id="audio-card-${dev.id}">
          <div class="audio-dev-left">
            <div class="audio-dev-check">
              <input type="checkbox" class="audio-dev-checkbox" data-id="${dev.id}" ${isDefault ? 'checked disabled title="Varsayılan aygıt sistemin ana çıkışıdır"' : (isChecked ? 'checked' : '')}>
            </div>
            <div class="audio-dev-icon-box" style="background:${meta.bg}; color:${meta.color};">
              <i class="fa-solid ${meta.icon}"></i>
            </div>
            <div class="audio-dev-info">
              <div class="audio-dev-name-row">
                <span class="audio-dev-name">${escapeHtml(dev.name)}</span>
                ${defaultBadge}
                ${streamBadge}
              </div>
              <div class="audio-dev-meta">${meta.type} • ${isDefault ? 'Sistem Birincil Ses Kanalı' : 'İkincil Eşzamanlı Kanal'}</div>
            </div>
          </div>

          <div class="audio-dev-right">
            <div class="audio-dev-volume-group">
              <button class="btn-audio-mute ${isMuted || vol === 0 ? 'muted' : ''}" data-id="${dev.id}" title="${isMuted || vol === 0 ? 'Sesi Aç' : 'Sessize Al'}">
                <i class="fa-solid ${getVolumeIcon(vol, isMuted)}"></i>
              </button>
              <input type="range" class="audio-volume-range" style="outline:none !important; box-shadow:none !important;" data-id="${dev.id}" min="0" max="100" value="${isMuted ? 0 : vol}" title="${isDefault ? 'Ana çıkış ses seviyesi' : 'Kanal ses seviyesi'}">
              <span class="audio-volume-val" id="vol-val-${dev.id}">${isMuted ? 0 : vol}%</span>
            </div>

            <button class="btn btn-secondary btn-dns-action btn-test-audio" data-id="${dev.id}" title="Bu çıkıştan test tonu çal">
              <i class="fa-solid fa-play"></i> <span>${(currentDictionary && currentDictionary['audio_sync_test_sound']) || 'Test Sesi Çal'}</span>
            </button>
          </div>
        </div>
      `;
    });

    audioDevicesContainer.innerHTML = html;
    bindAudioCardEvents();
  }

  function bindAudioCardEvents() {
    if (!audioDevicesContainer) return;

    // Checkboxes
    const checkboxes = audioDevicesContainer.querySelectorAll('.audio-dev-checkbox');
    checkboxes.forEach(chk => {
      chk.addEventListener('change', async () => {
        const id = chk.getAttribute('data-id');
        const card = document.getElementById(`audio-card-${id}`);
        if (chk.checked) {
          selectedSecondaryIds.add(id);
          if (card) card.classList.add('selected');
        } else {
          selectedSecondaryIds.delete(id);
          if (card) card.classList.remove('selected');
        }

        // If streaming is already running, re-apply targets smoothly
        if (isAudioSyncRunning) {
          if (selectedSecondaryIds.size === 0) {
            stopAudioSync();
          } else {
            if (window.electronAPI && window.electronAPI.audioSyncStart) {
              const targets = getSelectedTargetQueries();
              await window.electronAPI.audioSyncStart(targets);
            }
            updateActiveCardBadges();
          }
        }
      });
    });

    // Volume Sliders (throttled IPC to prevent process/IPC flooding during drag)
    const volThrottleTimers = new Map();
    const sliders = audioDevicesContainer.querySelectorAll('.audio-volume-range');
    sliders.forEach(slider => {
      slider.addEventListener('input', () => {
        const id = slider.getAttribute('data-id');
        const val = parseInt(slider.value, 10);
        deviceVolumeMap.set(id, val);
        const valEl = document.getElementById(`vol-val-${id}`);
        if (valEl) valEl.innerText = `${val}%`;

        const muteBtn = audioDevicesContainer.querySelector(`.btn-audio-mute[data-id="${id}"]`);
        if (val === 0) {
          deviceMuteMap.set(id, true);
          if (muteBtn) {
            muteBtn.classList.add('muted');
            muteBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
            muteBtn.title = (currentDictionary && currentDictionary['audio_unmute_btn']) || 'Sesi Aç';
          }
        } else {
          if (deviceMuteMap.get(id) === true) {
            deviceMuteMap.set(id, false);
            if (window.electronAPI && window.electronAPI.audioSyncSetMute) {
              const dev = audioDevicesList.find(d => d.id === id);
              const query = (dev && dev.name) ? dev.name : ((dev && dev.isDefault) ? 'default' : id);
              window.electronAPI.audioSyncSetMute({ id: query, mute: false });
            }
          }
          if (muteBtn) {
            muteBtn.classList.remove('muted');
            muteBtn.innerHTML = `<i class="fa-solid ${getVolumeIcon(val, false)}"></i>`;
            muteBtn.title = (currentDictionary && currentDictionary['audio_mute_btn']) || 'Sessize Al';
          }
        }

        if (volThrottleTimers.has(id)) clearTimeout(volThrottleTimers.get(id));
        volThrottleTimers.set(id, setTimeout(() => {
          volThrottleTimers.delete(id);
          const dev = audioDevicesList.find(d => d.id === id);
          const query = (dev && dev.name) ? dev.name : ((dev && dev.isDefault) ? 'default' : id);
          if (window.electronAPI && window.electronAPI.audioSyncSetVolume) {
            window.electronAPI.audioSyncSetVolume({ id: query, volume: deviceVolumeMap.get(id) });
          }
        }, 60));
      });
    });

    // Mute Buttons
    const muteBtns = audioDevicesContainer.querySelectorAll('.btn-audio-mute');
    muteBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const isMuted = deviceMuteMap.get(id) === true;
        const newMute = !isMuted;
        deviceMuteMap.set(id, newMute);

        const slider = audioDevicesContainer.querySelector(`.audio-volume-range[data-id="${id}"]`);
        const valEl = document.getElementById(`vol-val-${id}`);
        let vol = deviceVolumeMap.has(id) ? deviceVolumeMap.get(id) : 100;
        if (!newMute && vol === 0) {
          vol = 50;
          deviceVolumeMap.set(id, vol);
          const dev = audioDevicesList.find(d => d.id === id);
          const query = (dev && dev.name) ? dev.name : ((dev && dev.isDefault) ? 'default' : id);
          if (window.electronAPI && window.electronAPI.audioSyncSetVolume) {
            window.electronAPI.audioSyncSetVolume({ id: query, volume: vol });
          }
        }

        if (newMute) {
          btn.classList.add('muted');
          btn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
          btn.title = (currentDictionary && currentDictionary['audio_unmute_btn']) || 'Sesi Aç';
          if (slider) slider.value = 0;
          if (valEl) valEl.innerText = '0%';
        } else {
          btn.classList.remove('muted');
          btn.innerHTML = `<i class="fa-solid ${getVolumeIcon(vol, false)}"></i>`;
          btn.title = (currentDictionary && currentDictionary['audio_mute_btn']) || 'Sessize Al';
          if (slider) slider.value = vol;
          if (valEl) valEl.innerText = `${vol}%`;
        }

        const dev = audioDevicesList.find(d => d.id === id);
        const query = (dev && dev.name) ? dev.name : ((dev && dev.isDefault) ? 'default' : id);
        if (window.electronAPI && window.electronAPI.audioSyncSetMute) {
          window.electronAPI.audioSyncSetMute({ id: query, mute: newMute });
        }
      });
    });

    // Test Chime Buttons
    const testBtns = audioDevicesContainer.querySelectorAll('.btn-test-audio');
    testBtns.forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Çalıyor...</span>';

        const dev = audioDevicesList.find(d => d.id === id);
        const query = (dev && dev.name) ? dev.name : id;

        let chimePlayed = false;
        try {
          if (window.electronAPI && window.electronAPI.audioSyncPlayChime) {
            const res = await window.electronAPI.audioSyncPlayChime(query);
            if (res && res.success) chimePlayed = true;
          }
        } catch (e) {
          console.warn('Native chime failed, trying web audio fallback:', e);
        }

        if (!chimePlayed) {
          try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            if (typeof ctx.setSinkId === 'function' && id && id !== 'default') {
              try { await ctx.setSinkId(id); } catch(e){}
            }
            const now = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.setValueAtTime(659.25, now + 0.12);
            osc.frequency.setValueAtTime(783.99, now + 0.24);
            gain.gain.setValueAtTime(0.01, now);
            gain.gain.linearRampToValueAtTime(0.28, now + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
            osc.start(now);
            osc.stop(now + 0.7);
            setTimeout(() => { try { ctx.close(); } catch(e){} }, 850);
          } catch(e) {}
        }

        setTimeout(() => {
          btn.disabled = false;
          btn.innerHTML = `<i class="fa-solid fa-play"></i> <span>${(currentDictionary && currentDictionary['audio_sync_test_sound']) || 'Test Sesi Çal'}</span>`;
        }, 750);
      });
    });
  }

  function getSelectedTargetQueries() {
    const targets = [];
    selectedSecondaryIds.forEach(id => {
      const dev = audioDevicesList.find(d => d.id === id);
      if (dev && dev.name) {
        targets.push(dev.name);
      } else {
        targets.push(id);
      }
    });
    return targets;
  }

  function updateActiveCardBadges() {
    audioDevicesList.forEach(dev => {
      const isDef = dev.isDefault;
      const isSelected = selectedSecondaryIds.has(dev.id);
      const isStreaming = isAudioSyncRunning && (isDef || isSelected);

      const badge = document.getElementById(`badge-stream-${dev.id}`);
      if (badge) {
        if (isStreaming) badge.classList.remove('hidden');
        else badge.classList.add('hidden');
      }

      const card = document.getElementById(`audio-card-${dev.id}`);
      if (card) {
        if (isStreaming) card.classList.add('streaming-active');
        else card.classList.remove('streaming-active');
      }
    });
  }

  async function startAudioSync() {
    if (isAudioSyncRunning) return;

    if (selectedSecondaryIds.size === 0) {
      showToast('Lütfen sesi aynı anda aktarmak istediğiniz en az bir ikincil ses aygıtını işaretleyin.', 'warning');
      return;
    }

    btnToggleAudioSync.disabled = true;
    btnToggleAudioSync.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Başlatılıyor...</span>';

    try {
      const targets = getSelectedTargetQueries();
      if (!window.electronAPI || !window.electronAPI.audioSyncStart) {
        throw new Error('Ses köprüsü API desteği bulunamadı. Lütfen uygulamayı yeniden başlatın.');
      }

      const res = await window.electronAPI.audioSyncStart(targets);
      if (!res.success) {
        throw new Error(res.error || 'Ses akış köprüsü başlatılamadı.');
      }

      // Sync volume and mute levels for selected secondary devices and default device
      const allActiveQueries = [...targets, 'default'];
      allActiveQueries.forEach(q => {
        const dev = audioDevicesList.find(d => d.name === q || d.id === q || (q === 'default' && d.isDefault));
        const id = dev ? dev.id : q;
        const vol = deviceVolumeMap.has(id) ? deviceVolumeMap.get(id) : 100;
        const isMuted = deviceMuteMap.get(id) === true;
        if (window.electronAPI.audioSyncSetVolume) {
          window.electronAPI.audioSyncSetVolume({ id: q, volume: vol });
        }
        if (window.electronAPI.audioSyncSetMute) {
          window.electronAPI.audioSyncSetMute({ id: q, mute: isMuted });
        }
      });

      isAudioSyncRunning = true;

      // Update UI Status
      if (audioSyncStatusVal) {
        audioSyncStatusVal.innerText = (currentDictionary && currentDictionary['audio_sync_status_on']) || 'CANLI AKTİF';
        audioSyncStatusVal.style.color = '#2ecc71';
      }
      if (audioSyncStatusDot) {
        audioSyncStatusDot.style.background = '#2ecc71';
        audioSyncStatusDot.style.boxShadow = '0 0 10px #2ecc71';
      }
      if (audioSyncMasterIcon) {
        audioSyncMasterIcon.style.background = 'rgba(46, 204, 113, 0.15)';
        audioSyncMasterIcon.style.color = '#2ecc71';
      }

      btnToggleAudioSync.innerHTML = `<i class="fa-solid fa-stop"></i> <span id="btn-toggle-audio-sync-text">${(currentDictionary && currentDictionary['audio_sync_stop_btn']) || 'Yayını Durdur'}</span>`;
      btnToggleAudioSync.style.background = 'linear-gradient(135deg, #e74c3c 0%, #c0392b 100%)';

      updateActiveCardBadges();

      const toastMsg = (currentDictionary && currentDictionary['audio_sync_started_toast']) || 'Eşzamanlı ses yayını başarıyla başlatıldı!';
      showToast(toastMsg, 'success');
    } catch (err) {
      console.error('Audio sync start error:', err);
      const errMsg = (currentDictionary && currentDictionary['audio_sync_error_toast']) || 'Ses eşitleme başlatılamadı';
      showToast(`${errMsg}: ${err.message}`, 'error');
      stopAudioSync();
    } finally {
      btnToggleAudioSync.disabled = false;
    }
  }

  function stopAudioSync() {
    isAudioSyncRunning = false;

    if (window.electronAPI && window.electronAPI.audioSyncStop) {
      window.electronAPI.audioSyncStop();
    }

    if (audioSyncStatusVal) {
      audioSyncStatusVal.innerText = (currentDictionary && currentDictionary['audio_sync_status_off']) || 'KAPALI';
      audioSyncStatusVal.style.color = 'var(--text-main)';
    }
    if (audioSyncStatusDot) {
      audioSyncStatusDot.style.background = '#94a3b8';
      audioSyncStatusDot.style.boxShadow = 'none';
    }
    if (audioSyncMasterIcon) {
      audioSyncMasterIcon.style.background = 'rgba(235, 20, 76, 0.12)';
      audioSyncMasterIcon.style.color = '#eb144c';
    }

    btnToggleAudioSync.innerHTML = `<i class="fa-solid fa-play"></i> <span id="btn-toggle-audio-sync-text">${(currentDictionary && currentDictionary['audio_sync_start_btn']) || 'Eşzamanlı Yayını Başlat'}</span>`;
    btnToggleAudioSync.style.background = 'linear-gradient(135deg, #eb144c 0%, #ff5252 100%)';

    updateActiveCardBadges();
  }

  if (btnOpenAudioSync && subviewAudioSync && btnBackAudioSync) {
    btnOpenAudioSync.addEventListener('click', () => {
      openSub(subviewAudioSync);
      refreshAudioDevices();
    });

    btnBackAudioSync.addEventListener('click', () => {
      closeSub(subviewAudioSync);
    });
  }

  if (btnRefreshAudioDevices) {
    btnRefreshAudioDevices.addEventListener('click', () => {
      refreshAudioDevices();
    });
  }

  if (btnToggleAudioSync) {
    btnToggleAudioSync.addEventListener('click', () => {
      if (isAudioSyncRunning) {
        stopAudioSync();
        showToast((currentDictionary && currentDictionary['audio_sync_stopped_toast']) || 'Eşzamanlı ses yayını durduruldu.', 'info');
      } else {
        startAudioSync();
      }
    });
  }

  // =========================================================
  // Display Blackout & Screen Rest Controller
  // =========================================================
  const btnOpenDisplayBlackout = document.getElementById('btn-open-display-blackout');
  const btnBackDisplayBlackout = document.getElementById('btn-back-display-blackout');
  const subviewDisplayBlackout = document.getElementById('subview-display-blackout');

  const btnToggleBlackout = document.getElementById('btn-toggle-blackout');
  const btnToggleBlackoutText = document.getElementById('btn-toggle-blackout-text');
  const btnRefreshDisplays = document.getElementById('btn-refresh-displays');
  const btnSelectAllDisplays = document.getElementById('btn-select-all-displays');

  const blackoutStatusVal = document.getElementById('blackout-status-val');
  const blackoutStatusDot = document.getElementById('blackout-status-dot');
  const blackoutMasterIcon = document.getElementById('blackout-master-icon');
  const blackoutHintText = document.getElementById('blackout-hint-text');

  const selectBlackoutMode = document.getElementById('select-blackout-mode');
  const selectBlackoutTimer = document.getElementById('select-blackout-timer');
  const chkWakeOnMove = document.getElementById('chk-wake-on-move');

  const displaysContainer = document.getElementById('displays-container');
  const displaysCount = document.getElementById('displays-count');

  let displaysList = [];
  let selectedDisplayIds = new Set();
  let isBlackoutActive = false;
  let isBlackoutTimerActive = false;

  async function refreshDisplays() {
    if (!displaysContainer) return;
    displaysContainer.innerHTML = '<div style="text-align:center; padding:30px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Monitörler taranıyor...</div>';

    try {
      if (window.electronAPI && window.electronAPI.displayGetAll) {
        displaysList = await window.electronAPI.displayGetAll();
      } else {
        displaysList = [];
      }

      if (displaysCount) {
        displaysCount.innerText = `${displaysList.length} Monitör Bulundu`;
      }

      // Default select all if empty
      if (selectedDisplayIds.size === 0) {
        displaysList.forEach(d => selectedDisplayIds.add(String(d.id)));
      }

      renderDisplayCards();
    } catch (err) {
      displaysContainer.innerHTML = `<div style="text-align:center; padding:30px; color:#ff4757;">Monitörler listelenemedi: ${err.message}</div>`;
    }
  }

  function renderDisplayCards() {
    if (!displaysContainer) return;
    if (!displaysList || displaysList.length === 0) {
      const noDispText = (currentDictionary && currentDictionary['display_no_displays']) || 'Bağlı monitör bulunamadı.';
      displaysContainer.innerHTML = `<div class="glass-panel" style="text-align:center; padding:30px; color:var(--text-muted); font-size:14px;"><i class="fa-solid fa-triangle-exclamation" style="color:#f1c40f; margin-right:8px;"></i> ${noDispText}</div>`;
      return;
    }

    let html = '';
    displaysList.forEach((disp) => {
      const idStr = String(disp.id);
      const isChecked = selectedDisplayIds.has(idStr);
      const isBlackedOut = isBlackoutActive && isChecked;

      const primaryBadge = disp.isPrimary 
        ? `<span class="badge-primary-display"><i class="fa-solid fa-star"></i> ${(currentDictionary && currentDictionary['display_primary_badge']) || 'Birincil Ekran'}</span>` 
        : '';
      const blackoutBadge = `<span class="badge-blackout-active ${isBlackedOut ? '' : 'hidden'}" id="badge-blackout-${idStr}"><i class="fa-solid fa-moon fa-fade"></i> ${(currentDictionary && currentDictionary['display_blackout_badge']) || 'Karartıldı'}</span>`;

      html += `
        <div class="display-card ${disp.isPrimary ? 'primary-device' : ''} ${isChecked ? 'selected' : ''} ${isBlackedOut ? 'blackout-active' : ''}" id="display-card-${idStr}">
          <div class="display-card-left">
            <div class="display-card-check">
              <input type="checkbox" class="display-card-checkbox" data-id="${idStr}" ${isChecked ? 'checked' : ''}>
            </div>
            <div class="display-card-icon-box">
              <i class="fa-solid fa-desktop"></i>
            </div>
            <div class="display-card-info">
              <div class="display-card-name-row">
                <span class="display-card-name">${escapeHtml(disp.name)}</span>
                ${primaryBadge}
                ${blackoutBadge}
              </div>
              <div class="display-card-meta">
                <span class="display-spec-pill"><i class="fa-solid fa-expand"></i> ${disp.width}x${disp.height}</span>
                <span class="display-spec-pill"><i class="fa-solid fa-bolt"></i> ${disp.refreshRate} Hz</span>
                <span class="display-spec-pill"><i class="fa-solid fa-magnifying-glass"></i> %${Math.round(disp.scaleFactor * 100)}</span>
              </div>
            </div>
          </div>

          <div class="display-card-right">
            <button class="btn btn-secondary btn-dns-action btn-single-blackout" data-id="${idStr}" title="${(currentDictionary && currentDictionary['display_single_blackout_tip']) || 'Sadece bu monitörü karart'}">
              <i class="fa-solid fa-moon"></i> <span>${(currentDictionary && currentDictionary['display_quick_blackout']) || 'Bu Ekranı Karart'}</span>
            </button>
          </div>
        </div>
      `;
    });

    displaysContainer.innerHTML = html;
    bindDisplayCardEvents();
    updateBlackoutModeUI();
  }

  let savedOverlaySelection = null;
  let savedWakeOnMove = null;
  let activeBlackoutIds = new Set();

  function updateBlackoutModeUI() {
    const isSleep = (selectBlackoutMode && selectBlackoutMode.value === 'sleep');
    const notice = document.getElementById('display-sleep-notice');
    const selectAllBtn = document.getElementById('btn-select-all-displays');
    const wakeContainer = chkWakeOnMove ? chkWakeOnMove.parentElement : null;
    const wakeLabel = wakeContainer ? wakeContainer.querySelector('label[for="chk-wake-on-move"]') : null;

    if (isSleep) {
      if (!savedOverlaySelection) {
        savedOverlaySelection = new Set(selectedDisplayIds);
      }
      if (chkWakeOnMove) {
        if (savedWakeOnMove === null) savedWakeOnMove = chkWakeOnMove.checked;
        const wakeLockedTip = (currentDictionary && currentDictionary['display_sleep_wake_locked_tip']) || 'Donanımsal uykuda uyanma davranışı Windows tarafından yönetilir; fare veya klavye hareketi ekranları otomatik uyandırır.';
        chkWakeOnMove.checked = true;
        chkWakeOnMove.disabled = true;
        chkWakeOnMove.style.cursor = 'not-allowed';
        if (wakeContainer) {
          wakeContainer.style.opacity = '0.45';
          wakeContainer.title = wakeLockedTip;
        }
        if (wakeLabel) wakeLabel.style.cursor = 'not-allowed';
      }
      if (notice) notice.classList.remove('hidden');
      if (selectAllBtn) selectAllBtn.style.display = 'none';
      displaysList.forEach(d => selectedDisplayIds.add(String(d.id)));
      if (displaysContainer) {
        const checkboxes = displaysContainer.querySelectorAll('.display-card-checkbox');
        const sleepNoticeText = (currentDictionary && currentDictionary['display_sleep_notice']) || 'Donanımsal uyku modunda tüm ekranlar birlikte kapanır';
        checkboxes.forEach(chk => {
          chk.checked = true;
          chk.disabled = true;
          chk.title = sleepNoticeText;
        });
        const cards = displaysContainer.querySelectorAll('.display-card');
        cards.forEach(card => card.classList.add('selected'));

        // Donanımsal uyku modunda tek tek ekran karartma butonlarını devre dışı bırak
        const singleBtns = displaysContainer.querySelectorAll('.btn-single-blackout');
        const singleSleepTip = (currentDictionary && currentDictionary['display_sleep_single_disabled_tip']) || 'Donanımsal uyku tek tek ekranları desteklemez; tüm ekranlar birlikte uyutulur.';
        singleBtns.forEach(btn => {
          btn.disabled = true;
          btn.style.opacity = '0.35';
          btn.style.cursor = 'not-allowed';
          btn.title = singleSleepTip;
        });
      }
    } else {
      if (savedOverlaySelection) {
        selectedDisplayIds.clear();
        savedOverlaySelection.forEach(id => selectedDisplayIds.add(id));
        savedOverlaySelection = null;
      }
      if (chkWakeOnMove) {
        chkWakeOnMove.disabled = false;
        chkWakeOnMove.style.cursor = 'pointer';
        if (savedWakeOnMove !== null) {
          chkWakeOnMove.checked = savedWakeOnMove;
          savedWakeOnMove = null;
        }
        if (wakeContainer) {
          wakeContainer.style.opacity = '';
          wakeContainer.title = '';
        }
        if (wakeLabel) wakeLabel.style.cursor = 'pointer';
      }
      if (notice) notice.classList.add('hidden');
      if (selectAllBtn) selectAllBtn.style.display = '';
      if (displaysContainer) {
        const checkboxes = displaysContainer.querySelectorAll('.display-card-checkbox');
        checkboxes.forEach(chk => {
          chk.disabled = false;
          chk.title = '';
          const id = chk.getAttribute('data-id');
          chk.checked = selectedDisplayIds.has(id);
        });
        const cards = displaysContainer.querySelectorAll('.display-card');
        cards.forEach(card => {
          const id = card.id ? card.id.replace('display-card-', '') : '';
          if (selectedDisplayIds.has(id)) card.classList.add('selected');
          else card.classList.remove('selected');
        });

        // Siyah Perde modunda tek tek ekran karartma butonlarını tekrar aktif et
        const singleBtns = displaysContainer.querySelectorAll('.btn-single-blackout');
        const singleOverlayTip = (currentDictionary && currentDictionary['display_single_blackout_tip']) || 'Sadece bu monitörü karart';
        singleBtns.forEach(btn => {
          btn.disabled = false;
          btn.style.opacity = '';
          btn.style.cursor = '';
          btn.title = singleOverlayTip;
        });
      }
    }
  }

  function bindDisplayCardEvents() {
    if (!displaysContainer) return;

    // Checkboxes
    const checkboxes = displaysContainer.querySelectorAll('.display-card-checkbox');
    checkboxes.forEach(chk => {
      chk.addEventListener('change', () => {
        const id = chk.getAttribute('data-id');
        const card = document.getElementById(`display-card-${id}`);
        if (chk.checked) {
          selectedDisplayIds.add(id);
          if (card) card.classList.add('selected');
        } else {
          selectedDisplayIds.delete(id);
          if (card) card.classList.remove('selected');
        }
      });
    });

    // Single Blackout Buttons
    const singleBtns = displaysContainer.querySelectorAll('.btn-single-blackout');
    singleBtns.forEach(btn => {
      btn.addEventListener('click', async () => {
        if (selectBlackoutMode && selectBlackoutMode.value === 'sleep') return;
        if (btn.disabled) return;
        const id = btn.getAttribute('data-id');
        const wakeOnMove = chkWakeOnMove ? chkWakeOnMove.checked : true;
        if (window.electronAPI && window.electronAPI.displayStartBlackout) {
          const res = await window.electronAPI.displayStartBlackout({
            displayIds: [id],
            mode: 'overlay',
            timerSeconds: 0,
            wakeOnMouseMove: wakeOnMove
          });
          if (res && res.success === false) {
            showToast(`Hata: ${res.error || 'Karartma başlatılamadı'}`, 'error');
            return;
          }
          activeBlackoutIds = new Set([String(id)]);
          setBlackoutActiveUI(true, false);
          showToast((currentDictionary && currentDictionary['display_started_toast']) || 'Monitör karartıldı!', 'info');
        }
      });
    });
  }

  function setBlackoutActiveUI(active, isTimer = false, remainingSeconds = 0) {
    isBlackoutActive = active;
    isBlackoutTimerActive = isTimer;

    if (active) {
      if (blackoutStatusVal) {
        blackoutStatusVal.innerText = (currentDictionary && currentDictionary['display_blackout_status_active']) || 'KARARTMA AKTİF';
        blackoutStatusVal.style.color = '#a55eea';
      }
      if (blackoutStatusDot) {
        blackoutStatusDot.style.background = '#a55eea';
        blackoutStatusDot.style.boxShadow = '0 0 10px rgba(165, 94, 234, 0.7)';
      }
      if (blackoutMasterIcon) {
        blackoutMasterIcon.style.background = 'rgba(108, 92, 231, 0.25)';
        blackoutMasterIcon.style.color = '#a55eea';
      }
      if (blackoutHintText) {
        blackoutHintText.innerText = (currentDictionary && currentDictionary['display_started_toast']) || 'Monitörler karartıldı. Uyanmak için tuşa basın veya fareyi hareket ettirin.';
      }

      if (btnToggleBlackout) {
        btnToggleBlackout.innerHTML = `<i class="fa-solid fa-sun"></i> <span id="btn-toggle-blackout-text">${(currentDictionary && currentDictionary['display_stop_blackout_btn']) || 'Karartmayı Durdur'}</span>`;
        btnToggleBlackout.style.background = 'linear-gradient(135deg, #eb144c 0%, #ff5252 100%)';
      }
    } else if (isTimer) {
      const mins = Math.floor(remainingSeconds / 60);
      const secs = remainingSeconds % 60;
      const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

      if (blackoutStatusVal) {
        blackoutStatusVal.innerText = `${(currentDictionary && currentDictionary['display_blackout_status_timer']) || 'ZAMANLAYICI AKTİF'} (${timeStr})`;
        blackoutStatusVal.style.color = '#f1c40f';
      }
      if (blackoutStatusDot) {
        blackoutStatusDot.style.background = '#f1c40f';
        blackoutStatusDot.style.boxShadow = '0 0 10px rgba(241, 196, 15, 0.7)';
      }
      if (btnToggleBlackout) {
        btnToggleBlackout.innerHTML = `<i class="fa-solid fa-xmark"></i> <span id="btn-toggle-blackout-text">İptal Et (${timeStr})</span>`;
        btnToggleBlackout.style.background = 'linear-gradient(135deg, #eb144c 0%, #ff5252 100%)';
      }
    } else {
      if (blackoutStatusVal) {
        blackoutStatusVal.innerText = (currentDictionary && currentDictionary['display_blackout_status_ready']) || 'HAZIR';
        blackoutStatusVal.style.color = 'var(--text-main)';
      }
      if (blackoutStatusDot) {
        blackoutStatusDot.style.background = '#94a3b8';
        blackoutStatusDot.style.boxShadow = 'none';
      }
      if (blackoutMasterIcon) {
        blackoutMasterIcon.style.background = 'rgba(108, 92, 231, 0.12)';
        blackoutMasterIcon.style.color = '#6c5ce7';
      }
      if (blackoutHintText) {
        blackoutHintText.innerText = (currentDictionary && currentDictionary['display_blackout_hint']) || 'Seçili monitörleri karartmak veya uykuya almak için ayarları belirleyip başlatın.';
      }

      if (btnToggleBlackout) {
        btnToggleBlackout.innerHTML = `<i class="fa-solid fa-moon"></i> <span id="btn-toggle-blackout-text">${(currentDictionary && currentDictionary['display_start_blackout_btn']) || 'Karartmayı Başlat'}</span>`;
        btnToggleBlackout.style.background = 'linear-gradient(135deg, #6c5ce7 0%, #a55eea 100%)';
      }
    }

    // Update badges
    if (!active) activeBlackoutIds.clear();
    const targetSet = activeBlackoutIds.size > 0 ? activeBlackoutIds : selectedDisplayIds;
    displaysList.forEach(disp => {
      const idStr = String(disp.id);
      const isBlacked = active && targetSet.has(idStr);

      const badge = document.getElementById(`badge-blackout-${idStr}`);
      if (badge) {
        if (isBlacked) badge.classList.remove('hidden');
        else badge.classList.add('hidden');
      }

      const card = document.getElementById(`display-card-${idStr}`);
      if (card) {
        if (isBlacked) card.classList.add('blackout-active');
        else card.classList.remove('blackout-active');
      }
    });
  }

  async function startBlackoutProcess() {
    if (selectedDisplayIds.size === 0) {
      showToast((currentDictionary && currentDictionary['display_none_selected_toast']) || 'Lütfen karartmak istediğiniz en az bir monitör seçin.', 'warning');
      return;
    }

    const mode = selectBlackoutMode ? selectBlackoutMode.value : 'overlay';
    const timerSeconds = selectBlackoutTimer ? parseInt(selectBlackoutTimer.value, 10) : 0;
    const wakeOnMove = chkWakeOnMove ? chkWakeOnMove.checked : true;

    try {
      if (window.electronAPI && window.electronAPI.displayStartBlackout) {
        const res = await window.electronAPI.displayStartBlackout({
          displayIds: Array.from(selectedDisplayIds),
          mode: mode,
          timerSeconds: timerSeconds,
          wakeOnMouseMove: wakeOnMove
        });

        if (res && res.success === false) {
          showToast(`Hata: ${res.error || 'Karartma başlatılamadı'}`, 'error');
          return;
        }

        activeBlackoutIds = new Set(selectedDisplayIds);
        if (timerSeconds > 0) {
          setBlackoutActiveUI(false, true, timerSeconds);
          showToast((currentDictionary && currentDictionary['display_timer_toast']) || 'Zamanlayıcı başlatıldı.', 'info');
        } else if (mode === 'sleep') {
          // Hardware sleep is managed by Windows; keep UI idle so no GPU animations spin while displays are off
          setBlackoutActiveUI(false, false);
          showToast((currentDictionary && currentDictionary['display_started_toast']) || 'Monitörler donanımsal uykuya alınıyor...', 'info');
        } else {
          setBlackoutActiveUI(true, false);
          showToast((currentDictionary && currentDictionary['display_started_toast']) || 'Karartma başlatıldı!', 'info');
        }
      }
    } catch (err) {
      showToast(`Hata: ${err.message}`, 'error');
    }
  }

  async function stopBlackoutProcess() {
    try {
      if (window.electronAPI && window.electronAPI.displayStopBlackout) {
        await window.electronAPI.displayStopBlackout();
      }
      setBlackoutActiveUI(false, false);
      showToast((currentDictionary && currentDictionary['display_stopped_toast']) || 'Karartma sonlandırıldı.', 'info');
    } catch (err) {
      console.error(err);
    }
  }

  // Listen for status events from main process (e.g., when blackout window is closed via ESC/mouse)
  if (window.electronAPI && window.electronAPI.onDisplayBlackoutStatus) {
    window.electronAPI.onDisplayBlackoutStatus(data => {
      if (data) {
        if (data.timerActive) {
          setBlackoutActiveUI(false, true, data.remaining);
        } else {
          setBlackoutActiveUI(data.active, false);
        }
      }
    });
  }

  if (btnOpenDisplayBlackout && subviewDisplayBlackout && btnBackDisplayBlackout) {
    btnOpenDisplayBlackout.addEventListener('click', () => {
      openSub(subviewDisplayBlackout);
      refreshDisplays();
    });

    btnBackDisplayBlackout.addEventListener('click', () => {
      closeSub(subviewDisplayBlackout);
    });
  }

  if (btnRefreshDisplays) {
    btnRefreshDisplays.addEventListener('click', () => {
      refreshDisplays();
    });
  }

  if (btnSelectAllDisplays) {
    btnSelectAllDisplays.addEventListener('click', () => {
      if (selectedDisplayIds.size === displaysList.length) {
        selectedDisplayIds.clear();
      } else {
        displaysList.forEach(d => selectedDisplayIds.add(String(d.id)));
      }
      renderDisplayCards();
    });
  }

  if (btnToggleBlackout) {
    btnToggleBlackout.addEventListener('click', () => {
      if (isBlackoutActive || isBlackoutTimerActive) {
        stopBlackoutProcess();
      } else {
        startBlackoutProcess();
      }
    });
  }

  if (selectBlackoutMode) {
    selectBlackoutMode.addEventListener('change', () => {
      updateBlackoutModeUI();
    });
  }

});
