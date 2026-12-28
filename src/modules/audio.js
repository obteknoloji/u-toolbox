import { escapeHtml, showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initAudio({ openSub, closeSub }) {
  const btnOpenAudioSync = document.getElementById('btn-open-audio-sync');
  const btnBackAudioSync = document.getElementById('btn-back-audio-sync');
  const subviewAudioSync = document.getElementById('subview-audio-sync');

  const btnToggleAudioSync = document.getElementById('btn-toggle-audio-sync');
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

    let webList = [];
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      try {
        const all = await navigator.mediaDevices.enumerateDevices();
        webList = all.filter(d => d.kind === 'audiooutput');
      } catch (e) {
        console.warn('Web mediaDevices query warning:', e);
      }
    }

    if (nativeList.length > 0) {
      return nativeList.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
    }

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

  function getDeviceIconAndMeta(devOrName) {
    const dict = getDictionary();
    const isObj = devOrName && typeof devOrName === 'object';
    const name = isObj ? (devOrName.name || '') : (devOrName || '');
    const interfaceName = isObj ? (devOrName.interfaceName || '') : '';
    const formFactor = isObj && typeof devOrName.formFactor === 'number' ? devOrName.formFactor : 10;
    const lower = `${name} ${interfaceName}`.toLowerCase();

    if (formFactor === 9) {
      return { icon: 'fa-tv', color: '#f1c40f', bg: 'rgba(241, 196, 15, 0.12)', type: (dict && dict['audio_type_hdmi']) || 'HDMI / Ekran Ses Çıkışı' };
    } else if (formFactor === 3 || formFactor === 5 || formFactor === 6 || lower.includes('kulaklık') || lower.includes('headphone') || lower.includes('headset') || lower.includes('earphone') || lower.includes('bluetooth') || lower.includes('buds') || lower.includes('airpods')) {
      return { icon: 'fa-headphones-simple', color: '#eb144c', bg: 'rgba(235, 20, 76, 0.12)', type: (dict && dict['audio_type_headphones']) || 'Kulaklık' };
    } else if (formFactor === 7 || formFactor === 8) {
      return { icon: 'fa-wave-square', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.12)', type: (dict && dict['audio_type_digital']) || 'Dijital / Optik Çıkış' };
    } else if (formFactor === 4 || lower.includes('microphone') || lower.includes('mikrofon')) {
      return { icon: 'fa-microphone-lines', color: '#a55eea', bg: 'rgba(165, 94, 234, 0.12)', type: (dict && dict['audio_type_usb']) || 'USB Ses Aygıtı' };
    } else if (lower.includes('hdmi') || lower.includes('displayport') || lower.includes('nvidia') || lower.includes('amd') || lower.includes('tv') || lower.includes('monitör') || lower.includes('monitor') || lower.includes('display')) {
      return { icon: 'fa-tv', color: '#f1c40f', bg: 'rgba(241, 196, 15, 0.12)', type: (dict && dict['audio_type_hdmi']) || 'HDMI / Ekran Ses Çıkışı' };
    } else if (lower.includes('spdif') || lower.includes('optical') || lower.includes('optik') || lower.includes('dijital') || lower.includes('digital')) {
      return { icon: 'fa-wave-square', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.12)', type: (dict && dict['audio_type_digital']) || 'Dijital / Optik Çıkış' };
    } else if (formFactor === 1 || formFactor === 2 || lower.includes('hoparlör') || lower.includes('speaker') || lower.includes('realtek')) {
      return { icon: 'fa-volume-high', color: '#00f2fe', bg: 'rgba(0, 242, 254, 0.12)', type: (dict && dict['audio_type_speaker']) || 'Hoparlör' };
    } else if (lower.includes('usb')) {
      return { icon: 'fa-microphone-lines', color: '#a55eea', bg: 'rgba(165, 94, 234, 0.12)', type: (dict && dict['audio_type_usb']) || 'USB Ses Aygıtı' };
    } else {
      return { icon: 'fa-bullhorn', color: '#2ecc71', bg: 'rgba(46, 204, 113, 0.12)', type: (dict && dict['audio_type_generic']) || 'Ses Çıkışı' };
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
    const dict = getDictionary();
    const scanText = (dict && dict['audio_scanning']) || 'Ses aygıtları taranıyor...';
    audioDevicesContainer.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(scanText)}</div>`;
    try {
      audioDevicesList = await getAudioOutputDevices();
      if (audioDevicesCount) {
        const tpl = (dict && dict['audio_found_count']) || '{count} Aygıt Bulundu';
        audioDevicesCount.innerText = tpl.replace('{count}', String(audioDevicesList.length));
      }
      renderAudioDeviceCards();
    } catch (err) {
      const errTpl = (dict && dict['audio_list_error']) || 'Aygıtlar listelenemedi: {0}';
      audioDevicesContainer.innerHTML = `<div style="text-align:center; padding:30px; color:#ff4757;">${escapeHtml(errTpl.replace('{0}', err.message || ''))}</div>`;
    }
  }

  function renderAudioDeviceCards() {
    if (!audioDevicesContainer) return;
    const currentDictionary = getDictionary();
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
      const meta = getDeviceIconAndMeta(dev);
      const isStreaming = isAudioSyncRunning && (isDefault || selectedSecondaryIds.has(dev.id));

      const defaultBadge = isDefault ? `<span class="badge-default-audio"><i class="fa-solid fa-star"></i> ${(currentDictionary && currentDictionary['audio_sync_default_badge']) || 'Varsayılan (Ana Çıkış)'}</span>` : '';
      const streamBadge = `<span class="badge-streaming-audio ${isStreaming ? '' : 'hidden'}" id="badge-stream-${dev.id}"><i class="fa-solid fa-tower-broadcast fa-fade"></i> ${(currentDictionary && currentDictionary['audio_sync_live_badge']) || 'Senkronize Çalıyor'}</span>`;

      const defaultChkTip = (currentDictionary && currentDictionary['audio_default_chk_tip']) || 'Varsayılan aygıt sistemin ana çıkışıdır';
      const muteTip = isMuted || vol === 0
        ? ((currentDictionary && currentDictionary['audio_unmute_btn']) || 'Sesi Aç')
        : ((currentDictionary && currentDictionary['audio_mute_btn']) || 'Sessize Al');
      const volTip = isDefault
        ? ((currentDictionary && currentDictionary['audio_vol_primary_tip']) || 'Ana çıkış ses seviyesi')
        : ((currentDictionary && currentDictionary['audio_vol_secondary_tip']) || 'Kanal ses seviyesi');
      const testTip = (currentDictionary && currentDictionary['audio_test_tip']) || 'Bu çıkıştan test tonu çal';

      html += `
        <div class="audio-device-card ${isDefault ? 'default-device' : ''} ${isChecked ? 'selected' : ''} ${isStreaming ? 'streaming-active' : ''}" id="audio-card-${dev.id}">
          <div class="audio-dev-left">
            <div class="audio-dev-check">
              <input type="checkbox" class="audio-dev-checkbox" data-id="${dev.id}" ${isDefault ? `checked disabled title="${escapeHtml(defaultChkTip)}"` : (isChecked ? 'checked' : '')}>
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
              <div class="audio-dev-meta">${meta.type} • ${escapeHtml(isDefault ? ((currentDictionary && currentDictionary['audio_channel_primary']) || 'Sistem Birincil Ses Kanalı') : ((currentDictionary && currentDictionary['audio_channel_secondary']) || 'İkincil Eşzamanlı Kanal'))}</div>
            </div>
          </div>

          <div class="audio-dev-right">
            <div class="audio-dev-volume-group">
              <button class="btn-audio-mute ${isMuted || vol === 0 ? 'muted' : ''}" data-id="${dev.id}" title="${escapeHtml(muteTip)}">
                <i class="fa-solid ${getVolumeIcon(vol, isMuted)}"></i>
              </button>
              <input type="range" class="audio-volume-range" style="outline:none !important; box-shadow:none !important;" data-id="${dev.id}" min="0" max="100" value="${isMuted ? 0 : vol}" title="${escapeHtml(volTip)}">
              <span class="audio-volume-val" id="vol-val-${dev.id}">${isMuted ? 0 : vol}%</span>
            </div>

            <button class="btn btn-secondary btn-dns-action btn-test-audio" data-id="${dev.id}" title="${escapeHtml(testTip)}">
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

    const volThrottleTimers = new Map();
    const sliders = audioDevicesContainer.querySelectorAll('.audio-volume-range');
    sliders.forEach(slider => {
      slider.addEventListener('input', () => {
        const currentDictionary = getDictionary();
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

    const muteBtns = audioDevicesContainer.querySelectorAll('.btn-audio-mute');
    muteBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const currentDictionary = getDictionary();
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

    const testBtns = audioDevicesContainer.querySelectorAll('.btn-test-audio');
    testBtns.forEach(btn => {
      btn.addEventListener('click', async () => {
        const currentDictionary = getDictionary();
        const id = btn.getAttribute('data-id');
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${escapeHtml((currentDictionary && currentDictionary['audio_playing']) || 'Çalıyor...')}</span>`;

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
              try { await ctx.setSinkId(id); } catch (e) {}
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
            setTimeout(() => { try { ctx.close(); } catch (e) {} }, 850);
          } catch (e) {}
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
    const currentDictionary = getDictionary();

    if (selectedSecondaryIds.size === 0) {
      showToast('audio_toast_select_secondary', 'warning');
      return;
    }

    btnToggleAudioSync.disabled = true;
    btnToggleAudioSync.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${escapeHtml((currentDictionary && currentDictionary['audio_starting']) || 'Başlatılıyor...')}</span>`;

    try {
      const targets = getSelectedTargetQueries();
      if (!window.electronAPI || !window.electronAPI.audioSyncStart) {
        throw new Error((currentDictionary && currentDictionary['audio_err_no_api']) || 'Ses köprüsü API desteği bulunamadı. Lütfen uygulamayı yeniden başlatın.');
      }

      const res = await window.electronAPI.audioSyncStart(targets);
      if (!res.success) {
        throw new Error(res.error || (currentDictionary && currentDictionary['audio_err_start_failed']) || 'Ses akış köprüsü başlatılamadı.');
      }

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
    const currentDictionary = getDictionary();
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
      const currentDictionary = getDictionary();
      if (isAudioSyncRunning) {
        stopAudioSync();
        showToast((currentDictionary && currentDictionary['audio_sync_stopped_toast']) || 'Eşzamanlı ses yayını durduruldu.', 'info');
      } else {
        startAudioSync();
      }
    });
  }
}
