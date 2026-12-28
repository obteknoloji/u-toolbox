const { exec, execFile } = require('child_process');
const { Resolver: DnsResolver } = require('dns').promises;
const { performance } = require('perf_hooks');

const POPULAR_DNS_PROVIDERS = [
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
    primary: '77.88.8.8',
    secondary: '77.88.8.1',
    tagTr: 'Hızlı & Kararlı • DNSSEC Korumalı',
    tagEn: 'Fast & Reliable • DNSSEC Protected',
    icon: 'fa-globe',
    color: '#ff3333'
  }
];

const IPV4_REGEX = /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

let cachedNetworkInfo = null;
let lastNetworkInfoFetchTime = 0;

function fetchNetworkInfoAsync() {
  return new Promise((resolve) => {
    const psScript = `$a = Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | Select-Object -First 1; if ($a) { $dns = (Get-DnsClientServerAddress -InterfaceIndex $a.ifIndex -AddressFamily IPv4).ServerAddresses; $staticNs = (Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\$($a.InterfaceGuid)" -Name NameServer -ErrorAction SilentlyContinue).NameServer; $isDhcp = [string]::IsNullOrWhiteSpace($staticNs); [PSCustomObject]@{ name = $a.Name; desc = $a.InterfaceDescription; ifIndex = $a.ifIndex; dns = $dns; isDhcp = $isDhcp } | ConvertTo-Json -Compress } else { '{}' }`;
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript], { windowsHide: true }, (err, stdout) => {
      if (err || !stdout.trim()) {
        return resolve({ success: false, error: err ? err.message : 'No active network adapter found' });
      }
      try {
        const data = JSON.parse(stdout.trim());
        const dnsList = Array.isArray(data.dns) ? data.dns : (data.dns ? [data.dns] : []);
        const res = {
          success: true,
          adapterName: data.name,
          adapterDesc: data.desc,
          ifIndex: data.ifIndex,
          currentDns: dnsList,
          isDhcp: data.isDhcp === true
        };
        cachedNetworkInfo = res;
        lastNetworkInfoFetchTime = Date.now();
        resolve(res);
      } catch (parseErr) {
        resolve({ success: false, error: parseErr.message });
      }
    });
  });
}

function warmUp() {
  setTimeout(() => { fetchNetworkInfoAsync().catch(() => {}); }, 1200);
}

function register({ ipcMain, getTrayLabels }) {
  const getLabel = (k, fb) => {
    const t = (getTrayLabels && getTrayLabels()) || {};
    return t[k] || fb;
  };
  ipcMain.handle('dns-get-network-info', async (event, force = false) => {
    const now = Date.now();
    if (!force && cachedNetworkInfo && (now - lastNetworkInfoFetchTime < 20000)) {
      return cachedNetworkInfo;
    }
    return fetchNetworkInfoAsync();
  });

  ipcMain.handle('dns-run-benchmark', async (event, customCurrentDns = []) => {
    const domainsToTest = ['google.com', 'cloudflare.com', 'microsoft.com', 'wikipedia.org', 'amazon.com'];

    try {
      const warmupResolver = new DnsResolver();
      warmupResolver.setServers(['8.8.8.8']);
      await Promise.race([
        warmupResolver.resolve4('google.com'),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 800))
      ]).catch(() => {});
    } catch (e) {}

    let providers = [...POPULAR_DNS_PROVIDERS];

    if (customCurrentDns && customCurrentDns.length > 0) {
      const currentIp = customCurrentDns[0];
      const isAlreadyInList = providers.some(p => p.primary === currentIp);
      if (!isAlreadyInList && currentIp && !currentIp.startsWith('127.')) {
        providers.unshift({
          id: 'current_dns',
          name: 'Mevcut / ISP DNS (Current)',
          primary: currentIp,
          secondary: customCurrentDns[1] || '',
          tagTr: 'Şu Anda Kullandığınız DNS',
          tagEn: 'Your Current Active DNS',
          icon: 'fa-wifi',
          color: '#a55eea'
        });
      }
    }

    const results = [];

    for (const p of providers) {
      let totalMs = 0;
      let successCount = 0;
      const resolver = new DnsResolver();
      try {
        resolver.setServers([p.primary]);
      } catch (e) {}

      const domainMetrics = await Promise.all(domainsToTest.map(async (domain) => {
        const startTime = performance.now();
        let timeoutId;
        try {
          await Promise.race([
            resolver.resolve4(domain),
            new Promise((_, reject) => {
              timeoutId = setTimeout(() => reject(new Error('Timeout')), 1500);
            })
          ]);
          return performance.now() - startTime;
        } catch (err) {
          return null;
        } finally {
          if (timeoutId) clearTimeout(timeoutId);
        }
      }));

      for (const ms of domainMetrics) {
        if (ms !== null) {
          totalMs += ms;
          successCount++;
        }
      }

      const avgMs = successCount > 0 ? Math.round((totalMs / successCount) * 10) / 10 : 999;
      const resItem = {
        id: p.id,
        name: p.name,
        primary: p.primary,
        secondary: p.secondary,
        tagTr: p.tagTr,
        tagEn: p.tagEn,
        icon: p.icon,
        color: p.color,
        avgMs: avgMs,
        successCount: successCount,
        totalQueries: domainsToTest.length,
        isTimeout: successCount === 0
      };

      results.push(resItem);
      event.sender.send('dns-benchmark-progress', resItem);
    }

    results.sort((a, b) => a.avgMs - b.avgMs);
    return { success: true, results };
  });

  ipcMain.handle('dns-apply', async (event, { ifIndex, primaryDns, secondaryDns }) => {
    return new Promise((resolve) => {
      const idx = Number(ifIndex);
      if (!Number.isInteger(idx) || idx <= 0 || typeof primaryDns !== 'string') {
        return resolve({ success: false, error: getLabel('ipc_err_invalid_params', 'Geçersiz parametreler.') });
      }
      const cleanPrimary = primaryDns.trim();
      const cleanSecondary = secondaryDns ? String(secondaryDns).trim() : '';
      if (!IPV4_REGEX.test(cleanPrimary) || (cleanSecondary && !IPV4_REGEX.test(cleanSecondary))) {
        return resolve({ success: false, error: getLabel('ipc_err_invalid_dns_ip', 'Geçersiz DNS IP adresi.') });
      }
      const dnsArrayStr = cleanSecondary ? `@('${cleanPrimary}', '${cleanSecondary}')` : `@('${cleanPrimary}')`;
      const psScript = `Set-DnsClientServerAddress -InterfaceIndex ${idx} -ServerAddresses ${dnsArrayStr}; Clear-DnsClientCache`;

      execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript], { windowsHide: true }, (err, stdout, stderr) => {
        if (err) {
          resolve({ success: false, error: stderr || err.message });
        } else {
          cachedNetworkInfo = null;
          lastNetworkInfoFetchTime = 0;
          resolve({ success: true });
        }
      });
    });
  });

  ipcMain.handle('dns-reset-dhcp', async (event, ifIndex) => {
    return new Promise((resolve) => {
      const idx = Number(ifIndex);
      if (!Number.isInteger(idx) || idx <= 0) {
        return resolve({ success: false, error: getLabel('ipc_err_no_adapter', 'Ağ adaptörü bulunamadı.') });
      }
      const psScript = `Set-DnsClientServerAddress -InterfaceIndex ${idx} -ResetServerAddresses; Clear-DnsClientCache`;
      execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript], { windowsHide: true }, (err, stdout, stderr) => {
        if (err) {
          resolve({ success: false, error: stderr || err.message });
        } else {
          cachedNetworkInfo = null;
          lastNetworkInfoFetchTime = 0;
          resolve({ success: true });
        }
      });
    });
  });

  ipcMain.handle('dns-flush-cache', async () => {
    return new Promise((resolve) => {
      exec('ipconfig /flushdns', { windowsHide: true }, (err, stdout) => {
        if (err) {
          exec('powershell -NoProfile -ExecutionPolicy Bypass -Command "Clear-DnsClientCache"', { windowsHide: true }, (psErr) => {
            if (psErr) {
              resolve({ success: false, error: err.message || psErr.message });
            } else {
              resolve({ success: true, output: 'Clear-DnsClientCache' });
            }
          });
        } else {
          resolve({ success: true, output: stdout });
        }
      });
    });
  });
}

module.exports = { register, warmUp };
