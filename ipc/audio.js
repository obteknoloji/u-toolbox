const path = require('path');
const fsSync = require('fs');
const { execFile, spawn } = require('child_process');

let audioBridgeProcess = null;

function getAudioBridgePath(app) {
  const rootDir = path.join(__dirname, '..');
  const possiblePaths = [
    path.join(process.resourcesPath || '', 'bin', 'AudioBridge.exe'),
    path.join(rootDir, 'bin', 'AudioBridge.exe'),
    path.join(app && app.getAppPath ? app.getAppPath() : '', 'bin', 'AudioBridge.exe'),
    path.join(process.cwd(), 'bin', 'AudioBridge.exe'),
    path.join(process.cwd(), 'ToolboxApp', 'bin', 'AudioBridge.exe'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'bin', 'AudioBridge.exe')
  ];
  for (const p of possiblePaths) {
    if (p && fsSync.existsSync(p)) return p;
  }
  return path.join(rootDir, 'bin', 'AudioBridge.exe');
}

function cleanup() {
  if (audioBridgeProcess) {
    const procToKill = audioBridgeProcess;
    audioBridgeProcess = null;
    try {
      if (procToKill.stdin && !procToKill.stdin.destroyed) {
        procToKill.stdin.write('STOP\n');
      }
      procToKill.kill();
    } catch (e) {}
  }
}

function register({ app, ipcMain, getTrayLabels }) {
  const getLabel = (k, fb) => {
    const t = (getTrayLabels && getTrayLabels()) || {};
    return t[k] || fb;
  };
  ipcMain.handle('audio-sync-get-devices', async () => {
    return new Promise((resolve) => {
      const bridgePath = getAudioBridgePath(app);
      if (!fsSync.existsSync(bridgePath)) {
        console.warn('AudioBridge.exe not found at:', bridgePath);
        return resolve({ success: false, error: 'AudioBridge.exe not found', devices: [] });
      }

      execFile(bridgePath, ['--list'], { windowsHide: true, encoding: 'utf8' }, (err, stdout) => {
        if (err || !stdout || !stdout.trim()) {
          console.error('AudioBridge --list error:', err);
          return resolve({ success: false, error: err ? err.message : 'No output', devices: [] });
        }
        try {
          const devices = JSON.parse(stdout.trim());
          resolve({ success: true, devices });
        } catch (parseErr) {
          console.error('AudioBridge JSON parse error:', parseErr, stdout);
          resolve({ success: false, error: parseErr.message, devices: [] });
        }
      });
    });
  });

  ipcMain.handle('audio-sync-start', async (event, targetIds = []) => {
    return new Promise((resolve) => {
      if (!targetIds || targetIds.length === 0) {
        return resolve({ success: false, error: 'No target devices specified' });
      }

      if (audioBridgeProcess) {
        try {
          audioBridgeProcess.stdin.write('STOP\n');
          audioBridgeProcess.kill();
        } catch (e) {}
        audioBridgeProcess = null;
      }

      const bridgePath = getAudioBridgePath(app);
      if (!fsSync.existsSync(bridgePath)) {
        return resolve({ success: false, error: getLabel('ipc_err_audio_bridge_missing', 'AudioBridge.exe bulunamadı.') });
      }
      const args = ['--stream', ...targetIds];

      let resolved = false;
      let currentProc = null;
      try {
        currentProc = spawn(bridgePath, args, { windowsHide: true });
        audioBridgeProcess = currentProc;
      } catch (e) {
        return resolve({ success: false, error: e.message });
      }

      currentProc.on('error', (err) => {
        if (audioBridgeProcess === currentProc) audioBridgeProcess = null;
        if (!resolved) {
          resolved = true;
          resolve({ success: false, error: err.message });
        }
      });

      currentProc.stdout.on('data', (data) => {
        const lines = data.toString().split(/\r?\n/);
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed === 'STATUS: RUNNING') {
            if (!resolved) {
              resolved = true;
              resolve({ success: true });
            }
          } else if (trimmed.startsWith('FATAL_ERROR:')) {
            if (!resolved) {
              resolved = true;
              resolve({ success: false, error: trimmed });
            }
          }
        }
      });

      currentProc.stderr.on('data', (data) => {
        console.warn('AudioBridge stderr:', data.toString());
      });

      currentProc.on('close', (code) => {
        if (audioBridgeProcess === currentProc) {
          audioBridgeProcess = null;
        }
        if (!resolved) {
          resolved = true;
          resolve({ success: false, error: `Process exited with code ${code}` });
        }
      });

      setTimeout(() => {
        if (!resolved) {
          resolved = true;
          resolve({ success: true });
        }
      }, 3000);
    });
  });

  ipcMain.handle('audio-sync-stop', async () => {
    if (audioBridgeProcess) {
      const procToStop = audioBridgeProcess;
      audioBridgeProcess = null;
      try {
        if (procToStop.stdin && !procToStop.stdin.destroyed) {
          procToStop.stdin.write('STOP\n');
        }
      } catch (e) {}
      setTimeout(() => {
        try {
          if (!procToStop.killed) procToStop.kill();
        } catch (e) {}
      }, 400);
    }
    return { success: true };
  });

  ipcMain.handle('audio-sync-set-volume', async (event, { id, volume }) => {
    const safeVol = Math.max(0, Math.min(100, Number(volume) || 0));
    if (audioBridgeProcess && audioBridgeProcess.stdin && !audioBridgeProcess.stdin.destroyed) {
      try {
        audioBridgeProcess.stdin.write(`VOL ${id || 'default'} ${safeVol}\n`);
        return { success: true };
      } catch (e) {}
    }
    return new Promise((resolve) => {
      const bridgePath = getAudioBridgePath(app);
      if (!fsSync.existsSync(bridgePath)) return resolve({ success: false });
      execFile(bridgePath, ['--set-volume', id || 'default', String(safeVol)], { windowsHide: true }, () => {
        resolve({ success: true });
      });
    });
  });

  ipcMain.handle('audio-sync-set-mute', async (event, { id, mute }) => {
    if (audioBridgeProcess && audioBridgeProcess.stdin && !audioBridgeProcess.stdin.destroyed) {
      try {
        audioBridgeProcess.stdin.write(`MUTE ${id || 'default'} ${mute ? 1 : 0}\n`);
        return { success: true };
      } catch (e) {}
    }
    return new Promise((resolve) => {
      const bridgePath = getAudioBridgePath(app);
      if (!fsSync.existsSync(bridgePath)) return resolve({ success: false });
      execFile(bridgePath, ['--set-mute', id || 'default', mute ? '1' : '0'], { windowsHide: true }, () => {
        resolve({ success: true });
      });
    });
  });

  ipcMain.handle('audio-sync-play-chime', async (event, deviceId) => {
    return new Promise((resolve) => {
      const bridgePath = getAudioBridgePath(app);
      if (!fsSync.existsSync(bridgePath)) return resolve({ success: false, error: 'AudioBridge.exe not found' });
      execFile(bridgePath, ['--chime', deviceId || 'default'], { windowsHide: true }, (err) => {
        if (err) {
          resolve({ success: false, error: err.message });
        } else {
          resolve({ success: true });
        }
      });
    });
  });
}

module.exports = { register, cleanup };
