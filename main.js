const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  Tray,
  Menu,
  nativeImage,
  Notification,
  desktopCapturer,
  session,
  powerMonitor,
  screen,
  shell
} = require('electron');

// Allow Chromium native window occlusion so GPU rasterization pauses safely when monitors sleep
app.commandLine.appendSwitch('enable-gpu-rasterization');

const path = require('path');
const { autoUpdater } = require('electron-updater');
const { execSync, spawn } = require('child_process');
const si = require('systeminformation');

// Native & IPC Modules
const nativeIpc = require('./ipc/native');
const systemIpc = require('./ipc/system');
const pcHistoryIpc = require('./ipc/pcHistory');
const wingetIpc = require('./ipc/winget');
const cleanerIpc = require('./ipc/cleaner');
const ramIpc = require('./ipc/ram');
const trimIpc = require('./ipc/trim');
const shredderIpc = require('./ipc/shredder');
const shutdownIpc = require('./ipc/shutdown');
const tweaksIpc = require('./ipc/tweaks');
const restorePointIpc = require('./ipc/restorePoint');
const desktopLayoutsIpc = require('./ipc/desktopLayouts');
const folderCompressorIpc = require('./ipc/folderCompressor');
const updaterIpc = require('./ipc/updater');
const taskSchedulerIpc = require('./ipc/taskScheduler');
const dnsIpc = require('./ipc/dns');
const vignetteIpc = require('./ipc/vignette');
const audioIpc = require('./ipc/audio');
const displayIpc = require('./ipc/display');

function checkAdmin() {
  try {
    execSync('fsutil dirty query %systemdrive%', { stdio: 'ignore', windowsHide: true });
    return true;
  } catch (error) {
    return false;
  }
}

const isAdministrator = checkAdmin();

if (!isAdministrator) {
  const command = process.execPath.replace(/'/g, "''");
  const args = app.isPackaged ? process.argv.slice(1) : [process.argv[1], ...process.argv.slice(2)];
  const psArgsArray = args.map(a => `'${String(a).replace(/'/g, "''")}'`).join(', ');
  const psScript = args.length > 0
    ? `Start-Process -FilePath '${command}' -ArgumentList @(${psArgsArray}) -Verb RunAs -WindowStyle Hidden`
    : `Start-Process -FilePath '${command}' -Verb RunAs -WindowStyle Hidden`;
  const encodedPs = Buffer.from(psScript, 'utf16le').toString('base64');

  const child = spawn('powershell.exe', [
    '-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', encodedPs
  ], { detached: true, stdio: 'ignore', windowsHide: true });

  child.unref();
  process.exit(0);
}

let tray = null;
let mainWindow = null;
let minimizeToTray = false;
let trayLabelsGlobal = null;
let trayQuickShortcutsGlobal = [];

// SINGLE INSTANCE LOCK
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  process.exit(0); // Exit immediately without Electron cleanup delay to prevent resource hangs
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      setTimeout(() => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (!mainWindow.isVisible()) mainWindow.show();
        if (mainWindow.isMinimized()) mainWindow.restore();

        mainWindow.setEnabled(true);
        mainWindow.setIgnoreMouseEvents(false);
        mainWindow.setFocusable(true);

        mainWindow.setResizable(false);
        mainWindow.setMovable(false);

        mainWindow.setTitleBarOverlay({
          color: '#1a1a1a',
          symbolColor: '#ffffff',
          height: 30
        });

        mainWindow.setResizable(true);
        mainWindow.setMovable(true);

        mainWindow.blur();
        mainWindow.focus();
        mainWindow.webContents.focus();

        mainWindow.setAlwaysOnTop(true);
        mainWindow.setAlwaysOnTop(false);

        mainWindow.flashFrame(true);
        setTimeout(() => {
          if (mainWindow && !mainWindow.isDestroyed()) mainWindow.flashFrame(false);
        }, 500);
      }, 750);
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 1280,
    minHeight: 720,
    useContentSize: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true
    },
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1a1a1a',
      symbolColor: '#ffffff',
      height: 30
    },
    backgroundColor: '#1a1a1a',
    icon: app.isPackaged ? path.join(__dirname, 'out', 'logo.png') : path.join(__dirname, 'public', 'logo.png'),
    show: false
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Auto-recover if GPU/DisplayPort sleep-wake causes a renderer crash
  mainWindow.webContents.on('render-process-gone', (event, details) => {
    console.warn('Renderer process gone:', details && details.reason);
    if (details && details.reason !== 'clean-exit' && mainWindow && !mainWindow.isDestroyed()) {
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.reload();
        }
      }, 500);
    }
  });

  mainWindow.on('unresponsive', () => {
    console.warn('Main window became unresponsive; waiting for recovery...');
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://127.0.0.1:5133');
  } else {
    mainWindow.loadFile(path.join(__dirname, 'out', 'index.html'));
  }

  mainWindow.on('minimize', (event) => {
    if (minimizeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  if (!tray) {
    createTray();
  }
}

function createTray(labels = null) {
  try {
    if (labels) trayLabelsGlobal = labels;

    const isDev = process.env.NODE_ENV === 'development';
    const trayIconPath = isDev
      ? path.join(__dirname, 'public', 'tray.png')
      : path.join(__dirname, 'out', 'tray.png');

    const icon = nativeImage.createFromPath(trayIconPath);

    if (!tray) {
      tray = new Tray(icon);
      tray.setToolTip('Ü Toolbox');
      tray.on('click', () => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (!mainWindow.isVisible()) mainWindow.show();
        mainWindow.focus();
      });
    }

    const trayLabels = trayLabelsGlobal || {
      tray_show: 'Göster',
      tray_exit: 'Çıkış',
      tray_optimize_mem: 'Belleği Optimize Et'
    };

    const menuLogoIcon = icon.resize({ width: 16, height: 16 });

    const template = [
      {
        label: trayLabels.tray_show || 'Göster',
        icon: menuLogoIcon,
        click: () => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
          }
        }
      },
      {
        label: trayLabels.tray_optimize_mem || 'Belleği Optimize Et',
        click: async () => {
          const res = await nativeIpc.performRamCleanup();
          if (res.success) {
            const title = trayLabels.ram_res_t || 'Operation Successful!';
            const body = (trayLabels.msg_clean_success || '{0} MB space successfully cleaned!').replace('{0}', res.freedMB);
            new Notification({ title, body, icon }).show();
          }
        }
      }
    ];

    if (trayQuickShortcutsGlobal.length > 0) {
      template.push({ type: 'separator' });
      for (const item of trayQuickShortcutsGlobal) {
        if (!item || !item.triggerBtnId) continue;
        template.push({
          label: item.label || item.id,
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              if (mainWindow.isMinimized()) mainWindow.restore();
              mainWindow.show();
              mainWindow.focus();
              mainWindow.webContents.send('tray-open-tool', item.triggerBtnId);
            }
          }
        });
      }
    }

    template.push({ type: 'separator' });
    template.push({ label: trayLabels.tray_exit || 'Çıkış', click: () => { app.isQuitting = true; app.quit(); } });

    const contextMenu = Menu.buildFromTemplate(template);

    tray.setContextMenu(contextMenu);
  } catch (e) {
    console.error('Tray init error:', e);
  }
}

// Core App IPC Handlers
ipcMain.on('set-tray-setting', (event, val) => {
  minimizeToTray = val;
});

ipcMain.on('update-tray-labels', (event, labels) => {
  trayLabelsGlobal = labels;
  if (tray) {
    createTray(labels);
  }
});

ipcMain.on('update-tray-shortcuts', (event, shortcuts) => {
  trayQuickShortcutsGlobal = Array.isArray(shortcuts) ? shortcuts.slice(0, 4) : [];
  if (tray) {
    createTray();
  }
});

ipcMain.handle('get-app-version', () => app.getVersion());

ipcMain.handle('show-notification', (event, { title, body }) => {
  try {
    const icon = nativeImage.createFromPath(path.join(__dirname, 'public/logo.png'));
    new Notification({
      title: title || 'Ü Toolbox',
      body: body || '',
      icon: icon
    }).show();
    return { success: true };
  } catch (e) {
    console.error('show-notification error:', e);
    return { success: false, error: e.message };
  }
});

ipcMain.handle('open-external', async (event, url) => {
  try {
    const parsed = new URL(String(url));
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { success: false, error: 'Blocked unsupported URL protocol.' };
    }
    return shell.openExternal(parsed.toString());
  } catch (err) {
    return { success: false, error: 'Invalid URL.' };
  }
});

// Register all modular IPC handlers
const ipcContext = {
  app,
  ipcMain,
  dialog,
  Menu,
  BrowserWindow,
  screen,
  autoUpdater,
  si,
  getMainWindow: () => mainWindow,
  getTrayLabels: () => trayLabelsGlobal
};

systemIpc.register(ipcContext);
pcHistoryIpc.register(ipcContext);
wingetIpc.register(ipcContext);
cleanerIpc.register(ipcContext);
ramIpc.register(ipcContext);
trimIpc.register(ipcContext);
shredderIpc.register(ipcContext);
shutdownIpc.register(ipcContext);
tweaksIpc.register(ipcContext);
restorePointIpc.register(ipcContext);
desktopLayoutsIpc.register(ipcContext);
folderCompressorIpc.register(ipcContext);
updaterIpc.register(ipcContext);
taskSchedulerIpc.register(ipcContext);
dnsIpc.register(ipcContext);
audioIpc.register(ipcContext);
displayIpc.register(ipcContext);
vignetteIpc.register(ipcContext);

// App Lifecycle Events
app.whenReady().then(() => {
  dnsIpc.warmUp();

  // Display media request handler for audio loopback capture
  if (session && session.defaultSession && session.defaultSession.setDisplayMediaRequestHandler) {
    session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
      desktopCapturer.getSources({ types: ['screen'] }).then((sources) => {
        if (sources && sources.length > 0) {
          callback({ video: sources[0], audio: 'loopback' });
        } else {
          callback({ error: 'No display sources available' });
        }
      }).catch((err) => {
        callback({ error: err.message });
      });
    });
  }

  // Set AppUserModelId for Windows Notifications
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.windows.u-toolbox');
  }

  powerMonitor.on('resume', displayIpc.onSystemWake);
  powerMonitor.on('unlock-screen', displayIpc.onSystemWake);

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  shutdownIpc.cleanup();
  displayIpc.cleanup();
  vignetteIpc.cleanup();
  audioIpc.cleanup();
});
