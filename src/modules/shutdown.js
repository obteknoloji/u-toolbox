import { escapeHtml, showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initShutdown() {
  const subViewShutdown = document.getElementById('subview-shutdown');
  let shutdownCaller = 'dashboard';
  let shutdownInterval = null;

  function stopShutdownCountdown() {
    if (shutdownInterval) {
      clearInterval(shutdownInterval);
      shutdownInterval = null;
    }
  }

  document.getElementById('btn-open-shutdown')?.addEventListener('click', () => {
    if (typeof window.onMainSubViewOpened === 'function') window.onMainSubViewOpened();
    shutdownCaller = 'dashboard';
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    subViewShutdown.classList.add('active');
    checkShutdownState();
  });
  document.getElementById('btn-open-shutdown-tools')?.addEventListener('click', () => {
    if (typeof window.onMainSubViewOpened === 'function') window.onMainSubViewOpened();
    shutdownCaller = 'tools';
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    subViewShutdown.classList.add('active');
    checkShutdownState();
  });
  document.getElementById('btn-back-shutdown')?.addEventListener('click', () => {
    stopShutdownCountdown();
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

  tabRel?.addEventListener('click', () => {
    tabRel.classList.add('active'); tabRel.style.borderBottomColor = 'var(--primary)'; tabRel.style.color = 'var(--primary)';
    tabAbs.classList.remove('active'); tabAbs.style.borderBottomColor = 'transparent'; tabAbs.style.color = 'var(--text-muted)';
    tabSmart.classList.remove('active'); tabSmart.style.borderBottomColor = 'transparent'; tabSmart.style.color = 'var(--text-muted)';
    paneRel.classList.remove('hidden'); paneAbs.classList.add('hidden'); paneSmart.classList.add('hidden');
    const btnSpan = document.querySelector('#btn-set-shutdown span');
    if (btnSpan) btnSpan.textContent = window.appTranslations?.btn_shut_s || 'Zamanlamayı Başlat';
  });

  tabAbs?.addEventListener('click', () => {
    tabAbs.classList.add('active'); tabAbs.style.borderBottomColor = 'var(--primary)'; tabAbs.style.color = 'var(--primary)';
    tabRel.classList.remove('active'); tabRel.style.borderBottomColor = 'transparent'; tabRel.style.color = 'var(--text-muted)';
    tabSmart.classList.remove('active'); tabSmart.style.borderBottomColor = 'transparent'; tabSmart.style.color = 'var(--text-muted)';
    paneAbs.classList.remove('hidden'); paneRel.classList.add('hidden'); paneSmart.classList.add('hidden');
    const btnSpan = document.querySelector('#btn-set-shutdown span');
    if (btnSpan) btnSpan.textContent = window.appTranslations?.btn_shut_s || 'Zamanlamayı Başlat';
  });

  tabSmart?.addEventListener('click', () => {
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
    const currentDictionary = getDictionary();
    let activeState = localStorage.getItem('shutdownActive');
    const setupView = document.getElementById('shutdown-setup-view');
    const activeView = document.getElementById('shutdown-active-view');

    stopShutdownCountdown();

    if (activeState === 'smart') {
      if (window.electronAPI && window.electronAPI.getSmartShutdownStatus) {
        const status = await window.electronAPI.getSmartShutdownStatus();
        if (status && status.triggered && status.triggerTime) {
          activeState = String(status.triggerTime);
          localStorage.setItem('shutdownActive', activeState);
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

    if (activeState && parseInt(activeState, 10) > Date.now()) {
      setupView.classList.add('hidden');
      activeView.classList.remove('hidden');

      const updateUI = () => {
        if (!subViewShutdown || !subViewShutdown.classList.contains('active')) {
          stopShutdownCountdown();
          return;
        }
        const dict = getDictionary();
        const now = Date.now();
        const targetTime = parseInt(activeState, 10);
        const remainingMs = targetTime - now;

        if (remainingMs <= 0) {
          setupView.classList.remove('hidden');
          activeView.classList.add('hidden');
          localStorage.removeItem('shutdownActive');
          stopShutdownCountdown();
          return;
        }

        const targetDate = new Date(targetTime);
        const nowDate = new Date();

        const timeStr = targetDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        const isTomorrow = targetDate.getDate() !== nowDate.getDate() || targetDate.getMonth() !== nowDate.getMonth();
        const dayText = isTomorrow ? (dict.shut_tomorrow || 'Yarın') : (dict.shut_today || 'Bugün');

        const remainingSecs = Math.floor(remainingMs / 1000);
        const remainingMins = Math.floor(remainingSecs / 60);

        let countdownStr = '';
        if (remainingMins >= 60) {
          const h = Math.floor(remainingMins / 60);
          const m = remainingMins % 60;
          const hStr = dict.shut_hour || 'Saat';
          const mStr = dict.shut_min_short || 'Dakika';
          countdownStr = `${h} ${hStr} ${m} ${mStr}`;
        } else {
          const m = remainingMins;
          const s = remainingSecs % 60;
          const mStr = dict.shut_min_short || 'Dakika';
          const sStr = dict.shut_sec || 'Saniye';
          countdownStr = `${m} ${mStr} ${s} ${sStr}`;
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
      shutdownInterval = setInterval(updateUI, 1000);
    } else {
      setupView.classList.remove('hidden');
      activeView.classList.add('hidden');
      localStorage.removeItem('shutdownActive');
    }
  }

  document.getElementById('btn-set-shutdown')?.addEventListener('click', async () => {
    if (!paneSmart.classList.contains('hidden')) {
      const mbThreshold = parseFloat(document.getElementById('shut-smart-mb').value);
      const durationMin = parseInt(document.getElementById('shut-smart-dur').value, 10);
      const delayMin = parseInt(document.getElementById('shut-smart-delay').value, 10);

      if (!Number.isFinite(mbThreshold) || mbThreshold < 0.1 || !Number.isFinite(durationMin) || durationMin < 1 || !Number.isFinite(delayMin) || delayMin < 0) {
        return showToast('shut_toast_invalid_smart', 'error');
      }

      if (window.electronAPI) {
        const res = await window.electronAPI.scheduleSmartShutdown(mbThreshold, durationMin, delayMin);
        if (res.success) {
          localStorage.setItem('shutdownActive', 'smart');
          checkShutdownState();
          showToast('shut_toast_smart_started', 'success');
        } else {
          showToast('shut_toast_start_failed', 'error', res.message || '');
        }
      }
      return;
    }

    let seconds = 0;
    if (!paneRel.classList.contains('hidden')) {
      const hrs = parseInt(document.getElementById('shut-hrs').value, 10) || 0;
      const mins = parseInt(document.getElementById('shut-mins').value, 10) || 0;
      seconds = (hrs * 3600) + (mins * 60);
      if (seconds <= 0) return showToast('shut_toast_invalid_duration', 'error');
    } else {
      const timeStr = document.getElementById('shut-time').value;
      if (!timeStr) return showToast('shut_toast_invalid_time', 'error');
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
        showToast('shut_toast_scheduled', 'success');
      } else {
        showToast('shut_toast_schedule_failed', 'error', res.message || '');
      }
    }
  });

  document.getElementById('btn-cancel-shutdown')?.addEventListener('click', async () => {
    if (window.electronAPI) {
      const res = await window.electronAPI.cancelShutdown();
      if (res.success) {
        localStorage.removeItem('shutdownActive');
        checkShutdownState();
        showToast('shut_toast_canceled', 'success');
      } else {
        showToast('shut_toast_cancel_failed', 'error', res.message || '');
      }
    }
  });
}
