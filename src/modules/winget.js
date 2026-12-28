import { showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

const curatedApps = [
  { id: 'Google.Chrome', name: 'Google Chrome', category: 'cat_browsers', match: ['Google.Chrome', 'Google Chrome'] },
  { id: 'Mozilla.Firefox', name: 'Mozilla Firefox', category: 'cat_browsers', match: ['Mozilla.Firefox', 'Mozilla Firefox'] },
  { id: 'Brave.Brave', name: 'Brave', category: 'cat_browsers', match: ['Brave.Brave', 'Brave-Browser', 'BraveSoftware'] },
  { id: 'Opera.Opera', name: 'Opera', category: 'cat_browsers', match: ['Opera.Opera', 'Opera Stable', 'Opera GX'] },
  { id: 'VivaldiTechnologies.Vivaldi', name: 'Vivaldi', category: 'cat_browsers', match: ['VivaldiTechnologies.Vivaldi', 'Vivaldi'] },
  { id: 'Zen-Team.Zen-Browser', name: 'Zen Browser', category: 'cat_browsers', match: ['Zen-Team.Zen-Browser', 'Zen Browser', 'zen.exe'] },
  { id: 'ImputNet.Helium', name: 'Helium', category: 'cat_browsers', match: ['ImputNet.Helium', 'Helium'] },

  { id: 'Discord.Discord', name: 'Discord', category: 'cat_social', match: ['Discord.Discord', 'Discord'] },
  { id: 'Zoom.Zoom', name: 'Zoom', category: 'cat_social', match: ['Zoom.Zoom', 'Zoom Workplace', 'Zoom Cloud Meetings'] },
  { id: 'SlackTechnologies.Slack', name: 'Slack', category: 'cat_social', match: ['SlackTechnologies.Slack', 'Slack'] },
  { id: 'Microsoft.Teams', name: 'Microsoft Teams', category: 'cat_social', match: ['Microsoft.Teams', 'Microsoft Teams', 'MSTeams'] },
  { id: 'Telegram.TelegramDesktop', name: 'Telegram', category: 'cat_social', match: ['Telegram.TelegramDesktop', 'Telegram Desktop'] },
  { id: 'WhatsApp.WhatsApp', name: 'WhatsApp', category: 'cat_social', match: ['WhatsApp.WhatsApp', 'WhatsAppDesktop', 'WhatsApp'] },
  { id: 'Mozilla.Thunderbird', name: 'Thunderbird', category: 'cat_social', match: ['Mozilla.Thunderbird', 'Mozilla Thunderbird', 'Thunderbird'] },

  { id: 'Valve.Steam', name: 'Steam', category: 'cat_games', match: ['Valve.Steam', 'Steam'] },
  { id: 'EpicGames.EpicGamesLauncher', name: 'Epic Games', category: 'cat_games', match: ['EpicGames.EpicGamesLauncher', 'Epic Games Launcher'] },
  { id: 'GOG.Galaxy', name: 'GOG Galaxy', category: 'cat_games', match: ['GOG.Galaxy', 'GOG GALAXY'] },
  { id: 'ElectronicArts.EADesktop', name: 'EA app', category: 'cat_games', match: ['ElectronicArts.EADesktop', 'EA app', 'EA Desktop'] },
  { id: 'Ubisoft.Connect', name: 'Ubisoft Connect', category: 'cat_games', match: ['Ubisoft.Connect', 'Ubisoft Connect'] },
  { id: 'Blizzard.BattleNet', name: 'Battle.net', category: 'cat_games', match: ['Blizzard.BattleNet', 'Battle.net'] },

  { id: 'Spotify.Spotify', name: 'Spotify', category: 'cat_media', match: ['Spotify.Spotify', 'Spotify'] },
  { id: 'VideoLAN.VLC', name: 'VLC Media Player', category: 'cat_media', match: ['VideoLAN.VLC', 'VLC media player'] },
  { id: 'CodecGuide.K-LiteCodecPack.Standard', name: 'K-Lite Codec Pack', category: 'cat_media', match: ['CodecGuide.K-LiteCodecPack', 'K-Lite Codec Pack'] },
  { id: 'OBSProject.OBSStudio', name: 'OBS Studio', category: 'cat_media', match: ['OBSProject.OBSStudio', 'OBS Studio'] },
  { id: 'ShareX.ShareX', name: 'ShareX', category: 'cat_media', match: ['ShareX.ShareX', 'ShareX'] },
  { id: 'GIMP.GIMP', name: 'GIMP', category: 'cat_media', match: ['GIMP.GIMP', 'GIMP 2'] },
  { id: 'dotPDN.PaintDotNet', name: 'Paint.NET', category: 'cat_media', match: ['dotPDN.PaintDotNet', 'paint.net'] },
  { id: 'Audacity.Audacity', name: 'Audacity', category: 'cat_media', match: ['Audacity.Audacity', 'Audacity'] },
  { id: 'Figma.Figma', name: 'Figma', category: 'cat_media', match: ['Figma.Figma', 'Figma'] },
  { id: 'BlenderFoundation.Blender', name: 'Blender', category: 'cat_media', match: ['BlenderFoundation.Blender', 'Blender'] },

  { id: 'voidtools.Everything', name: 'Everything', category: 'cat_tools', match: ['voidtools.Everything', 'Everything'] },
  { id: '7zip.7zip', name: '7-Zip', category: 'cat_tools', match: ['7zip.7zip', '7-Zip'] },
  { id: 'RARLab.WinRAR', name: 'WinRAR', category: 'cat_tools', match: ['RARLab.WinRAR', 'WinRAR'] },
  { id: 'GeekUninstaller.GeekUninstaller', name: 'Geek Uninstaller', category: 'cat_tools', match: ['GeekUninstaller.GeekUninstaller', 'Geek Uninstaller'] },
  { id: 'Microsoft.PowerToys', name: 'PowerToys', category: 'cat_tools', match: ['Microsoft.PowerToys', 'PowerToys'] },
  { id: 'Rufus.Rufus', name: 'Rufus', category: 'cat_tools', match: ['Rufus.Rufus', 'Rufus'] },
  { id: 'AnyDeskSoftwareGmbH.AnyDesk', name: 'AnyDesk', category: 'cat_tools', match: ['AnyDeskSoftwareGmbH.AnyDesk', 'AnyDesk'] },
  { id: 'TeamViewer.TeamViewer', name: 'TeamViewer', category: 'cat_tools', match: ['TeamViewer.TeamViewer', 'TeamViewer'] },
  { id: 'qBittorrent.qBittorrent', name: 'qBittorrent', category: 'cat_tools', match: ['qBittorrent.qBittorrent', 'qBittorrent'] },

  { id: 'Notepad++.Notepad++', name: 'Notepad++', category: 'cat_dev', match: ['Notepad++.Notepad++', 'Notepad++'] },
  { id: 'Microsoft.VisualStudioCode', name: 'VS Code', category: 'cat_dev', match: ['Microsoft.VisualStudioCode', 'Visual Studio Code'] },
  { id: 'Git.Git', name: 'Git', category: 'cat_dev', match: ['Git.Git', 'Git'] },
  { id: 'GitHub.GitHubDesktop', name: 'GitHub Desktop', category: 'cat_dev', match: ['GitHub.GitHubDesktop', 'GitHub Desktop'] },
  { id: 'Termius.Termius', name: 'Termius', category: 'cat_dev', match: ['Termius.Termius', 'Termius'] },
  { id: 'Docker.DockerDesktop', name: 'Docker Desktop', category: 'cat_dev', match: ['Docker.DockerDesktop', 'Docker Desktop'] },
  { id: 'OpenJS.NodeJS', name: 'Node.js', category: 'cat_dev', match: ['OpenJS.NodeJS', 'Node.js'] },
  { id: 'Python.Python.3.12', name: 'Python 3.12', category: 'cat_dev', match: ['Python.Python.3', 'Python 3.'] },

  { id: 'Notion.Notion', name: 'Notion', category: 'cat_cloud', match: ['Notion.Notion', 'Notion'] },
  { id: 'Obsidian.Obsidian', name: 'Obsidian', category: 'cat_cloud', match: ['Obsidian.Obsidian', 'Obsidian'] },
  { id: 'Google.GoogleDrive', name: 'Google Drive', category: 'cat_cloud', match: ['Google.GoogleDrive', 'Google Drive'] },
  { id: 'Dropbox.Dropbox', name: 'Dropbox', category: 'cat_cloud', match: ['Dropbox.Dropbox', 'Dropbox'] },
  { id: 'TheDocumentFoundation.LibreOffice', name: 'LibreOffice', category: 'cat_cloud', match: ['TheDocumentFoundation.LibreOffice', 'LibreOffice'] },

  { id: 'Bitwarden.Bitwarden', name: 'Bitwarden', category: 'cat_security', match: ['Bitwarden.Bitwarden', 'Bitwarden'] },
  { id: 'Malwarebytes.Malwarebytes', name: 'Malwarebytes', category: 'cat_security', match: ['Malwarebytes.Malwarebytes', 'Malwarebytes'] },
  { id: 'ProtonTechnologies.ProtonVPN', name: 'Proton VPN', category: 'cat_security', match: ['ProtonTechnologies.ProtonVPN', 'Proton VPN', 'ProtonVPN'] },
  { id: 'Cloudflare.Warp', name: 'Cloudflare WARP', category: 'cat_security', match: ['Cloudflare.Warp', 'Cloudflare WARP'] }
];

export function initWinget({ openSub, closeSub }) {
  const btnOpenQuickInstall = document.getElementById('btn-open-quick-install');
  const btnBackQuickInstall = document.getElementById('btn-back-quick-install');
  const subviewQuickInstall = document.getElementById('subview-quick-install');
  const btnQuickInstallStart = document.getElementById('btn-quick-install-start');
  const qiProgressContainer = document.getElementById('qi-progress-container');
  const qiProgressLog = document.getElementById('qi-progress-log');

  let installedAppIds = new Set();

  function updateQuickInstallButtonState() {
    const activeCheckboxes = document.querySelectorAll('.qi-checkbox:checked:not(:disabled)');
    if (btnQuickInstallStart) {
      btnQuickInstallStart.disabled = (activeCheckboxes.length === 0);
    }
  }

  function renderQuickInstallGrid() {
    const currentDictionary = getDictionary();
    const container = document.getElementById('qi-apps-grid');
    if (!container) return;

    const grouped = {};
    curatedApps.forEach(app => {
      if (!grouped[app.category]) grouped[app.category] = [];
      grouped[app.category].push(app);
    });

    const installedText = currentDictionary.qi_installed || 'Yüklü';
    const alreadyInstalledTip = currentDictionary.qi_already_installed_tip || 'Bu program sisteminizde zaten yüklü';

    let html = '';
    for (const [category, apps] of Object.entries(grouped)) {
      const catTitle = currentDictionary[category] || category;
      html += `<div class="qi-category-header" style="grid-column: 1 / -1; margin-top:16px; margin-bottom:6px; border-bottom:1px solid var(--panel-border); padding-bottom:4px;">
                 <h3 style="font-size:15px; color:var(--primary); margin:0; text-transform:uppercase; letter-spacing:0.5px;" data-i18n="${category}">${catTitle}</h3>
               </div>`;
      apps.forEach(app => {
        const isInstalled = installedAppIds.has(app.id);
        if (isInstalled) {
          html += `
            <div class="qi-card qi-card-installed" id="card-${app.id.replace(/\./g, '-')}" title="${alreadyInstalledTip}">
              <div style="display:flex; align-items:center; gap:10px; width:100%;">
                <input type="checkbox" class="qi-checkbox" value="${app.id}" id="chk-${app.id}" disabled style="width:16px; height:16px; cursor:not-allowed; opacity:0.4; flex-shrink:0;">
                <label style="cursor:default; margin:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; flex-grow:1;">
                  <span style="font-weight:600; font-size:14px; color:var(--text-muted);">${app.name}</span>
                </label>
                <span class="badge-installed"><i class="fa-solid fa-check"></i> <span>${installedText}</span></span>
              </div>
            </div>
          `;
        } else {
          html += `
            <div class="qi-card" id="card-${app.id.replace(/\./g, '-')}">
              <input type="checkbox" class="qi-checkbox" value="${app.id}" id="chk-${app.id}" style="width:16px; height:16px; accent-color:var(--primary); cursor:pointer; flex-shrink:0;">
              <label for="chk-${app.id}" style="display:flex; align-items:center; gap:10px; cursor:pointer; width:100%; margin:0;">
                <span style="font-weight:600; font-size:14px; color:var(--text-main);">${app.name}</span>
              </label>
            </div>
          `;
        }
      });
    }
    container.innerHTML = html;

    container.querySelectorAll('.qi-checkbox:not(:disabled)').forEach(cb => {
      cb.addEventListener('change', updateQuickInstallButtonState);
    });

    updateQuickInstallButtonState();
  }

  async function loadQuickInstallApps() {
    const currentDictionary = getDictionary();
    const scanningBanner = document.getElementById('qi-scanning-banner');
    const summaryBanner = document.getElementById('qi-installed-summary');
    const summaryText = document.getElementById('qi-installed-summary-text');

    if (scanningBanner) scanningBanner.classList.remove('hidden');
    if (summaryBanner) summaryBanner.classList.add('hidden');
    if (btnQuickInstallStart) btnQuickInstallStart.disabled = true;

    renderQuickInstallGrid();

    if (window.electronAPI && window.electronAPI.getInstalledApps) {
      try {
        const res = await window.electronAPI.getInstalledApps(curatedApps);
        if (res && res.success && res.installedIds) {
          installedAppIds = new Set(res.installedIds);
        }
      } catch (e) {
        console.error('Error fetching installed apps:', e);
      }
    }

    if (scanningBanner) scanningBanner.classList.add('hidden');

    if (summaryBanner && summaryText) {
      const installedCount = installedAppIds.size;
      const totalCount = curatedApps.length;
      let statTemplate = currentDictionary.qi_installed_stats || '{installed} / {total} program sisteminizde zaten kurulu';
      summaryText.innerText = statTemplate.replace('{installed}', installedCount).replace('{total}', totalCount);
      summaryBanner.classList.remove('hidden');
    }

    renderQuickInstallGrid();
  }

  if (btnOpenQuickInstall && btnBackQuickInstall && subviewQuickInstall) {
    btnOpenQuickInstall.addEventListener('click', () => {
      openSub(subviewQuickInstall);
      loadQuickInstallApps();
    });
    btnBackQuickInstall.addEventListener('click', () => closeSub(subviewQuickInstall));
  }

  const btnQiProgressClose = document.getElementById('btn-qi-progress-close');
  if (btnQiProgressClose) {
    btnQiProgressClose.addEventListener('click', () => {
      if (qiProgressContainer) qiProgressContainer.style.display = 'none';
    });
  }

  if (btnQuickInstallStart) {
    btnQuickInstallStart.addEventListener('click', async () => {
      const currentDictionary = getDictionary();
      const checkboxes = document.querySelectorAll('.qi-checkbox:checked:not(:disabled)');
      const selectedIds = Array.from(checkboxes).map(cb => cb.value);

      if (selectedIds.length === 0) {
        showToast(currentDictionary['msg_no_selection'] || 'Please select at least one item!', 'warning');
        return;
      }

      btnQuickInstallStart.disabled = true;
      if (qiProgressContainer) qiProgressContainer.style.display = 'flex';
      if (qiProgressLog) qiProgressLog.innerHTML = `<div style="color:#08a4ff;">Starting installation for ${selectedIds.length} apps...</div>`;

      await window.electronAPI.quickInstall(selectedIds);

      btnQuickInstallStart.disabled = false;
      showToast(currentDictionary['msg_tweak_applied'] || 'Installation process completed!', 'success');

      loadQuickInstallApps();

      setTimeout(() => {
        if (qiProgressContainer && qiProgressContainer.style.display !== 'none') {
          qiProgressContainer.style.display = 'none';
        }
      }, 5000);
    });
  }

  if (window.electronAPI && window.electronAPI.onQuickInstallProgress) {
    window.electronAPI.onQuickInstallProgress((data) => {
      const { status, appId, error, text: outText } = data;
      let color = '#fff';
      let text = '';

      const appName = curatedApps.find(a => a.id === appId)?.name || appId;

      if (!qiProgressLog) return;

      if (status === 'output') {
        let outDiv = document.getElementById('qi-out-' + appId.replace(/\./g, '-'));
        if (!outDiv) {
          outDiv = document.createElement('div');
          outDiv.id = 'qi-out-' + appId.replace(/\./g, '-');
          outDiv.style.color = '#888';
          outDiv.style.marginLeft = '12px';
          outDiv.style.fontSize = '12px';
          qiProgressLog.appendChild(outDiv);
        }
        let lines = outText.split(/[\r\n]+/).map(l => l.trim()).filter(l => l.length > 1 && /[a-zA-Z0-9]/.test(l));
        if (lines.length > 0) {
          let lastLine = lines[lines.length - 1];
          outDiv.innerText = '> ' + lastLine.substring(0, 80) + (lastLine.length > 80 ? '...' : '');

          if (lastLine.includes('Starting package install')) {
            let uacWarn = document.getElementById('uac-warn-' + appId.replace(/\./g, '-'));
            if (!uacWarn) {
              uacWarn = document.createElement('div');
              uacWarn.id = 'uac-warn-' + appId.replace(/\./g, '-');
              uacWarn.style.color = '#ffcc00';
              uacWarn.style.marginTop = '4px';
              uacWarn.style.fontSize = '12px';
              const dict = getDictionary();
              uacWarn.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${(dict && dict['qi_uac_warning']) || 'Lütfen görev çubuğunda yanıp sönen bir Yönetici İzni (UAC) kalkanı olup olmadığını kontrol edin!'}`;
              outDiv.appendChild(uacWarn);
            }
          }
        }
        qiProgressLog.scrollTop = qiProgressLog.scrollHeight;
        return;
      }

      if (status === 'installing') {
        color = '#ff9900';
        text = `[INSTALLING] Downloading and installing ${appName}...`;
      } else if (status === 'success') {
        color = '#00cc99';
        text = `[SUCCESS] ${appName} installed successfully!`;
        installedAppIds.add(appId);
        let outDiv = document.getElementById('qi-out-' + appId.replace(/\./g, '-'));
        if (outDiv) outDiv.remove();
      } else if (status === 'error') {
        color = '#ff4757';
        text = `[ERROR] Failed to install ${appName}: ${error}`;
      }

      const logLine = document.createElement('div');
      logLine.style.color = color;
      logLine.style.marginTop = '4px';
      logLine.textContent = text;
      qiProgressLog.appendChild(logLine);
      qiProgressLog.scrollTop = qiProgressLog.scrollHeight;
    });
  }
}
