import { escapeHtml, showToast } from '../utils/helpers.js';
import { getCurrentLang, getDictionary } from '../utils/i18n.js';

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

export function initDns({ openSub, closeSub }) {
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
  let lastBenchmarkResults = null;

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

  function isProviderActive(p) {
    if (!currentNetworkInfo || currentNetworkInfo.isDhcp === true) return false;
    const dnsList = currentNetworkInfo.currentDns || [];
    if (!dnsList[0] || dnsList[0] !== p.primary) return false;
    if (p.secondary && dnsList[1] && dnsList[1] !== p.secondary) return false;
    return true;
  }

  function updateDnsCurrentDisplay() {
    if (!dnsCurrentVal) return;
    const currentDictionary = getDictionary();
    const dhcpLabel = (currentDictionary && currentDictionary['dns_dhcp_active']) || 'Otomatik (DHCP)';
    if (currentNetworkInfo && currentNetworkInfo.currentDns && currentNetworkInfo.currentDns.length > 0) {
      const dnsList = currentNetworkInfo.currentDns;
      if (currentNetworkInfo.isDhcp === true) {
        dnsCurrentVal.innerHTML = `<span style="color:var(--text-main); font-weight:700; margin-right:6px;">${escapeHtml(dhcpLabel)}</span><span style="color:var(--primary); font-weight:600;">${escapeHtml(dnsList.join(' • '))}</span>`;
        return;
      }
      const matched = DEFAULT_PROVIDERS_UI.find(p => isProviderActive(p));
      const isEn = getCurrentLang() === 'en';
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
        const dict = getDictionary();
        if (dnsActiveAdapterName) dnsActiveAdapterName.innerText = (dict && dict['dns_no_adapter']) || 'Aktif ağ bağdaştırıcısı bulunamadı';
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
    const currentDictionary = getDictionary();
    const isEn = getCurrentLang() === 'en';
    const orderedProviders = [...DEFAULT_PROVIDERS_UI].sort((a, b) => (isProviderActive(b) ? 1 : 0) - (isProviderActive(a) ? 1 : 0));

    let html = '';
    for (const p of orderedProviders) {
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
        const currentDictionary = getDictionary();
        const primary = btn.getAttribute('data-primary');
        const secondary = btn.getAttribute('data-secondary');
        const name = btn.getAttribute('data-name');
        if (!currentNetworkInfo || !currentNetworkInfo.ifIndex) {
          showToast('dns_toast_no_adapter', 'error');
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
            showToast('dns_toast_apply_failed', 'error', res.error || '');
            btn.disabled = false;
            btn.innerHTML = `<i class="fa-solid fa-bolt"></i> ${(currentDictionary && currentDictionary['dns_apply_btn']) || 'Uygula'}`;
          }
        } catch (err) {
          showToast('msg_error_prefix', 'error', err.message || '');
          btn.disabled = false;
          btn.innerHTML = `<i class="fa-solid fa-bolt"></i> ${(currentDictionary && currentDictionary['dns_apply_btn']) || 'Uygula'}`;
        }
      });
    });
  }

  if (btnOpenDnsBenchmark && subviewDnsBenchmark && btnBackDnsBenchmark) {
    btnOpenDnsBenchmark.addEventListener('click', () => {
      openSub(subviewDnsBenchmark);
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

  if (window.electronAPI && window.electronAPI.onDnsProgress) {
    window.electronAPI.onDnsProgress((item) => {
      const currentDictionary = getDictionary();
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
      const currentDictionary = getDictionary();
      isDnsRaceRunning = true;
      btnStartDnsRace.disabled = true;
      btnStartDnsRace.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${(currentDictionary && currentDictionary['dns_testing_btn']) || 'Test Ediliyor...'}</span>`;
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
        showToast('dns_toast_benchmark_error', 'error', err.message || '');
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
    const currentDictionary = getDictionary();
    lastBenchmarkResults = results;
    const isEn = window.currentLang === 'en';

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
      const currentDictionary = getDictionary();
      if (!currentNetworkInfo || !currentNetworkInfo.ifIndex) {
        showToast('dns_toast_no_adapter', 'error');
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
          showToast('dns_toast_reset_failed', 'error', res.error || '');
        }
      } catch (err) {
        showToast('msg_error_prefix', 'error', err.message || '');
      } finally {
        btnResetDhcpDns.disabled = false;
        btnResetDhcpDns.innerHTML = oldHtml;
      }
    });
  }

  if (btnFlushDnsCache) {
    btnFlushDnsCache.addEventListener('click', async () => {
      const currentDictionary = getDictionary();
      btnFlushDnsCache.disabled = true;
      const oldHtml = btnFlushDnsCache.innerHTML;
      btnFlushDnsCache.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> <span>${(currentDictionary && currentDictionary['dns_flushing']) || 'Temizleniyor...'}</span>`;
      try {
        const res = await window.electronAPI.dnsFlushCache();
        if (res.success) {
          const msg = (currentDictionary && currentDictionary['dns_success_flushed']) || 'DNS önbelleği temizlendi!';
          showToast(msg, 'success');
        } else {
          showToast('dns_toast_flush_failed', 'error', res.error || '');
        }
      } catch (err) {
        showToast('msg_error_prefix', 'error', err.message || '');
      } finally {
        btnFlushDnsCache.disabled = false;
        btnFlushDnsCache.innerHTML = oldHtml;
      }
    });
  }

  renderInitialDnsCards();
  updateDnsCurrentDisplay();
}
