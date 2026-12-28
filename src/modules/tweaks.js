import { showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initTweaks() {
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
        el.checked = statuses[tweakId] || false;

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
      const checkbox = document.getElementById(tId);
      if (checkbox) {
        checkbox.checked = statuses[tId] || false;
      }
    }
  }

  syncPrivacyTweaks();
  syncAdvancedTweaks();

  // --- Tweaks Sub-System Logic ---
  const subViewTweaks = document.getElementById('subview-tweaks');
  const btnOpenTweaks = document.getElementById('btn-open-tweaks');
  const btnBackTweaks = document.getElementById('btn-back-tweaks');
  let tweaksCaller = 'tools';
  const btnUninstallEdge = document.getElementById('btn-uninstall-edge');
  const btnUninstallOnedrive = document.getElementById('btn-uninstall-onedrive');

  async function checkDebloatStatus() {
    if (!window.electronAPI) return;
    const dict = getDictionary();
    const status = await window.electronAPI.checkDebloatStatus();

    if (btnUninstallEdge) {
      if (!status.edgeInstalled) {
        const span = btnUninstallEdge.querySelector('[data-i18n]');
        if (span) span.innerText = dict.debloat_not_installed || 'Not installed';
        btnUninstallEdge.disabled = true;
        btnUninstallEdge.style.opacity = '0.6';
        btnUninstallEdge.style.cursor = 'not-allowed';
      } else {
        const span = btnUninstallEdge.querySelector('[data-i18n]');
        if (span) span.innerText = dict.btn_edge || 'Uninstall Edge';
        btnUninstallEdge.disabled = false;
        btnUninstallEdge.style.opacity = '1';
        btnUninstallEdge.style.cursor = 'pointer';
      }
    }

    if (btnUninstallOnedrive) {
      if (!status.onedriveInstalled) {
        const span = btnUninstallOnedrive.querySelector('[data-i18n]');
        if (span) span.innerText = dict.debloat_not_installed || 'Not installed';
        btnUninstallOnedrive.disabled = true;
        btnUninstallOnedrive.style.opacity = '0.6';
        btnUninstallOnedrive.style.cursor = 'not-allowed';
      } else {
        const span = btnUninstallOnedrive.querySelector('[data-i18n]');
        if (span) span.innerText = dict.btn_od || 'Remove OneDrive';
        btnUninstallOnedrive.disabled = false;
        btnUninstallOnedrive.style.opacity = '1';
        btnUninstallOnedrive.style.cursor = 'pointer';
      }
    }
  }

  if (btnOpenTweaks) {
    btnOpenTweaks.addEventListener('click', async () => {
      if (typeof window.onMainSubViewOpened === 'function') window.onMainSubViewOpened();
      tweaksCaller = document.querySelector('.view.active')?.id || 'tools';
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

            const newCb = checkbox.cloneNode(true);
            checkbox.parentNode.replaceChild(newCb, checkbox);

            newCb.addEventListener('change', async (e) => {
              const state = e.target.checked;
              const res = await window.electronAPI.applyTweak(tId, state);
              showToast(res.message, res.success ? 'success' : 'error');
              if (!res.success) {
                e.target.checked = !state;
              }
            });
          }
        }
      }
    });
  }

  if (btnBackTweaks) {
    btnBackTweaks.addEventListener('click', () => {
      window.mainViewForwardStack.push(document.getElementById('btn-open-tweaks'));
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      const targetView = document.getElementById(tweaksCaller) || document.getElementById('tools');
      if (targetView) targetView.classList.add('active');
    });
  }

  if (btnUninstallEdge) {
    btnUninstallEdge.addEventListener('click', async () => {
      const dict = getDictionary();
      if (!confirm(dict.msg_edge_confirm || 'Microsoft Edge will be removed. Are you sure?')) return;
      showToast('msg_uninstalling', 'info');
      if (window.electronAPI) {
        const res = await window.electronAPI.runDebloatAction('btn-uninstall-edge');
        showToast(res.message, res.success ? 'success' : 'error');
        if (res.success) checkDebloatStatus();
      }
    });
  }

  if (btnUninstallOnedrive) {
    btnUninstallOnedrive.addEventListener('click', async () => {
      const dict = getDictionary();
      if (!confirm(dict.msg_od_confirm || 'OneDrive will be removed. Are you sure?')) return;
      showToast('msg_uninstalling', 'info');
      if (window.electronAPI) {
        const res = await window.electronAPI.runDebloatAction('btn-uninstall-onedrive');
        showToast(res.message, res.success ? 'success' : 'error');
        if (res.success) checkDebloatStatus();
      }
    });
  }
}
