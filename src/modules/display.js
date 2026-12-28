import { escapeHtml, showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initDisplay({ openSub, closeSub }) {
  const btnOpenDisplayBlackout = document.getElementById('btn-open-display-blackout');
  const btnBackDisplayBlackout = document.getElementById('btn-back-display-blackout');
  const subviewDisplayBlackout = document.getElementById('subview-display-blackout');

  const btnToggleBlackout = document.getElementById('btn-toggle-blackout');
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
  let savedOverlaySelection = null;
  let savedWakeOnMove = null;
  let activeBlackoutIds = new Set();

  async function refreshDisplays() {
    if (!displaysContainer) return;
    const dict = getDictionary();
    const scanText = (dict && dict['display_scanning']) || 'Monitörler taranıyor...';
    displaysContainer.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(scanText)}</div>`;

    try {
      if (window.electronAPI && window.electronAPI.displayGetAll) {
        displaysList = await window.electronAPI.displayGetAll();
      } else {
        displaysList = [];
      }

      if (displaysCount) {
        const tpl = (dict && dict['display_found_count']) || '{count} Monitör Bulundu';
        displaysCount.innerText = tpl.replace('{count}', String(displaysList.length));
      }

      if (selectedDisplayIds.size === 0) {
        displaysList.forEach(d => selectedDisplayIds.add(String(d.id)));
      }

      renderDisplayCards();
    } catch (err) {
      const errTpl = (dict && dict['display_list_error']) || 'Monitörler listelenemedi: {0}';
      displaysContainer.innerHTML = `<div style="text-align:center; padding:30px; color:#ff4757;">${escapeHtml(errTpl.replace('{0}', err.message || ''))}</div>`;
    }
  }

  function renderDisplayCards() {
    if (!displaysContainer) return;
    const currentDictionary = getDictionary();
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

  function updateBlackoutModeUI() {
    const currentDictionary = getDictionary();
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

    const singleBtns = displaysContainer.querySelectorAll('.btn-single-blackout');
    singleBtns.forEach(btn => {
      btn.addEventListener('click', async () => {
        const currentDictionary = getDictionary();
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
            showToast('msg_error_prefix', 'error', res.error || (currentDictionary && currentDictionary['display_err_start']) || 'Karartma başlatılamadı');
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
    const currentDictionary = getDictionary();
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
        const cancelTpl = (currentDictionary && currentDictionary['display_cancel_timer_btn']) || 'İptal Et ({time})';
        btnToggleBlackout.innerHTML = `<i class="fa-solid fa-xmark"></i> <span id="btn-toggle-blackout-text">${escapeHtml(cancelTpl.replace('{time}', timeStr))}</span>`;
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
    const currentDictionary = getDictionary();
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
          showToast('msg_error_prefix', 'error', res.error || (currentDictionary && currentDictionary['display_err_start']) || 'Karartma başlatılamadı');
          return;
        }

        activeBlackoutIds = new Set(selectedDisplayIds);
        if (timerSeconds > 0) {
          setBlackoutActiveUI(false, true, timerSeconds);
          showToast((currentDictionary && currentDictionary['display_timer_toast']) || 'Zamanlayıcı başlatıldı.', 'info');
        } else if (mode === 'sleep') {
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
    const currentDictionary = getDictionary();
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
}
