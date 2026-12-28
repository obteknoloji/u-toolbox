import { escapeHtml, safeJsonParse, showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

const STORAGE_KEY = 'oledVignetteSettings';
const DEFAULT_SETTINGS = {
  intensity: 65,
  top: 12,
  right: 10,
  bottom: 14,
  left: 10,
  displayIds: []
};

function makeGrad(dir, pct, alpha) {
  if (!pct || pct <= 0 || alpha <= 0) return 'none';
  const s1 = (pct * 0.42).toFixed(2);
  const s2 = (pct * 0.75).toFixed(2);
  const s3 = pct.toFixed(2);
  const a0 = alpha.toFixed(3);
  const a1 = (alpha * 0.68).toFixed(3);
  const a2 = (alpha * 0.25).toFixed(3);
  return `linear-gradient(${dir}, rgba(0,0,0,${a0}) 0%, rgba(0,0,0,${a1}) ${s1}%, rgba(0,0,0,${a2}) ${s2}%, rgba(0,0,0,0) ${s3}%)`;
}

export function initVignette({ openSub, closeSub }) {
  const btnOpen = document.getElementById('btn-open-oled-vignette');
  const btnBack = document.getElementById('btn-back-oled-vignette');
  const subview = document.getElementById('subview-oled-vignette');

  const btnToggle = document.getElementById('btn-toggle-vignette');
  const btnToggleText = document.getElementById('btn-toggle-vignette-text');
  const statusDot = document.getElementById('vignette-status-dot');
  const statusVal = document.getElementById('vignette-status-val');
  const btnReset = document.getElementById('btn-vignette-reset');
  const btnRefreshDisplays = document.getElementById('btn-vignette-refresh-displays');
  const displaysListEl = document.getElementById('vignette-displays-list');

  const stage = document.getElementById('vignette-preview-stage');
  const vpTop = document.getElementById('vp-top');
  const vpRight = document.getElementById('vp-right');
  const vpBottom = document.getElementById('vp-bottom');
  const vpLeft = document.getElementById('vp-left');

  const vgTop = document.getElementById('vg-top');
  const vgRight = document.getElementById('vg-right');
  const vgBottom = document.getElementById('vg-bottom');
  const vgLeft = document.getElementById('vg-left');

  const vhTop = document.getElementById('vh-top');
  const vhRight = document.getElementById('vh-right');
  const vhBottom = document.getElementById('vh-bottom');
  const vhLeft = document.getElementById('vh-left');

  const sliders = {
    intensity: document.getElementById('vignette-slider-intensity'),
    top: document.getElementById('vignette-slider-top'),
    right: document.getElementById('vignette-slider-right'),
    bottom: document.getElementById('vignette-slider-bottom'),
    left: document.getElementById('vignette-slider-left')
  };

  const vals = {
    intensity: document.getElementById('vignette-val-intensity'),
    top: document.getElementById('vignette-val-top'),
    right: document.getElementById('vignette-val-right'),
    bottom: document.getElementById('vignette-val-bottom'),
    left: document.getElementById('vignette-val-left')
  };

  if (!subview) return;

  const saved = safeJsonParse(localStorage.getItem(STORAGE_KEY), null);
  const state = {
    enabled: false,
    intensity: saved && Number.isFinite(Number(saved.intensity)) ? Math.max(0, Math.min(100, Math.round(Number(saved.intensity)))) : DEFAULT_SETTINGS.intensity,
    top: saved && Number.isFinite(Number(saved.top)) ? Math.max(0, Math.min(50, Math.round(Number(saved.top)))) : DEFAULT_SETTINGS.top,
    right: saved && Number.isFinite(Number(saved.right)) ? Math.max(0, Math.min(50, Math.round(Number(saved.right)))) : DEFAULT_SETTINGS.right,
    bottom: saved && Number.isFinite(Number(saved.bottom)) ? Math.max(0, Math.min(50, Math.round(Number(saved.bottom)))) : DEFAULT_SETTINGS.bottom,
    left: saved && Number.isFinite(Number(saved.left)) ? Math.max(0, Math.min(50, Math.round(Number(saved.left)))) : DEFAULT_SETTINGS.left,
    displayIds: saved && Array.isArray(saved.displayIds) ? saved.displayIds.map(String) : []
  };

  let allDisplays = [];
  let pendingRaf = null;

  function persistSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        intensity: state.intensity,
        top: state.top,
        right: state.right,
        bottom: state.bottom,
        left: state.left,
        displayIds: state.displayIds
      }));
    } catch (e) {}
  }

  function updateStatusUI() {
    const dict = getDictionary();
    if (state.enabled) {
      if (statusDot) {
        statusDot.style.background = '#00e5e6';
        statusDot.style.boxShadow = '0 0 8px rgba(0, 229, 230, 0.75)';
      }
      if (statusVal) {
        statusVal.innerText = (dict && dict['vignette_status_on']) || 'AKTİF';
        statusVal.style.color = '#00e5e6';
      }
      if (btnToggleText) {
        btnToggleText.innerText = (dict && dict['vignette_disable_btn']) || 'Vinyeti Kapat';
      }
      if (btnToggle) {
        btnToggle.style.background = 'linear-gradient(135deg, #eb144c 0%, #ff5252 100%)';
        btnToggle.style.color = '#ffffff';
      }
    } else {
      if (statusDot) {
        statusDot.style.background = '#94a3b8';
        statusDot.style.boxShadow = 'none';
      }
      if (statusVal) {
        statusVal.innerText = (dict && dict['vignette_status_off']) || 'KAPALI';
        statusVal.style.color = 'var(--text-main)';
      }
      if (btnToggleText) {
        btnToggleText.innerText = (dict && dict['vignette_enable_btn']) || 'Vinyeti Etkinleştir';
      }
      if (btnToggle) {
        btnToggle.style.background = 'linear-gradient(135deg, #00b894 0%, #00d2d3 100%)';
        btnToggle.style.color = '#071318';
      }
    }
  }

  function syncPreviewAndSliders() {
    Object.keys(sliders).forEach(key => {
      if (sliders[key]) sliders[key].value = String(state[key]);
      if (vals[key]) vals[key].innerText = `${state[key]}%`;
    });

    const alpha = Math.max(0, Math.min(1, state.intensity / 100)) * 0.94;
    if (vpTop) vpTop.style.background = makeGrad('to bottom', state.top, alpha);
    if (vpRight) vpRight.style.background = makeGrad('to left', state.right, alpha);
    if (vpBottom) vpBottom.style.background = makeGrad('to top', state.bottom, alpha);
    if (vpLeft) vpLeft.style.background = makeGrad('to right', state.left, alpha);

    // Guide lines & handles follow exact edge percentage
    if (vgTop) vgTop.style.top = `${state.top}%`;
    if (vgBottom) vgBottom.style.top = `${100 - state.bottom}%`;
    if (vgLeft) vgLeft.style.left = `${state.left}%`;
    if (vgRight) vgRight.style.left = `${100 - state.right}%`;

    // Keep handles slightly inside visible bounds when edge is 0% or 50%
    if (vhTop) vhTop.style.top = `${Math.max(4, Math.min(50, state.top))}%`;
    if (vhBottom) vhBottom.style.top = `${Math.max(50, Math.min(96, 100 - state.bottom))}%`;
    if (vhLeft) vhLeft.style.left = `${Math.max(3, Math.min(50, state.left))}%`;
    if (vhRight) vhRight.style.left = `${Math.max(50, Math.min(97, 100 - state.right))}%`;
  }

  function pushOverlayUpdate() {
    if (!state.enabled || !window.electronAPI || !window.electronAPI.vignetteApply) return;
    if (pendingRaf) return;
    pendingRaf = requestAnimationFrame(() => {
      pendingRaf = null;
      window.electronAPI.vignetteApply({
        enabled: state.enabled,
        intensity: state.intensity,
        top: state.top,
        right: state.right,
        bottom: state.bottom,
        left: state.left,
        displayIds: state.displayIds
      }).catch(() => {});
    });
  }

  function onValueChanged() {
    syncPreviewAndSliders();
    persistSettings();
    pushOverlayUpdate();
  }

  async function refreshDisplays(force = false) {
    if (!displaysListEl || !window.electronAPI || !window.electronAPI.displayGetAll) return;
    const iconEl = btnRefreshDisplays ? btnRefreshDisplays.querySelector('i') : null;
    if (iconEl) iconEl.classList.add('fa-spin');
    try {
      const res = await window.electronAPI.displayGetAll(force);
      const list = Array.isArray(res) ? res : (res && Array.isArray(res.displays) ? res.displays : []);
      allDisplays = list;

      const validIds = new Set(allDisplays.map(d => String(d.id)));
      state.displayIds = state.displayIds.filter(id => validIds.has(id));
      if (state.displayIds.length === 0 && allDisplays.length > 0) {
        const primary = allDisplays.find(d => d.isPrimary) || allDisplays[0];
        state.displayIds = [String(primary.id)];
        persistSettings();
      }
      renderDisplayChips();
      if (force && state.enabled) {
        pushOverlayUpdate();
      }
    } catch (e) {
      console.error('Vignette refreshDisplays error:', e);
    } finally {
      if (iconEl) {
        setTimeout(() => iconEl.classList.remove('fa-spin'), 250);
      }
    }
  }

  function renderDisplayChips() {
    if (!displaysListEl) return;
    const dict = getDictionary();
    const primaryLabel = (dict && dict['vignette_primary_badge']) || 'Ana';
    displaysListEl.innerHTML = allDisplays.map((d, idx) => {
      const idStr = String(d.id);
      const isActive = state.displayIds.includes(idStr);
      const label = d.name || d.label || `Display ${idx + 1}`;
      const w = d.width || (d.bounds ? d.bounds.width : 0);
      const h = d.height || (d.bounds ? d.bounds.height : 0);
      const resText = (w && h) ? `${w}×${h}` : '';
      return `
        <button type="button" class="vignette-display-chip ${isActive ? 'active' : ''}" data-display-id="${escapeHtml(idStr)}">
          <i class="${isActive ? 'fa-solid fa-square-check' : 'fa-regular fa-square'}"></i>
          <span>${escapeHtml(label)}${d.isPrimary ? ` (${escapeHtml(primaryLabel)})` : ''}</span>
          ${resText ? `<span style="opacity:0.65; font-size:11px;">${escapeHtml(resText)}</span>` : ''}
        </button>
      `;
    }).join('');

    displaysListEl.querySelectorAll('.vignette-display-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const id = chip.getAttribute('data-display-id');
        if (!id) return;
        const idx = state.displayIds.indexOf(id);
        if (idx >= 0) {
          if (state.displayIds.length > 1) {
            state.displayIds.splice(idx, 1);
          }
        } else {
          state.displayIds.push(id);
        }
        persistSettings();
        renderDisplayChips();
        pushOverlayUpdate();
      });
    });
  }

  // Bind sliders + mouse wheel scrubbing
  Object.keys(sliders).forEach(key => {
    const el = sliders[key];
    if (!el) return;
    const maxVal = key === 'intensity' ? 100 : 50;
    el.addEventListener('input', () => {
      state[key] = Number(el.value) || 0;
      onValueChanged();
    });

    const wheelTarget = el.closest('.vignette-vslider-col') || el.closest('.vignette-slider-row') || el;
    wheelTarget.addEventListener('wheel', (e) => {
      e.preventDefault();
      const step = e.shiftKey ? 5 : 1;
      const delta = e.deltaY < 0 ? step : -step;
      const next = Math.max(0, Math.min(maxVal, state[key] + delta));
      if (next !== state[key]) {
        state[key] = next;
        onValueChanged();
      }
    }, { passive: false });
  });

  // Bind draggable preview handles
  function bindHandle(handleEl, edge) {
    if (!handleEl || !stage) return;
    let dragging = false;

    handleEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragging = true;
      handleEl.classList.add('dragging');
      handleEl.setPointerCapture(e.pointerId);
    });

    handleEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      let pct = 0;
      if (edge === 'top') {
        pct = ((e.clientY - rect.top) / rect.height) * 100;
      } else if (edge === 'bottom') {
        pct = ((rect.bottom - e.clientY) / rect.height) * 100;
      } else if (edge === 'left') {
        pct = ((e.clientX - rect.left) / rect.width) * 100;
      } else if (edge === 'right') {
        pct = ((rect.right - e.clientX) / rect.width) * 100;
      }

      state[edge] = Math.max(0, Math.min(50, Math.round(pct)));
      onValueChanged();
    });

    const stopDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      handleEl.classList.remove('dragging');
      try {
        handleEl.releasePointerCapture(e.pointerId);
      } catch (err) {}
    };
    handleEl.addEventListener('pointerup', stopDrag);
    handleEl.addEventListener('pointercancel', stopDrag);
  }

  bindHandle(vhTop, 'top');
  bindHandle(vhBottom, 'bottom');
  bindHandle(vhLeft, 'left');
  bindHandle(vhRight, 'right');

  // Reset all 4 edges to 0%
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      state.top = 0;
      state.right = 0;
      state.bottom = 0;
      state.left = 0;
      onValueChanged();
    });
  }

  if (btnRefreshDisplays) {
    btnRefreshDisplays.addEventListener('click', () => refreshDisplays(true));
  }

  if (btnToggle) {
    btnToggle.addEventListener('click', async () => {
      if (!window.electronAPI) return;
      if (!state.enabled) {
        if (allDisplays.length === 0) await refreshDisplays();
        const res = await window.electronAPI.vignetteApply({
          enabled: true,
          intensity: state.intensity,
          top: state.top,
          right: state.right,
          bottom: state.bottom,
          left: state.left,
          displayIds: state.displayIds
        });
        state.enabled = Boolean(res && res.success);
        updateStatusUI();
        if (state.enabled) showToast('vignette_enabled_toast', 'success');
      } else {
        await window.electronAPI.vignetteStop();
        state.enabled = false;
        updateStatusUI();
        showToast('vignette_disabled_toast', 'info');
      }
    });
  }

  if (btnOpen && btnBack) {
    btnOpen.addEventListener('click', async () => {
      openSub(subview);
      syncPreviewAndSliders();
      if (window.electronAPI && window.electronAPI.vignetteGetStatus) {
        try {
          const st = await window.electronAPI.vignetteGetStatus();
          state.enabled = Boolean(st && st.enabled);
        } catch (e) {}
      }
      updateStatusUI();
      refreshDisplays();
    });

    btnBack.addEventListener('click', () => closeSub(subview));
  }

  syncPreviewAndSliders();
  updateStatusUI();
}
