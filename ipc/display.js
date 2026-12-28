const { execFile } = require('child_process');
const util = require('util');
const { postMonitorSleep } = require('./native');

const execFilePromise = util.promisify(execFile);

let blackoutWindows = [];
let blackoutTimer = null;
let blackoutTimerRemaining = 0;
let blackoutTargetDisplayIds = [];
let blackoutOptions = {};

let cachedEdidNames = null;
let lastEdidFetchTime = 0;

let ctxRef = null;

async function getEdidMonitorNames(force = false) {
  const now = Date.now();
  if (!force && cachedEdidNames && (now - lastEdidFetchTime < 60000)) {
    return cachedEdidNames;
  }
  try {
    const psScript = `
$res = @()
Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Enum\\DISPLAY\\*\\*\\Device Parameters' -ErrorAction SilentlyContinue | ForEach-Object {
    if ($_.EDID) {
        $b = $_.EDID
        for ($i = 54; $i -le 108; $i += 18) {
            if ($b[$i] -eq 0 -and $b[$i+1] -eq 0 -and $b[$i+3] -eq 0xFC) {
                $chars = @()
                for ($j = $i + 5; $j -le $i + 17; $j++) {
                    if ($b[$j] -ge 32 -and $b[$j] -le 126) { $chars += [char]$b[$j] }
                }
                $res += (-join $chars).Trim()
            }
        }
    }
}
$res | Select-Object -Unique | ConvertTo-Json -Compress
`;
    const b64 = Buffer.from(psScript, 'utf16le').toString('base64');
    const { stdout } = await execFilePromise('powershell.exe', [
      '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', b64
    ], { encoding: 'utf8', windowsHide: true, timeout: 4000 });
    if (stdout && stdout.trim()) {
      const parsed = JSON.parse(stdout.trim());
      cachedEdidNames = Array.isArray(parsed) ? parsed : (typeof parsed === 'string' ? [parsed] : []);
      lastEdidFetchTime = Date.now();
      return cachedEdidNames;
    }
  } catch (e) {}
  return [];
}

function sendHardwareMonitorSleep() {
  // 1000ms delay so click release and micro mouse movement finish completely before monitor power-off
  setTimeout(() => {
    try {
      if (postMonitorSleep()) return;
    } catch (e) {}

    try {
      const ps = `(Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern bool PostMessage(int hWnd, int hMsg, int wParam, int lParam);' -Name 'W' -Namespace 'U' -PassThru)::PostMessage(0xffff, 0x0112, 0xf170, 2)`;
      execFile('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps], { windowsHide: true });
    } catch (err) {
      console.error('sendHardwareMonitorSleep fallback error:', err);
    }
  }, 1000);

  return { success: true };
}

function closeAllBlackoutWindows(notify = true) {
  if (blackoutTimer) {
    clearInterval(blackoutTimer);
    blackoutTimer = null;
    blackoutTimerRemaining = 0;
  }
  const winsToClose = blackoutWindows;
  blackoutWindows = [];
  for (const win of winsToClose) {
    try {
      if (!win.isDestroyed()) {
        win.destroy();
      }
    } catch (e) {}
  }
  const mainWindow = ctxRef && ctxRef.getMainWindow ? ctxRef.getMainWindow() : null;
  if (notify && mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('display-blackout-status', { active: false, timerActive: false, remaining: 0 });
  }
}

function onSystemWake() {
  const mainWindow = ctxRef && ctxRef.getMainWindow ? ctxRef.getMainWindow() : null;
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.webContents.invalidate();
    } catch (e) {}
    if (blackoutWindows.length === 0 && !blackoutTimer) {
      mainWindow.webContents.send('display-blackout-status', { active: false, timerActive: false, remaining: 0 });
    }
  }
}

function cleanup() {
  closeAllBlackoutWindows(false);
}

function register(ctx) {
  ctxRef = ctx;
  const { ipcMain, BrowserWindow, screen, getMainWindow, getTrayLabels } = ctx;

  function launchBlackoutOverlays(displayIds, options = {}) {
    closeAllBlackoutWindows(false);
    const allDisplays = screen.getAllDisplays();
    const targets = (displayIds && displayIds.length > 0)
      ? allDisplays.filter(d => displayIds.includes(d.id) || displayIds.includes(String(d.id)))
      : allDisplays;

    const wakeOnMove = options.wakeOnMouseMove !== false;

    targets.forEach(display => {
      try {
        const win = new BrowserWindow({
          x: display.bounds.x,
          y: display.bounds.y,
          width: display.bounds.width,
          height: display.bounds.height,
          frame: false,
          show: false,
          transparent: false,
          backgroundColor: '#000000',
          alwaysOnTop: true,
          skipTaskbar: true,
          resizable: false,
          movable: false,
          fullscreen: true,
          simpleFullscreen: true,
          fullscreenable: true,
          thickFrame: false,
          roundedCorners: false,
          hasShadow: false,
          enableLargerThanScreen: true,
          autoHideMenuBar: true,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
          }
        });

        win.setAlwaysOnTop(true, 'screen-saver');
        win.setVisibleOnAllWorkspaces(true);
        win.setBounds(display.bounds);

        const dict = getTrayLabels() || {};
        const rawHintText = wakeOnMove
          ? (dict.display_overlay_wake_hint || 'Uyanmak için herhangi bir tuşa basın veya fareyi hareket ettirin')
          : (dict.display_overlay_wake_hint_click || 'Uyanmak için herhangi bir tuşa basın veya fareyle tıklayın');
        const safeHintText = String(rawHintText)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');

        const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    html, body {
      width:100vw; height:100vh;
      min-width:100vw; min-height:100vh;
      background:#000000;
      overflow:hidden;
      cursor:none;
      user-select:none;
    }
    #hint {
      position:absolute;
      bottom:48px;
      left:50%;
      transform:translateX(-50%);
      color:rgba(255,255,255,0.45);
      font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
      font-size:20px;
      font-weight:500;
      letter-spacing:0.6px;
      pointer-events:none;
      transition:opacity 1s ease;
      text-align:center;
      white-space:nowrap;
    }
  </style>
</head>
<body>
  <div id="hint">${safeHintText}</div>
  <script>
    setTimeout(() => {
      const h = document.getElementById('hint');
      if (h) h.style.opacity = '0';
    }, 6500);

    const closeMe = () => {
      window.close();
    };

    window.addEventListener('keydown', () => closeMe());
    window.addEventListener('mousedown', () => closeMe());
    ${wakeOnMove ? `
    let moveCount = 0;
    window.addEventListener('mousemove', () => {
      moveCount++;
      if (moveCount > 8) closeMe();
    });
    ` : ''}
  </script>
</body>
</html>`;

        win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

        win.once('ready-to-show', () => {
          win.setBounds(display.bounds);
          win.setFullScreen(true);
          win.show();
          win.focus();
        });

        win.on('closed', () => {
          closeAllBlackoutWindows(true);
        });

        blackoutWindows.push(win);
      } catch (err) {
        console.error('Failed to create blackout window for display:', display.id, err);
      }
    });

    const mainWindow = getMainWindow();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('display-blackout-status', { active: true, timerActive: false, remaining: 0 });
    }
  }

  ipcMain.handle('display-get-all', async (event, force = false) => {
    try {
      const displays = screen.getAllDisplays();
      const primary = screen.getPrimaryDisplay();
      const edidNames = await getEdidMonitorNames(Boolean(force));

      return displays.map((d, index) => {
        let displayName = d.label;
        if (!displayName || displayName === 'Generic PnP Monitor' || displayName === 'Display') {
          if (edidNames[index]) {
            displayName = edidNames[index];
          } else {
            displayName = `Monitör ${index + 1}`;
          }
        }

        return {
          id: d.id,
          name: displayName,
          isPrimary: d.id === primary.id,
          bounds: d.bounds,
          width: d.bounds.width,
          height: d.bounds.height,
          refreshRate: d.displayFrequency || 60,
          scaleFactor: d.scaleFactor || 1,
          rotation: d.rotation || 0
        };
      });
    } catch (err) {
      console.error('display-get-all error:', err);
      return [];
    }
  });

  ipcMain.handle('display-start-blackout', async (event, { displayIds = [], mode = 'overlay', timerSeconds = 0, wakeOnMouseMove = true } = {}) => {
    closeAllBlackoutWindows(false);

    blackoutTargetDisplayIds = displayIds;
    blackoutOptions = { mode, wakeOnMouseMove };

    if (timerSeconds && timerSeconds > 0) {
      blackoutTimerRemaining = timerSeconds;
      const mw = getMainWindow();
      if (mw && !mw.isDestroyed()) {
        mw.webContents.send('display-blackout-status', { active: false, timerActive: true, remaining: blackoutTimerRemaining });
      }

      blackoutTimer = setInterval(() => {
        blackoutTimerRemaining--;
        const win = getMainWindow();
        if (blackoutTimerRemaining <= 0) {
          clearInterval(blackoutTimer);
          blackoutTimer = null;
          if (mode === 'sleep') {
            sendHardwareMonitorSleep();
            if (win && !win.isDestroyed()) {
              win.webContents.send('display-blackout-status', { active: false, timerActive: false, remaining: 0 });
            }
          } else {
            launchBlackoutOverlays(blackoutTargetDisplayIds, blackoutOptions);
          }
        } else {
          if (win && !win.isDestroyed()) {
            win.webContents.send('display-blackout-status', { active: false, timerActive: true, remaining: blackoutTimerRemaining });
          }
        }
      }, 1000);

      return { success: true, timerActive: true, remaining: timerSeconds };
    } else {
      if (mode === 'sleep') {
        sendHardwareMonitorSleep();
        return { success: true, mode: 'sleep' };
      } else {
        launchBlackoutOverlays(displayIds, { wakeOnMouseMove });
        return { success: true, mode: 'overlay' };
      }
    }
  });

  ipcMain.handle('display-stop-blackout', async () => {
    closeAllBlackoutWindows(true);
    return { success: true };
  });

  ipcMain.handle('display-sleep-all', async () => {
    return sendHardwareMonitorSleep();
  });
}

module.exports = { register, cleanup, onSystemWake };
