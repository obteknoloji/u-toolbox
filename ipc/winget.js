const { execFile } = require('child_process');
const util = require('util');

const execFilePromise = util.promisify(execFile);

function register({ ipcMain }) {
  ipcMain.handle('quick-install', async (event, appIds) => {
    if (!Array.isArray(appIds)) return { success: false, successCount: 0, failCount: 0 };
    let successCount = 0;
    let failCount = 0;
    const safeIdRegex = /^[a-zA-Z0-9._+-]+$/;

    for (const appId of appIds) {
      if (typeof appId !== 'string' || !safeIdRegex.test(appId)) {
        failCount++;
        if (!event.sender.isDestroyed()) {
          event.sender.send('quick-install-progress', { status: 'error', appId: String(appId), error: 'Invalid package ID' });
        }
        continue;
      }
      if (!event.sender.isDestroyed()) {
        event.sender.send('quick-install-progress', { status: 'installing', appId });
      }
      try {
        await execFilePromise('winget', [
          'install', '--id', appId, '--exact', '--silent',
          '--accept-package-agreements', '--accept-source-agreements'
        ], { windowsHide: true, maxBuffer: 10 * 1024 * 1024 });
        successCount++;
        if (!event.sender.isDestroyed()) {
          event.sender.send('quick-install-progress', { status: 'success', appId });
        }
      } catch (err) {
        failCount++;
        if (!event.sender.isDestroyed()) {
          event.sender.send('quick-install-progress', { status: 'error', appId, error: err.message });
        }
      }
    }

    return { success: true, successCount, failCount };
  });

  ipcMain.handle('get-installed-apps', async (event, appList) => {
    return new Promise((resolve) => {
      execFile('winget', ['list', '--accept-source-agreements'], { windowsHide: true, maxBuffer: 15 * 1024 * 1024 }, (err, stdout) => {
        if (err || !stdout) {
          return resolve({ success: false, installedIds: [] });
        }
        const lines = stdout.split('\n');
        const installedIds = [];
        const listToCheck = Array.isArray(appList) && appList.length > 0 ? appList : [];

        for (const app of listToCheck) {
          const patterns = (app.match || [app.id, app.name]).map(p => p.toLowerCase());
          for (const line of lines) {
            const lineLower = line.toLowerCase();
            if (patterns.some(p => lineLower.includes(p))) {
              installedIds.push(app.id);
              break;
            }
          }
        }

        resolve({ success: true, installedIds });
      });
    });
  });
}

module.exports = { register };
