import { showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initUpdater() {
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
      const currentDictionary = getDictionary();
      if (updateState === 'ready') {
        if (window.electronAPI.quitAndInstall) {
          window.electronAPI.quitAndInstall();
        }
        return;
      }

      if (updateState === 'checking' || updateState === 'downloading') return;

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
            updaterStatusText.innerHTML = `<span>${prefix}</span> <span id="updater-version-number">v${window.appVersion || '0.0.8'}</span>`;
          }
          const errDetail = res?.error
            ? ((currentDictionary && currentDictionary['updater_error_toast'])
              ? currentDictionary['updater_error_toast'].replace('{error}', res.error)
              : `Güncelleme hatası: ${res.error}`)
            : ((currentDictionary && currentDictionary['updater_error']) || 'Güncelleme denetlenemedi.');
          showToast(errDetail, 'error');
        }
      } catch (err) {
        updateState = 'idle';
        btnUpdaterAction.disabled = false;
        const defaultBtnText = (currentDictionary && currentDictionary['updater_check_btn']) || 'Güncellemeleri Denetle';
        btnUpdaterAction.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i><span class="i18n-text">${defaultBtnText}</span>`;
        if (updaterStatusText) {
          const prefix = (currentDictionary && currentDictionary['updater_version_prefix']) || 'Sürüm:';
          updaterStatusText.innerHTML = `<span>${prefix}</span> <span id="updater-version-number">v${window.appVersion || '0.0.8'}</span>`;
        }
        showToast('Hata: ' + (err.message || err), 'error');
      }
    });

    if (window.electronAPI.onUpdaterEvent) {
      window.electronAPI.onUpdaterEvent((event) => {
        if (!event) return;
        const currentDictionary = getDictionary();

        if (event.type === 'update-not-available') {
          updateState = 'idle';
          btnUpdaterAction.disabled = false;
          const defaultBtnText = (currentDictionary && currentDictionary['updater_check_btn']) || 'Güncellemeleri Denetle';
          btnUpdaterAction.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i><span class="i18n-text">${defaultBtnText}</span>`;

          if (updaterStatusText) {
            const upToDateText = (currentDictionary && currentDictionary['updater_up_to_date_toast']) || 'Uygulamanız güncel!';
            updaterStatusText.innerHTML = `<span style="color: var(--success, #00cc99);"><i class="fa-solid fa-circle-check" style="margin-right: 4px;"></i>${upToDateText}</span> <span style="color:var(--text-muted); font-size:12px;">(v${window.appVersion || '0.0.8'})</span>`;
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
            updaterStatusText.innerHTML = `<span>${prefix}</span> <span id="updater-version-number">v${window.appVersion || '0.0.8'}</span>`;
          }
          const errMsg = (currentDictionary && currentDictionary['updater_error_toast'])
            ? currentDictionary['updater_error_toast'].replace('{error}', event.error || '')
            : `Güncelleme hatası: ${event.error || ''}`;
          showToast(errMsg, 'error');
        }
      });
    }
  }
}
