const { execFile } = require('child_process');
const util = require('util');

const execFilePromise = util.promisify(execFile);

let smartShutdownInterval = null;
let smartShutdownTriggerTime = null;

function cleanup() {
  if (smartShutdownInterval) {
    clearInterval(smartShutdownInterval);
    smartShutdownInterval = null;
  }
}

function register({ ipcMain, si, getMainWindow, getTrayLabels }) {
  const getLabel = (k, fb) => {
    const t = (getTrayLabels && getTrayLabels()) || {};
    return t[k] || fb;
  };
  ipcMain.handle('schedule-shutdown', async (event, seconds) => {
    try {
      const sec = Number(seconds);
      if (!Number.isInteger(sec) || sec < 0 || sec > 315360000) {
        return { success: false, message: getLabel('ipc_err_invalid_shutdown_time', 'Geçersiz kapatma süresi.') };
      }
      await execFilePromise('shutdown', ['/s', '/t', String(sec)], { windowsHide: true });
      return { success: true };
    } catch (err) {
      return { success: false, message: err.message };
    }
  });

  ipcMain.handle('schedule-smart-shutdown', async (event, mbThreshold, durationMin, delayMin) => {
    try {
      const mbVal = Number(mbThreshold);
      const durVal = Number(durationMin);
      const delVal = Number(delayMin);
      if (!Number.isFinite(mbVal) || mbVal < 0.1 || !Number.isFinite(durVal) || durVal < 1 || !Number.isFinite(delVal) || delVal < 0) {
        return { success: false, message: getLabel('ipc_err_invalid_smart_shutdown', 'Geçersiz akıllı kapatma parametreleri (Eşik en az 0.1 MB/s, süre en az 1 dk olmalıdır).') };
      }

      if (smartShutdownInterval) clearInterval(smartShutdownInterval);
      smartShutdownTriggerTime = null;
      await execFilePromise('shutdown', ['/a'], { windowsHide: true }).catch(() => {});

      let lowSpeedCounter = 0;
      let highSpeedCounter = 0;
      let isFirstSample = true;
      let isChecking = false;
      const requiredSeconds = Math.round(durVal * 60);
      const thresholdBytes = mbVal * 1024 * 1024;
      const delaySec = Math.min(315360000, Math.max(0, Math.round(delVal * 60)));
      const pollIntervalSec = 3;

      smartShutdownInterval = setInterval(async () => {
        if (isChecking) return;
        isChecking = true;
        try {
          const netStats = await si.networkStats();
          if (isFirstSample) {
            isFirstSample = false; // First tick initializes baseline rx_sec
            return;
          }
          // Use max single-adapter throughput to prevent VPN/virtual adapter double-counting
          const peakRxSec = netStats.reduce((max, intf) => Math.max(max, Math.max(0, intf.rx_sec || 0)), 0);
          const currentMBs = Number((peakRxSec / (1024 * 1024)).toFixed(2));

          if (peakRxSec < thresholdBytes) {
            lowSpeedCounter += pollIntervalSec;
            highSpeedCounter = 0;
          } else {
            highSpeedCounter += pollIntervalSec;
            if (highSpeedCounter >= 6) {
              lowSpeedCounter = 0;
            }
          }

          const win = getMainWindow();
          if (win && !win.isDestroyed()) {
            win.webContents.send('smart-shutdown-update', {
              active: true,
              triggered: false,
              currentMBs,
              lowSpeedCounter: Math.min(lowSpeedCounter, requiredSeconds),
              requiredSeconds,
              thresholdMB: mbVal
            });
          }

          if (lowSpeedCounter >= requiredSeconds) {
            clearInterval(smartShutdownInterval);
            smartShutdownInterval = null;
            smartShutdownTriggerTime = Date.now() + (delaySec * 1000);
            await execFilePromise('shutdown', ['/s', '/t', String(delaySec)], { windowsHide: true });
            const w = getMainWindow();
            if (w && !w.isDestroyed()) {
              w.webContents.send('smart-shutdown-update', {
                active: false,
                triggered: true,
                triggerTime: smartShutdownTriggerTime
              });
            }
          }
        } catch (e) {
          console.error('Smart shutdown network check error:', e);
        } finally {
          isChecking = false;
        }
      }, pollIntervalSec * 1000);

      return { success: true };
    } catch (err) {
      return { success: false, message: err.message };
    }
  });

  ipcMain.handle('get-smart-shutdown-status', () => {
    const isTriggered = !!(smartShutdownTriggerTime && smartShutdownTriggerTime > Date.now());
    if (!isTriggered) smartShutdownTriggerTime = null;
    return {
      watching: !!smartShutdownInterval,
      triggered: isTriggered,
      triggerTime: isTriggered ? smartShutdownTriggerTime : null
    };
  });

  ipcMain.handle('cancel-shutdown', async () => {
    try {
      let wasSmart = false;
      if (smartShutdownInterval) {
        clearInterval(smartShutdownInterval);
        smartShutdownInterval = null;
        wasSmart = true;
      }
      if (smartShutdownTriggerTime) {
        smartShutdownTriggerTime = null;
        wasSmart = true;
      }
      await execFilePromise('shutdown', ['/a'], { windowsHide: true }).catch((err) => {
        if (wasSmart || err.code === 1116 || (err.message && err.message.includes('1116'))) {
          return;
        }
        throw err;
      });
      return { success: true };
    } catch (err) {
      return { success: false, message: err.message || 'Kapatma iptal edilemedi.' };
    }
  });
}

module.exports = { register, cleanup };
