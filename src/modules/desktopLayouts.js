import { escapeHtml, showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initDesktopLayouts() {
  const subViewDesktopLayouts = document.getElementById('subview-desktop-layouts');
  const btnOpenDesktopLayout = document.getElementById('btn-open-desktop-layout');
  const btnBackDesktopLayout = document.getElementById('btn-back-desktop-layout');
  const desktopLayoutList = document.getElementById('desktop-layout-list');
  const desktopLayoutNameInput = document.getElementById('desktop-layout-name');
  const btnSaveDesktopLayout = document.getElementById('btn-save-desktop-layout');
  let desktopCaller = 'tools';

  if (btnOpenDesktopLayout) {
    btnOpenDesktopLayout.addEventListener('click', async () => {
      if (typeof window.onMainSubViewOpened === 'function') window.onMainSubViewOpened();
      desktopCaller = document.querySelector('.view.active')?.id || 'tools';
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      subViewDesktopLayouts.classList.add('active');
      await refreshDesktopLayouts();
    });
  }

  if (btnBackDesktopLayout) {
    btnBackDesktopLayout.addEventListener('click', () => {
      window.mainViewForwardStack.push(document.getElementById('btn-open-desktop-layout'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      const targetView = document.getElementById(desktopCaller) || document.getElementById('tools');
      if (targetView) targetView.classList.add('active');
    });
  }

  async function refreshDesktopLayouts() {
    if (!desktopLayoutList || !window.electronAPI) return;
    const currentDictionary = getDictionary();
    desktopLayoutList.innerHTML = `<div style="color:var(--text-muted); text-align:center;">${escapeHtml((currentDictionary && currentDictionary['dl_loading']) || 'Yükleniyor...')}</div>`;

    try {
      const layouts = await window.electronAPI.getDesktopLayouts();
      desktopLayoutList.innerHTML = '';
      const keys = Object.keys(layouts);
      if (keys.length === 0) {
        const noLayoutText = (currentDictionary && currentDictionary['dl_no_layout']) || 'Henüz kaydedilmiş bir düzen yok.';
        desktopLayoutList.innerHTML = `<div style="color:var(--text-muted); text-align:center;" data-i18n="dl_no_layout">${escapeHtml(noLayoutText)}</div>`;
        return;
      }

      keys.forEach(key => {
        const layout = layouts[key];
        const dateStr = new Date(layout.createdAt).toLocaleString();
        const div = document.createElement('div');
        div.className = 'dl-item-card';

        const iconsLabel = (currentDictionary && currentDictionary['dl_icons']) ? currentDictionary['dl_icons'] : 'simge';
        const iconCount = layout.icons ? layout.icons.length : 0;
        const iconBadge = `<span class="dl-badge"><i class="fa-solid fa-shapes" style="color:#00d2d3;"></i> <span>${iconCount} ${iconsLabel}</span></span>`;

        let monitorBadge = '';
        if (layout.monitorInfo) {
          const monitorLabel = (currentDictionary && currentDictionary['dl_monitors']) ? currentDictionary['dl_monitors'] : 'Monitör';
          const resolutions = Array.isArray(layout.monitorInfo.resolutions) ? layout.monitorInfo.resolutions.join(', ') : '';
          const resText = resolutions ? ` (${resolutions})` : '';
          monitorBadge = `<span class="dl-badge"><i class="fa-solid fa-desktop" style="color:#a208ff;"></i> <span>${layout.monitorInfo.count} ${monitorLabel}${resText}</span></span>`;
        }

        const dateBadge = `<span class="dl-badge"><i class="fa-regular fa-clock" style="color:#ff9f43;"></i> <span>${dateStr}</span></span>`;

        const safeKey = escapeHtml(key);
        const restoreText = (currentDictionary && currentDictionary['dl_restore_btn']) || 'Yükle';
        const deleteText = (currentDictionary && currentDictionary['dl_delete_btn']) || 'Sil';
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
            <button class="btn btn-primary btn-restore-layout" data-name="${safeKey}" style="padding:8px 16px; font-size:13px; background:var(--primary); border:none;" data-i18n="dl_restore_btn">${escapeHtml(restoreText)}</button>
            <button class="btn btn-danger btn-delete-layout" data-name="${safeKey}" style="padding:8px 16px; font-size:13px;" data-i18n="dl_delete_btn">${escapeHtml(deleteText)}</button>
          </div>
        `;
        desktopLayoutList.appendChild(div);
      });

      if (typeof window.applyTranslations === 'function') window.applyTranslations();

      document.querySelectorAll('.btn-restore-layout').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const targetBtn = e.currentTarget;
          const name = targetBtn.getAttribute('data-name');
          targetBtn.innerHTML = '<i class="fa-solid fa-hourglass-half"></i>';
          targetBtn.disabled = true;
          try {
            const res = await window.electronAPI.restoreDesktopLayout(name);
            if (res.success) {
              showToast('dl_toast_restored', 'success');
            } else {
              showToast('msg_error_prefix', 'error', res.message || '');
            }
          } catch (err) {
            showToast('msg_error_prefix', 'error', err.message || '');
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
              showToast('dl_toast_deleted', 'success');
              refreshDesktopLayouts();
            } else {
              showToast('msg_error_prefix', 'error', res.message || '');
            }
          } catch (err) {
            showToast('msg_error_prefix', 'error', err.message || '');
          }
        });
      });
    } catch (e) {
      desktopLayoutList.innerHTML = '<div style="color:red; text-align:center;">' + escapeHtml(e.message) + '</div>';
    }
  }

  if (btnSaveDesktopLayout) {
    btnSaveDesktopLayout.addEventListener('click', async () => {
      const currentDictionary = getDictionary();
      const name = desktopLayoutNameInput.value.trim();
      if (!name) {
        showToast('dl_toast_enter_name', 'error');
        return;
      }
      if (!window.electronAPI) return;
      btnSaveDesktopLayout.innerHTML = '<i class="fa-solid fa-hourglass-half"></i>';
      btnSaveDesktopLayout.disabled = true;
      try {
        const res = await window.electronAPI.saveDesktopLayout(name);
        if (res.success) {
          showToast('dl_toast_saved', 'success');
          desktopLayoutNameInput.value = '';
          refreshDesktopLayouts();
        } else {
          showToast('msg_error_prefix', 'error', res.message || '');
        }
      } catch (err) {
        showToast('msg_error_prefix', 'error', err.message || '');
      } finally {
        btnSaveDesktopLayout.innerText = currentDictionary['dl_save_btn'] || 'Mevcut Düzeni Kaydet';
        btnSaveDesktopLayout.disabled = false;
      }
    });
  }
}
