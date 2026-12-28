import { getDictionary } from '../utils/i18n.js';

export function initRam({ openSub, closeSub, registerCloseHook }) {
  const subViewRam = document.getElementById('subview-ram-clean');
  const subViewAutoRam = document.getElementById('subview-auto-ram');

  const ramGaugeFillEl = document.getElementById('ram-gauge-fill');
  const ramGaugeValEl = document.getElementById('ram-gauge-value');
  const ramCardStandbyEl = document.getElementById('ram-card-standby');
  const ramCardTotalEl = document.getElementById('ram-card-total');

  let ramStatsInterval = null;

  async function refreshRamStats() {
    if (!window.electronAPI) return;
    if (!subViewRam || !subViewRam.classList.contains('active-sub')) {
      stopRamStatsPolling();
      return;
    }
    try {
      const stats = await window.electronAPI.getUsageStats();
      if (ramGaugeFillEl && ramGaugeValEl) {
        const pct = parseInt(stats.ramUsage, 10) || 0;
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
      if (ramCardTotalEl && stats.hardware && ramCardTotalEl.innerText !== String(stats.hardware.ram)) {
        ramCardTotalEl.innerText = stats.hardware.ram;
      }
    } catch (e) {}
  }

  function startRamStatsPolling() {
    stopRamStatsPolling();
    refreshRamStats();
    ramStatsInterval = setInterval(refreshRamStats, 5000);
  }

  function stopRamStatsPolling() {
    if (ramStatsInterval) {
      clearInterval(ramStatsInterval);
      ramStatsInterval = null;
    }
  }

  if (typeof registerCloseHook === 'function') {
    registerCloseHook(subViewRam, stopRamStatsPolling);
  }

  document.getElementById('btn-back-ram')?.addEventListener('click', () => closeSub(subViewRam));
  document.getElementById('btn-ram-done')?.addEventListener('click', () => {
    document.getElementById('ram-page-result').classList.add('hidden');
    document.getElementById('ram-page-options').classList.remove('hidden');
    refreshRamStats();
  });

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

          const dict = getDictionary();
          const title = (dict && dict['ram_auto_notify_title']) || 'Ü Toolbox - Otomatik RAM Temizliği';
          const bodyTpl = (dict && dict['ram_auto_notify_body']) || 'Bellek başarıyla boşaltıldı: {0} alan açıldı.';
          const body = `${bodyTpl.replace('{0}', freedText)}${triggerReason ? `\n[${triggerReason}]` : ''}`;

          window.electronAPI.showNotification(title, body);
        }
      }
    } catch (e) {
      console.error('Auto RAM clean error', e);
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
      autoRamInterval = setInterval(async () => {
        if (isCleaningRam) return;
        try {
          const stats = await window.electronAPI.getUsageStats();
          if (stats && stats.ramUsage) {
            const currentPct = parseInt(stats.ramUsage, 10) || 0;
            if (currentPct >= percentValue) {
              const dict = getDictionary();
              const tpl = (dict && dict['ram_auto_reason_threshold']) || 'RAM kullanımı %{0} (Eşik: %{1})';
              performSilentRamClean(tpl.replace('{0}', String(currentPct)).replace('{1}', String(percentValue)));
            }
          }
        } catch (e) {
          console.error('Auto RAM watchdog error:', e);
        }
      }, 30000);
    }

    if (timerEnabled && window.electronAPI) {
      let multiplier = 60000;
      if (timerUnit === 'hour') multiplier = 3600000;
      const delayMs = timerValue * multiplier;

      autoRamTimerInterval = setInterval(() => {
        const dict = getDictionary();
        const unitLabel = timerUnit === 'hour'
          ? ((dict && dict['ram_unit_hour']) || 'Saat')
          : ((dict && dict['ram_unit_min']) || 'Dakika');
        const tpl = (dict && dict['ram_auto_reason_timer']) || 'Döngü Zamanlayıcısı: Her {0} {1}';
        performSilentRamClean(tpl.replace('{0}', String(timerValue)).replace('{1}', unitLabel));
      }, delayMs);
    }
  }

  loadAutoRamSettings();
  startAutoRamWatchdog();

  document.getElementById('btn-free-ram')?.addEventListener('click', async () => {
    openSub(subViewRam);
    document.getElementById('ram-page-options').classList.remove('hidden');
    document.getElementById('ram-page-progress').classList.add('hidden');
    document.getElementById('ram-page-result').classList.add('hidden');

    startRamStatsPolling();
  });

  if (window.electronAPI && window.electronAPI.onRamProgress) {
    window.electronAPI.onRamProgress((val) => {
      const pFill = document.getElementById('ram-progress-fill');
      const pText = document.getElementById('ram-progress-text');
      if (pFill) pFill.style.width = val + '%';
      if (pText) pText.innerText = val + '%';
    });
  }

  document.getElementById('btn-start-ram-clean')?.addEventListener('click', async () => {
    document.getElementById('ram-page-options').classList.add('hidden');
    document.getElementById('ram-page-progress').classList.remove('hidden');

    const pFill = document.getElementById('ram-progress-fill');
    const pText = document.getElementById('ram-progress-text');

    pFill.style.width = '0%';
    pText.innerText = '0%';

    if (window.electronAPI) {
      const formatMemorySize = (mb) => {
        if (mb >= 1024) {
          const gb = (mb / 1024).toFixed(1);
          return `${gb} GB (${Math.round(mb)} MB)`;
        }
        return `${Math.round(mb)} MB`;
      };

      const res = await window.electronAPI.freeRam();

      setTimeout(() => {
        document.getElementById('ram-page-progress').classList.add('hidden');
        document.getElementById('ram-page-result').classList.remove('hidden');
        if (res.success) {
          const b = parseFloat(res.beforeMB) || 0;
          const a = parseFloat(res.afterMB) || 0;
          const f = parseFloat(res.freedMB) || 0;

          window.electronAPI.getUsageStats().then(info => {
            const totalGB = parseInt(info.hardware.ram, 10) || 0;
            const totalMB = totalGB * 1024;

            if (totalMB > 0) {
              const bPct = Math.round((b / totalMB) * 100);
              const aPct = Math.round((a / totalMB) * 100);

              document.getElementById('ram-res-before').innerText = `${bPct}% (${Math.round(b)} MB)`;
              document.getElementById('ram-res-after').innerText = `${aPct}% (${Math.round(a)} MB)`;

              const resGaugeFill = document.getElementById('ram-res-gauge-fill');
              const resGaugeVal = document.getElementById('ram-res-gauge-value');
              if (resGaugeFill && resGaugeVal) {
                resGaugeVal.innerText = `${aPct}%`;
                const offset = 628 - (628 * aPct) / 100;
                resGaugeFill.style.strokeDashoffset = offset;
              }
            } else {
              document.getElementById('ram-res-before').innerText = `${Math.round(b)} MB`;
              document.getElementById('ram-res-after').innerText = `${Math.round(a)} MB`;
            }
          });

          document.getElementById('ram-res-freed').innerText = formatMemorySize(f);
        }
      }, 600);
    }
  });

  function handleOpenRamOptimizer() {
    const perfLink = Array.from(document.querySelectorAll('.nav-links li')).find(l => l.getAttribute('data-target') === 'performance');
    if (perfLink) perfLink.click();

    const btnFreeRam = document.getElementById('btn-free-ram');
    if (btnFreeRam) btnFreeRam.click();
  }

  if (window.electronAPI && window.electronAPI.onOpenRamOptimizer) {
    window.electronAPI.onOpenRamOptimizer(() => {
      handleOpenRamOptimizer();
    });
  }
}
