import { escapeHtml } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initDashboard() {
  // --- Dashboard Logic ---
  if (window.electronAPI) {
    window.electronAPI.getSystemInfo().then(info => {
      const dict = getDictionary();
      const osEl = document.getElementById('os-version');
      if (osEl) osEl.innerText = info.osVersion;

      const { days, hours, minutes } = info.uptimeRaw;
      let uptimeStr = '';
      if (days > 0) uptimeStr += `${days} ${dict.unit_day || 'Day'}, `;
      uptimeStr += `${hours} ${dict.unit_hour || 'Hour'}, ${minutes} ${dict.unit_min || 'Min'}`;

      const uptimeEl = document.getElementById('system-uptime');
      if (uptimeEl) uptimeEl.innerText = uptimeStr;

      const hwContainer = document.getElementById('hw-cards-container');
      const refreshBtn = document.getElementById('btn-refresh-hw');

      if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
          refreshBtn.style.transform = 'rotate(180deg)';
          setTimeout(() => { refreshBtn.style.transform = 'rotate(0deg)'; }, 300);
          loadHardwareCards(true);
        });
      }

      if (hwContainer) loadHardwareCards(false);

      function loadHardwareCards(forceReload) {
        const tr = window.appTranslations || {};
        const getLbl = (k, f) => tr[k] ? tr[k] : f;

        const cached = localStorage.getItem('hwCache');
        let needsRefresh = forceReload || !cached;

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
            }).catch(e => console.error('HW fetch fail', e));
          };

          if (!forceReload) {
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
            const safeDiskName = escapeHtml(disk.name || getLbl('msg_hw_unknown', 'Unknown'));
            html += `
                      <div class="hw-card" style="border-left: 3px solid var(--primary);">
                        <div class="hw-icon"><i class="fa-solid fa-hard-drive"></i></div>
                        <div class="hw-badge">${disk.sizeGB} GB</div>
                        <div class="hw-details">
                          <span class="hw-label"><span data-i18n="dash_hw_disk">${getLbl('dash_hw_disk', 'Storage')}</span> (${disk.type === 'HD' ? 'HDD' : disk.type})</span>
                          <span class="hw-value" title="${safeDiskName}">${safeDiskName}</span>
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
    const systemUptimeEl = document.getElementById('system-uptime');

    async function refreshStats() {
      const isDashboardVisible = dashboardView && dashboardView.classList.contains('active');

      if (!isDashboardVisible) {
        return;
      }

      try {
        const stats = await window.electronAPI.getUsageStats();
        const dict = getDictionary();

        if (stats.uptimeRaw && (uptimeTick === 0 || uptimeTick % 12 === 0)) {
          const { days, hours, minutes } = stats.uptimeRaw;
          let uptimeStr = '';
          if (days > 0) uptimeStr += `${days} ${dict.unit_day || 'Day'}, `;
          uptimeStr += `${hours} ${dict.unit_hour || 'Hour'}, ${minutes} ${dict.unit_min || 'Min'}`;
          if (systemUptimeEl && systemUptimeEl.innerText !== uptimeStr) {
            systemUptimeEl.innerText = uptimeStr;
          }
        }

        uptimeTick++;
      } catch (e) {}
    }
    window.refreshStats = refreshStats;

    document.querySelectorAll('.nav-links li').forEach(link => {
      link.addEventListener('click', () => {
        if (link.getAttribute('data-target') === 'dashboard') {
          uptimeTick = 0;
          refreshStats();
        }
      });
    });

    refreshStats();
    setInterval(() => {
      refreshStats();
    }, 5000);
  } else {
    const osEl = document.getElementById('os-version');
    const upEl = document.getElementById('system-uptime');
    if (osEl) osEl.innerText = 'Windows 11 (Mock)';
    if (upEl) upEl.innerText = '2 Gün, 4 Saat';
  }
}
