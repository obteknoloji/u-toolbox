const https = require('https');

function register({ app, ipcMain, autoUpdater, getMainWindow }) {
  autoUpdater.autoDownload = false;
  if (!app.isPackaged) {
    autoUpdater.forceDevUpdateConfig = true;
  }

  autoUpdater.on('update-available', (info) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) win.webContents.send('updater-event', { type: 'update-available', info });
  });
  autoUpdater.on('update-not-available', (info) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) win.webContents.send('updater-event', { type: 'update-not-available', info });
  });
  autoUpdater.on('download-progress', (progressObj) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) win.webContents.send('updater-event', { type: 'download-progress', progress: progressObj });
  });
  autoUpdater.on('update-downloaded', (info) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) win.webContents.send('updater-event', { type: 'update-downloaded', info });
  });
  autoUpdater.on('error', (err) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) win.webContents.send('updater-event', { type: 'error', error: err.message });
  });

  ipcMain.handle('check-for-updates', async () => {
    try {
      const result = await autoUpdater.checkForUpdates();
      return { success: true, version: result?.updateInfo?.version };
    } catch (err) {
      console.warn('autoUpdater check failed, trying GitHub API fallback:', err.message);
      try {
        const fetchRelease = () => new Promise((resolve, reject) => {
          const req = https.get('https://api.github.com/repos/obteknoloji/u-toolbox/releases/latest', {
            headers: { 'User-Agent': 'u-toolbox' }
          }, (res) => {
            let data = '';
            res.on('data', chunk => { data += chunk; });
            res.on('end', () => {
              try {
                resolve(JSON.parse(data));
              } catch (e) { reject(e); }
            });
          });
          req.on('error', reject);
        });
        const release = await fetchRelease();
        if (release && release.tag_name) {
          const latestVer = release.tag_name.replace(/^v/, '');
          const currentVer = app.getVersion().replace(/^v/, '');
          const vA = latestVer.split('.').map(n => parseInt(n, 10) || 0);
          const vB = currentVer.split('.').map(n => parseInt(n, 10) || 0);
          let isNewer = false;
          for (let i = 0; i < Math.max(vA.length, vB.length); i++) {
            const numA = vA[i] || 0;
            const numB = vB[i] || 0;
            if (numA > numB) { isNewer = true; break; }
            if (numA < numB) { isNewer = false; break; }
          }

          const win = getMainWindow();
          if (isNewer) {
            if (win && !win.isDestroyed()) win.webContents.send('updater-event', { type: 'update-available', info: { version: release.tag_name } });
            return { success: true, version: release.tag_name };
          } else {
            if (win && !win.isDestroyed()) win.webContents.send('updater-event', { type: 'update-not-available', info: { version: release.tag_name } });
            return { success: true, version: release.tag_name };
          }
        }
      } catch (apiErr) {
        console.error('GitHub fallback check failed:', apiErr.message);
      }
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('download-update', async () => {
    try {
      await autoUpdater.downloadUpdate();
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('quit-and-install', () => {
    autoUpdater.quitAndInstall(true, true);
  });
}

module.exports = { register };
