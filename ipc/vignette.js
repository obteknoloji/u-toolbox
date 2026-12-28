const vignetteWindows = new Map();

let currentConfig = {
  enabled: false,
  intensity: 65,
  top: 12,
  right: 10,
  bottom: 14,
  left: 10,
  displayIds: []
};

let screenRef = null;
let BrowserWindowRef = null;

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function normalizeConfig(input = {}) {
  return {
    enabled: Boolean(input.enabled),
    intensity: clamp(input.intensity, 0, 100, currentConfig.intensity),
    top: clamp(input.top, 0, 50, currentConfig.top),
    right: clamp(input.right, 0, 50, currentConfig.right),
    bottom: clamp(input.bottom, 0, 50, currentConfig.bottom),
    left: clamp(input.left, 0, 50, currentConfig.left),
    displayIds: Array.isArray(input.displayIds) ? input.displayIds.map(String) : []
  };
}

function buildVignetteHtml(cfg) {
  const initialJson = JSON.stringify({
    intensity: cfg.intensity,
    top: cfg.top,
    right: cfg.right,
    bottom: cfg.bottom,
    left: cfg.left
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      background: transparent;
      pointer-events: none;
      user-select: none;
    }
    .v-edge {
      position: fixed;
      inset: 0;
      pointer-events: none;
    }
  </style>
</head>
<body>
  <div id="v-top" class="v-edge"></div>
  <div id="v-right" class="v-edge"></div>
  <div id="v-bottom" class="v-edge"></div>
  <div id="v-left" class="v-edge"></div>
  <script>
    function makeGrad(dir, pct, alpha) {
      if (!pct || pct <= 0 || alpha <= 0) return 'none';
      const s1 = (pct * 0.42).toFixed(2);
      const s2 = (pct * 0.75).toFixed(2);
      const s3 = pct.toFixed(2);
      const a0 = alpha.toFixed(3);
      const a1 = (alpha * 0.68).toFixed(3);
      const a2 = (alpha * 0.25).toFixed(3);
      return 'linear-gradient(' + dir + ', rgba(0,0,0,' + a0 + ') 0%, rgba(0,0,0,' + a1 + ') ' + s1 + '%, rgba(0,0,0,' + a2 + ') ' + s2 + '%, rgba(0,0,0,0) ' + s3 + '%)';
    }
    window.__updateVignette = function(c) {
      const alpha = Math.max(0, Math.min(1, (Number(c.intensity) || 0) / 100)) * 0.94;
      document.getElementById('v-top').style.background = makeGrad('to bottom', Number(c.top) || 0, alpha);
      document.getElementById('v-right').style.background = makeGrad('to left', Number(c.right) || 0, alpha);
      document.getElementById('v-bottom').style.background = makeGrad('to top', Number(c.bottom) || 0, alpha);
      document.getElementById('v-left').style.background = makeGrad('to right', Number(c.left) || 0, alpha);
    };
    window.__updateVignette(${initialJson});
  </script>
</body>
</html>`;
}

function closeAllVignetteWindows() {
  for (const [, win] of vignetteWindows.entries()) {
    try {
      if (win && !win.isDestroyed()) {
        win.destroy();
      }
    } catch (e) {}
  }
  vignetteWindows.clear();
}

function syncVignetteOverlays() {
  if (!screenRef || !BrowserWindowRef) return;
  if (!currentConfig.enabled) {
    closeAllVignetteWindows();
    return;
  }

  const allDisplays = screenRef.getAllDisplays();
  if (!allDisplays || allDisplays.length === 0) {
    closeAllVignetteWindows();
    return;
  }

  let targets = [];
  if (currentConfig.displayIds && currentConfig.displayIds.length > 0) {
    targets = allDisplays.filter(d => currentConfig.displayIds.includes(String(d.id)));
  }
  if (targets.length === 0) {
    const primary = screenRef.getPrimaryDisplay();
    targets = primary ? [primary] : [allDisplays[0]];
  }

  const targetKeys = new Set(targets.map(d => String(d.id)));

  // Close windows for displays no longer targeted
  for (const [key, win] of vignetteWindows.entries()) {
    if (!targetKeys.has(key)) {
      try {
        if (win && !win.isDestroyed()) win.destroy();
      } catch (e) {}
      vignetteWindows.delete(key);
    }
  }

  const styleCfg = {
    intensity: currentConfig.intensity,
    top: currentConfig.top,
    right: currentConfig.right,
    bottom: currentConfig.bottom,
    left: currentConfig.left
  };

  for (const display of targets) {
    const key = String(display.id);
    const existing = vignetteWindows.get(key);

    if (existing && !existing.isDestroyed()) {
      try {
        existing.setBounds(display.bounds);
        existing.webContents.executeJavaScript(`window.__updateVignette(${JSON.stringify(styleCfg)});`).catch(() => {});
      } catch (e) {}
      continue;
    }

    try {
      const win = new BrowserWindowRef({
        x: display.bounds.x,
        y: display.bounds.y,
        width: display.bounds.width,
        height: display.bounds.height,
        frame: false,
        show: false,
        transparent: true,
        backgroundColor: '#00000000',
        alwaysOnTop: true,
        skipTaskbar: true,
        focusable: false,
        resizable: false,
        movable: false,
        fullscreen: false,
        hasShadow: false,
        thickFrame: false,
        roundedCorners: false,
        enableLargerThanScreen: true,
        autoHideMenuBar: true,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true
        }
      });

      win.setIgnoreMouseEvents(true);
      win.setAlwaysOnTop(true, 'screen-saver');
      win.setVisibleOnAllWorkspaces(true);
      win.setBounds(display.bounds);

      win.on('closed', () => {
        if (vignetteWindows.get(key) === win) {
          vignetteWindows.delete(key);
        }
      });

      win.once('ready-to-show', () => {
        if (!win.isDestroyed()) {
          win.setBounds(display.bounds);
          win.setAlwaysOnTop(true, 'screen-saver');
          win.showInactive();
        }
      });

      const html = buildVignetteHtml(currentConfig);
      win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      vignetteWindows.set(key, win);
    } catch (e) {
      console.error('Failed to create vignette overlay for display', key, e);
    }
  }
}

function cleanup() {
  currentConfig.enabled = false;
  closeAllVignetteWindows();
}

function register(ctx) {
  const { app, ipcMain, BrowserWindow, screen } = ctx;
  screenRef = screen;
  BrowserWindowRef = BrowserWindow;

  app.whenReady().then(() => {
    screen.on('display-metrics-changed', () => {
      if (currentConfig.enabled) syncVignetteOverlays();
    });
    screen.on('display-removed', () => {
      if (currentConfig.enabled) syncVignetteOverlays();
    });
  });

  ipcMain.handle('vignette-apply', async (event, config) => {
    currentConfig = normalizeConfig(config);
    syncVignetteOverlays();
    return {
      success: true,
      enabled: currentConfig.enabled && vignetteWindows.size > 0,
      activeCount: vignetteWindows.size
    };
  });

  ipcMain.handle('vignette-stop', async () => {
    currentConfig.enabled = false;
    closeAllVignetteWindows();
    return { success: true };
  });

  ipcMain.handle('vignette-get-status', async () => {
    return {
      enabled: currentConfig.enabled && vignetteWindows.size > 0,
      activeCount: vignetteWindows.size
    };
  });
}

module.exports = { register, cleanup };
