const { app, BrowserWindow, ipcMain, dialog, Tray, Menu, nativeImage, Notification } = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');
autoUpdater.autoDownload = false;
const { exec } = require('child_process');
const util = require('util');
const fsSync = require('fs');
const fs = require('fs/promises');
const crypto = require('crypto');
const os = require('os');

const { execSync, spawn } = require('child_process');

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
  let command = process.execPath;
  let args = app.isPackaged ? process.argv.slice(1) : [process.argv[1], ...process.argv.slice(2)];
  const argsStr = args.map(a => `"${a}"`).join(' ');
  
  const child = spawn('powershell.exe', [
    '-NoProfile', '-WindowStyle', 'Hidden', '-Command',
    `Start-Process -FilePath "${command}" -ArgumentList '${argsStr}' -Verb RunAs -WindowStyle Hidden`
  ], { detached: true, windowsHide: true });
  
  child.unref();
  app.quit();
}


const execPromise = util.promisify(exec);

let tray = null;
let mainWindow = null;
let minimizeToTray = false;

// SINGLE INSTANCE LOCK
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  process.exit(0); // Exit immediately without Electron cleanup delay to prevent resource hangs
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    if (mainWindow) {
      // 750ms delay to ensure the OS has fully processed the second instance's exit and released resources
      setTimeout(() => {
        // VITAL: show() BEFORE restore() as per user feedback for better input channel restoration
        if (!mainWindow.isVisible()) mainWindow.show();
        if (mainWindow.isMinimized()) mainWindow.restore();

        // HARD INTERACTION RESET: Ensure all input channels are active at the native level
        mainWindow.setEnabled(true);
        mainWindow.setIgnoreMouseEvents(false);
        mainWindow.setFocusable(true);

        // NATIVE PROPERTY TOGGLE: Forces Windows DWM to re-calculate hit-testing surfaces
        mainWindow.setResizable(false);
        mainWindow.setMovable(false);

        // RE-APPLY OVERLAY: Crucial for fixing titleBarOverlay hit-testing on Windows 11
        mainWindow.setTitleBarOverlay({
          color: '#1a1a1a',
          symbolColor: '#ffffff',
          height: 30
        });

        // Restore native properties
        mainWindow.setResizable(true);
        mainWindow.setMovable(true);

        // Blur-then-focus cycle and focus webContents directly
        mainWindow.blur();
        mainWindow.focus();
        mainWindow.webContents.focus();

        mainWindow.setAlwaysOnTop(true);
        mainWindow.setAlwaysOnTop(false);

        // Final fallback to ensure title bar buttons respond
        mainWindow.flashFrame(true);
        setTimeout(() => {
          if (mainWindow) mainWindow.flashFrame(false);
        }, 500);
      }, 750);
    }
  });
}

ipcMain.on('set-tray-setting', (event, val) => {
  minimizeToTray = val;
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 1280,
    minHeight: 720,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false
    },
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1a1a1a',
      symbolColor: '#ffffff',
      height: 30
    },
    backgroundColor: '#1a1a1a',
    icon: path.join(__dirname, 'public', 'logo.png'),
    show: false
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

let trayLabelsGlobal = null;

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
        if (!mainWindow.isVisible()) mainWindow.show();
        mainWindow.focus();
      });
    }

    const trayLabels = trayLabelsGlobal || {
      tray_show: 'Göster',
      tray_exit: 'Çıkış',
      tray_optimize_mem: 'Belleği Optimize Et'
    };

    const contextMenu = Menu.buildFromTemplate([
      { label: trayLabels.tray_show || 'Göster', click: () => { mainWindow.show(); mainWindow.focus(); } },
      {
        label: trayLabels.tray_optimize_mem || 'Belleği Optimize Et',
        click: async () => {
          // Background optimization
          const res = await performRamCleanup();

          if (res.success) {
            const title = trayLabels.ram_res_t || 'Operation Successful!';
            const body = (trayLabels.msg_clean_success || '{0} MB space successfully cleaned!').replace('{0}', res.freedMB);

            new Notification({
              title: title,
              body: body,
              icon: icon
            }).show();
          }
        }
      },
      { type: 'separator' },
      { label: trayLabels.tray_exit || 'Çıkış', click: () => { app.isQuitting = true; app.quit(); } }
    ]);

    tray.setContextMenu(contextMenu);
  } catch (e) { console.error('Tray init error:', e); }
}

ipcMain.on('update-tray-labels', (event, labels) => {
  if (tray) {
    createTray(labels);
  }
});

const si = require('systeminformation');

// System IPC Handlers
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
  ipcMain.handle('get-system-info', async () => {
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();
  const usedMemory = totalMemory - freeMemory;
  const ramUsageProc = Math.round((usedMemory / totalMemory) * 100) + '%';

  const uptimeSecs = os.uptime();
  const days = Math.floor(uptimeSecs / (3600 * 24));
  const hours = Math.floor((uptimeSecs % (3600 * 24)) / 3600);
  const minutes = Math.floor((uptimeSecs % 3600) / 60);

  const osData = await si.osInfo();
  const isWin11 = parseInt(os.release().split('.')[2], 10) >= 22000 && osData.distro.includes('10');
  const osVerName = isWin11 ? osData.distro.replace('10', '11') : osData.distro;
  const osVersion = `${osVerName} (${osData.build})`;

  return {
    osVersion,
    uptimeRaw: { days, hours, minutes },
    ramUsage: ramUsageProc,
    hardware: { ram: (totalMemory / (1024 * 1024 * 1024)).toFixed(0) + ' GB' }
  };
});

ipcMain.handle('get-hardware-info', async () => {
  const cpuData = await si.cpu();
  const cpuName = `${cpuData.manufacturer} ${cpuData.brand}`.replace(/  +/g, ' ');

  const baseboard = await si.baseboard();
  const mbName = `${baseboard.manufacturer} ${baseboard.model}`;

  const memLayout = await si.memLayout();
  const ramSlots = memLayout.length;
  const ramName = memLayout.length > 0 ? `${memLayout[0].manufacturer} ${memLayout[0].partNum}`.trim() : 'Bilinmeyen RAM';
  const totalRamGB = Math.round(os.totalmem() / (1024 * 1024 * 1024));

  const graphics = await si.graphics();
  const gpus = graphics.controllers.map(g => ({
    name: g.model || 'Bilinmeyen GPU',
    vramGB: g.vram ? Math.round(g.vram / 1024) : 0
  }));

  const diskLayout = await si.diskLayout();
  const disks = diskLayout.map(d => ({
    name: d.name || d.vendor || 'Bilinmeyen Disk',
    type: d.type === 'HD' ? 'HDD' : (d.type || 'HDD/SSD'),
    sizeGB: Math.round(d.size / (1024 * 1024 * 1024))
  }));

  return {
    mb: mbName,
    cpu: cpuName,
    ram: ramName,
    ramSlots,
    totalRamGB,
    gpus,
    disks
  };
});

ipcMain.handle('get-pc-usage-history', async () => {
  return new Promise((resolve) => {
    const psCommand = `
            $ErrorActionPreference = 'SilentlyContinue';
            $startTime = (Get-Date).AddDays(-30);
            $events = Get-WinEvent -FilterHashtable @{LogName='System'; Id=6005,6006,1,42; StartTime=$startTime};
            if ($null -ne $events) {
                $events | Select-Object Id, @{n='Time';e={$_.TimeCreated.ToString('o')}} | ConvertTo-Json -Compress
            } else {
                '[]'
            }
        `;
    const base64Script = Buffer.from(psCommand, 'utf16le').toString('base64');

    require('child_process').exec(`powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand ${base64Script}`, { windowsHide: true, maxBuffer: 1024 * 1024 * 5 }, (error, stdout) => {
      if (error) {
        console.error("Event Log Error:", error);
        resolve([]);
      } else {
        try {
          const data = JSON.parse(stdout.trim());
          resolve(Array.isArray(data) ? data : (data ? [data] : []));
        } catch (e) {
          console.error("JSON Parse Error:", e);
          resolve([]);
        }
      }
    });
  });
});

ipcMain.handle('quick-install', async (event, appIds) => {
  let successCount = 0;
  let failCount = 0;
  
  for (const appId of appIds) {
    event.sender.send('quick-install-progress', { status: 'installing', appId });
    try {
      await new Promise((resolve, reject) => {
        exec(`winget install --id ${appId} --exact --silent --accept-package-agreements --accept-source-agreements`, { windowsHide: true }, (error, stdout, stderr) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
      successCount++;
      event.sender.send('quick-install-progress', { status: 'success', appId });
    } catch (err) {
      failCount++;
      event.sender.send('quick-install-progress', { status: 'error', appId, error: err.message });
    }
  }
  
  return { success: true, successCount, failCount };
});

ipcMain.handle('get-installed-apps', async (event, appList) => {
  return new Promise((resolve) => {
    const { execFile } = require('child_process');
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





ipcMain.handle('get-usage-stats', async () => {
  const totalMemory = os.totalmem();
  const freeMemory = os.freemem();
  const usedMemory = totalMemory - freeMemory;
  const ramUsageProc = Math.round((usedMemory / totalMemory) * 100) + '%';
  const usedGB = (usedMemory / (1024 * 1024 * 1024)).toFixed(1);
  const totalGB = Math.round(totalMemory / (1024 * 1024 * 1024));

  const uptimeSecs = os.uptime();
  const days = Math.floor(uptimeSecs / (3600 * 24));
  const hours = Math.floor((uptimeSecs % (3600 * 24)) / 3600);
  const minutes = Math.floor((uptimeSecs % 3600) / 60);

  return {
    ramUsage: ramUsageProc,
    usedGB,
    totalGB,
    uptimeRaw: { days, hours, minutes },
    hardware: { ram: totalGB + ' GB' }
  };
});


async function getFolderStats(dirPath) {
  let stats = { size: 0, files: 0, folders: 0 };
  if (!dirPath || typeof dirPath !== 'string') return stats;
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        stats.folders++;
        const sub = await getFolderStats(fullPath);
        stats.size += sub.size;
        stats.files += sub.files;
        stats.folders += sub.folders;
      } else {
        stats.files++;
        try {
          const s = await fs.stat(fullPath);
          stats.size += s.size;
        } catch(e) {}
      }
    }
  } catch(e) {}
  return stats;
}

async function getDirSize(dirPath) {
  const stats = await getFolderStats(dirPath);
  return stats.size;
}

async function getPathSize(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') return 0;
  try {
    const stat = await fs.stat(targetPath);
    if (stat.isDirectory()) {
      return await getDirSize(targetPath);
    } else {
      return stat.size;
    }
  } catch (e) {
    return 0;
  }
}

async function safeGetDirSize(dirPath) {
  if (!dirPath) return 0;
  try {
    return await getDirSize(dirPath);
  } catch (e) {
    return 0;
  }
}

async function safeGetMultiPathSize(paths) {
  if (!Array.isArray(paths)) return 0;
  try {
    const validPaths = paths.filter(p => typeof p === 'string' && p.length > 0);
    const sizes = await Promise.all(validPaths.map(p => getPathSize(p)));
    return sizes.reduce((acc, s) => acc + s, 0);
  } catch (e) {
    return 0;
  }
}

function getChromiumCachePaths(baseDir) {
  const paths = [];
  if (!baseDir || !fsSync.existsSync(baseDir)) return paths;
  
  const topDirs = ['ShaderCache', 'GrShaderCache', 'GraphiteDawnCache', 'GPUPersistentCache', 'optimization_guide_hint_cache_store'];
  for (const t of topDirs) {
    const full = path.join(baseDir, t);
    if (fsSync.existsSync(full)) paths.push(full);
  }

  try {
    const entries = fsSync.readdirSync(baseDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const pName = entry.name;
        if (pName === 'Default' || pName.startsWith('Profile') || pName === 'System Profile' || pName === 'Guest Profile') {
          const profileDir = path.join(baseDir, pName);
          try {
            const subEntries = fsSync.readdirSync(profileDir, { withFileTypes: true });
            for (const sub of subEntries) {
              if (sub.isDirectory() && sub.name.toLowerCase().includes('cache')) {
                paths.push(path.join(profileDir, sub.name));
              }
            }
          } catch(e) {}
        }
      }
    }
  } catch(e) {}

  return paths;
}

function getFirefoxCachePaths(localAppData, appData) {
  const paths = [];
  const roots = [
    path.join(localAppData, 'Mozilla', 'Firefox', 'Profiles'),
    path.join(appData, 'Mozilla', 'Firefox', 'Profiles')
  ];
  for (const r of roots) {
    if (fsSync.existsSync(r)) {
      try {
        const entries = fsSync.readdirSync(r, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory()) {
            const p = path.join(r, entry.name);
            ['cache2', 'startupCache', 'jumpListCache'].forEach(cName => {
              const full = path.join(p, cName);
              if (fsSync.existsSync(full)) paths.push(full);
            });
          }
        }
      } catch(e) {}
    }
  }
  return paths;
}

function getBrowserDefinitions(localAppData, appData) {
  return [
    {
      id: 'app_brave',
      nameKey: 'clean_browser_brave',
      defaultName: 'Brave Önbellek',
      icon: 'fa-brands fa-brave',
      checkDirs: [path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data')],
      getPaths: () => getChromiumCachePaths(path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data'))
    },
    {
      id: 'app_opera',
      nameKey: 'clean_browser_opera',
      defaultName: 'Opera Önbellek',
      icon: 'fa-brands fa-opera',
      checkDirs: [path.join(localAppData, 'Opera Software', 'Opera Stable'), path.join(appData, 'Opera Software', 'Opera Stable')],
      getPaths: () => [
        ...getChromiumCachePaths(path.join(localAppData, 'Opera Software', 'Opera Stable')),
        ...getChromiumCachePaths(path.join(appData, 'Opera Software', 'Opera Stable'))
      ]
    },
    {
      id: 'app_chrome',
      nameKey: 'clean_browser_chrome',
      defaultName: 'Chrome Önbellek',
      icon: 'fa-brands fa-chrome',
      checkDirs: [path.join(localAppData, 'Google', 'Chrome', 'User Data')],
      getPaths: () => getChromiumCachePaths(path.join(localAppData, 'Google', 'Chrome', 'User Data'))
    },
    {
      id: 'app_edge',
      nameKey: 'clean_browser_edge',
      defaultName: 'Edge Önbellek',
      icon: 'fa-brands fa-edge',
      checkDirs: [path.join(localAppData, 'Microsoft', 'Edge', 'User Data')],
      getPaths: () => getChromiumCachePaths(path.join(localAppData, 'Microsoft', 'Edge', 'User Data'))
    },
    {
      id: 'app_opera_gx',
      nameKey: 'clean_browser_opera_gx',
      defaultName: 'Opera GX Önbellek',
      icon: 'fa-brands fa-opera',
      checkDirs: [path.join(localAppData, 'Opera Software', 'Opera GX Stable'), path.join(appData, 'Opera Software', 'Opera GX Stable')],
      getPaths: () => [
        ...getChromiumCachePaths(path.join(localAppData, 'Opera Software', 'Opera GX Stable')),
        ...getChromiumCachePaths(path.join(appData, 'Opera Software', 'Opera GX Stable'))
      ]
    },
    {
      id: 'app_firefox',
      nameKey: 'clean_browser_firefox',
      defaultName: 'Firefox Önbellek',
      icon: 'fa-brands fa-firefox-browser',
      checkDirs: [path.join(localAppData, 'Mozilla', 'Firefox', 'Profiles'), path.join(appData, 'Mozilla', 'Firefox', 'Profiles')],
      getPaths: () => getFirefoxCachePaths(localAppData, appData)
    },
    {
      id: 'app_vivaldi',
      nameKey: 'clean_browser_vivaldi',
      defaultName: 'Vivaldi Önbellek',
      icon: 'fa-solid fa-compass',
      checkDirs: [path.join(localAppData, 'Vivaldi', 'User Data')],
      getPaths: () => getChromiumCachePaths(path.join(localAppData, 'Vivaldi', 'User Data'))
    },
    {
      id: 'app_yandex',
      nameKey: 'clean_browser_yandex',
      defaultName: 'Yandex Önbellek',
      icon: 'fa-brands fa-yandex',
      checkDirs: [path.join(localAppData, 'Yandex', 'YandexBrowser', 'User Data')],
      getPaths: () => getChromiumCachePaths(path.join(localAppData, 'Yandex', 'YandexBrowser', 'User Data'))
    }
  ];
}

ipcMain.handle('get-junk-sizes', async () => {
  try {
    const userProfile = process.env.USERPROFILE || ('C:\\Users\\' + (os.userInfo().username || ''));
    const localAppData = process.env.LOCALAPPDATA || process.env.LocalAppData || path.join(userProfile, 'AppData', 'Local');
    const appData = process.env.APPDATA || path.join(userProfile, 'AppData', 'Roaming');
    const userTemp = process.env.TEMP || process.env.TMP || path.join(localAppData, 'Temp');
    
    const dx_paths = [
      path.join(localAppData, 'D3DSCache'),
      path.join(localAppData, 'NVIDIA'),
      path.join(localAppData, 'NVIDIA Corporation'),
      path.join(localAppData, 'AMD'),
      path.join(localAppData, 'Intel'),
      path.join(localAppData, 'DirectX', 'GraphicsCache'),
      'C:\\Windows\\ServiceProfiles\\LocalService\\AppData\\Local\\DirectX\\GraphicsCache',
      'C:\\Windows\\ServiceProfiles\\NetworkService\\AppData\\Local\\DirectX\\GraphicsCache'
    ].filter(Boolean);

    const [
      dx_total,
      user_temp,
      win_temp,
      win_update,
      prefetch,
      win_logs,
      delivery_opt,
      minidumps,
      defender,
      wer,
      thumb_cache,
      inet_cache,
      recycle_bin
    ] = await Promise.all([
      safeGetMultiPathSize(dx_paths),
      safeGetDirSize(userTemp),
      safeGetDirSize('C:\\Windows\\Temp'),
      safeGetDirSize('C:\\Windows\\SoftwareDistribution\\Download'),
      safeGetDirSize('C:\\Windows\\Prefetch'),
      safeGetMultiPathSize(['C:\\Windows\\Logs', 'C:\\Windows\\Panther']),
      safeGetDirSize('C:\\Windows\\SoftwareDistribution\\DeliveryOptimization'),
      safeGetMultiPathSize(['C:\\Windows\\Minidump', 'C:\\Windows\\MEMORY.DMP', path.join(localAppData, 'CrashDumps')]),
      safeGetMultiPathSize(['C:\\ProgramData\\Microsoft\\Windows Defender\\Scans\\History\\Service', 'C:\\ProgramData\\Microsoft\\Windows Defender\\Support']),
      safeGetDirSize('C:\\ProgramData\\Microsoft\\Windows\\WER'),
      safeGetDirSize(path.join(localAppData, 'Microsoft', 'Windows', 'Explorer')),
      safeGetMultiPathSize([path.join(localAppData, 'Microsoft', 'Windows', 'INetCache'), path.join(localAppData, 'Microsoft', 'Windows', 'WebCache')]),
      safeGetDirSize('C:\\$Recycle.Bin')
    ]);

    const sizes = {
      user_temp: user_temp || 0,
      win_temp: win_temp || 0,
      win_update: win_update || 0,
      prefetch: prefetch || 0,
      win_logs: win_logs || 0,
      delivery_opt: delivery_opt || 0,
      minidumps: minidumps || 0,
      defender: defender || 0,
      wer: wer || 0,
      thumb_cache: thumb_cache || 0,
      inet_cache: inet_cache || 0,
      recycle_bin: recycle_bin || 0,
      dx_cache: dx_total || 0
    };

    // Detect browser applications and their cache sizes
    const browserDefs = getBrowserDefinitions(localAppData, appData);
    const detectedApps = [];

    for (const b of browserDefs) {
      const isInstalled = b.checkDirs.some(d => fsSync.existsSync(d));
      const paths = b.getPaths();
      const sizeBytes = await safeGetMultiPathSize(paths);
      if (isInstalled || sizeBytes > 0) {
        detectedApps.push({
          id: b.id,
          nameKey: b.nameKey,
          defaultName: b.defaultName,
          icon: b.icon,
          size: sizeBytes
        });
        sizes[b.id] = sizeBytes;
      }
    }

    return { success: true, sizes, apps: detectedApps };
  } catch (error) {
    console.error('get-junk-sizes error:', error);
    return { success: false, sizes: {}, apps: [] };
  }
});

ipcMain.handle('clean-junk', async (event, targets) => {
  try {
    const userProfile = process.env.USERPROFILE || ('C:\\Users\\' + (os.userInfo().username || ''));
    const localAppData = process.env.LOCALAPPDATA || process.env.LocalAppData || path.join(userProfile, 'AppData', 'Local');
    const appData = process.env.APPDATA || path.join(userProfile, 'AppData', 'Roaming');
    const userTemp = process.env.TEMP || process.env.TMP || path.join(localAppData, 'Temp');

    const tasks = [];
    if (targets.includes('user_temp')) tasks.push({ ps: `$env:TEMP\\*`, paths: [userTemp] });
    if (targets.includes('win_temp')) tasks.push({ ps: `'C:\\Windows\\Temp\\*'`, paths: ['C:\\Windows\\Temp'] });
    if (targets.includes('win_update')) tasks.push({ ps: `'C:\\Windows\\SoftwareDistribution\\Download\\*'`, paths: ['C:\\Windows\\SoftwareDistribution\\Download'] });
    if (targets.includes('prefetch')) tasks.push({ ps: `'C:\\Windows\\Prefetch\\*'`, paths: ['C:\\Windows\\Prefetch'] });
    if (targets.includes('win_logs')) {
      tasks.push({ ps: `'C:\\Windows\\Logs\\*'`, paths: ['C:\\Windows\\Logs'] });
      tasks.push({ ps: `'C:\\Windows\\Panther\\*'`, paths: ['C:\\Windows\\Panther'] });
    }
    if (targets.includes('delivery_opt')) tasks.push({ ps: `'C:\\Windows\\SoftwareDistribution\\DeliveryOptimization\\*'`, paths: ['C:\\Windows\\SoftwareDistribution\\DeliveryOptimization'] });
    if (targets.includes('minidumps')) {
      tasks.push({ ps: `'C:\\Windows\\Minidump\\*'`, paths: ['C:\\Windows\\Minidump'] });
      tasks.push({ ps: `'C:\\Windows\\MEMORY.DMP'`, paths: ['C:\\Windows\\MEMORY.DMP'] });
      tasks.push({ ps: `($env:LOCALAPPDATA + '\\CrashDumps\\*')`, paths: [path.join(localAppData, 'CrashDumps')] });
    }
    if (targets.includes('thumb_cache')) tasks.push({ ps: `($env:LOCALAPPDATA + '\\Microsoft\\Windows\\Explorer\\thumbcache_*.db')`, paths: [] });
    if (targets.includes('defender')) {
      tasks.push({ ps: `'C:\\ProgramData\\Microsoft\\Windows Defender\\Scans\\History\\Service\\*'`, paths: ['C:\\ProgramData\\Microsoft\\Windows Defender\\Scans\\History\\Service'] });
      tasks.push({ ps: `'C:\\ProgramData\\Microsoft\\Windows Defender\\Support\\*'`, paths: ['C:\\ProgramData\\Microsoft\\Windows Defender\\Support'] });
    }
    if (targets.includes('wer')) tasks.push({ ps: `'C:\\ProgramData\\Microsoft\\Windows\\WER\\*'`, paths: ['C:\\ProgramData\\Microsoft\\Windows\\WER'] });
    if (targets.includes('inet_cache')) {
      tasks.push({ ps: `($env:LOCALAPPDATA + '\\Microsoft\\Windows\\INetCache\\*')`, paths: [path.join(localAppData, 'Microsoft', 'Windows', 'INetCache')] });
      tasks.push({ ps: `($env:LOCALAPPDATA + '\\Microsoft\\Windows\\WebCache\\*')`, paths: [path.join(localAppData, 'Microsoft', 'Windows', 'WebCache')] });
    }
    if (targets.includes('dx_cache')) {
      tasks.push({ ps: `($env:LOCALAPPDATA + '\\D3DSCache\\*')`, paths: [path.join(localAppData, 'D3DSCache')] });
      tasks.push({ ps: `($env:LOCALAPPDATA + '\\NVIDIA\\*Cache*\\*')`, paths: [] });
      tasks.push({ ps: `($env:LOCALAPPDATA + '\\NVIDIA Corporation\\*Cache*\\*')`, paths: [] });
      tasks.push({ ps: `($env:LOCALAPPDATA + '\\AMD\\*Cache*\\*')`, paths: [] });
      tasks.push({ ps: `($env:LOCALAPPDATA + '\\Intel\\*Cache*\\*')`, paths: [] });
      tasks.push({ ps: `($env:LOCALAPPDATA + '\\DirectX\\GraphicsCache\\*')`, paths: [path.join(localAppData, 'DirectX', 'GraphicsCache')] });
      tasks.push({ ps: `'C:\\Windows\\ServiceProfiles\\LocalService\\AppData\\Local\\DirectX\\GraphicsCache\\*'`, paths: ['C:\\Windows\\ServiceProfiles\\LocalService\\AppData\\Local\\DirectX\\GraphicsCache'] });
      tasks.push({ ps: `'C:\\Windows\\ServiceProfiles\\NetworkService\\AppData\\Local\\DirectX\\GraphicsCache\\*'`, paths: ['C:\\Windows\\ServiceProfiles\\NetworkService\\AppData\\Local\\DirectX\\GraphicsCache'] });
    }
    if (targets.includes('recycle_bin')) tasks.push({ ps: `'C:\\$Recycle.Bin\\*'`, paths: ['C:\\$Recycle.Bin'] });

    const browserDefs = getBrowserDefinitions(localAppData, appData);
    for (const b of browserDefs) {
      if (targets.includes(b.id)) {
        const bPaths = b.getPaths();
        for (const p of bPaths) {
          if (fsSync.existsSync(p)) {
            tasks.push({ ps: `'${p.replace(/'/g, "''")}\\*'`, paths: [p] });
          }
        }
      }
    }

    if (tasks.length === 0) return { success: true, message: 'Seçili konum yok.', freed: 0 };

    let totalFreed = 0;

    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      event.sender.send('clean-progress', Math.round((i / tasks.length) * 100));

      let sizeBefore = 0;
      if (task.paths.length > 0) {
        sizeBefore = await safeGetMultiPathSize(task.paths);
      }

      try {
        const cmd = `Remove-Item -Path ${task.ps} -Recurse -Force -ErrorAction SilentlyContinue; exit 0`;
        await execPromise(`powershell -NoProfile -Command "${cmd}"`);
      } catch (e) {
        // Ignore deletion errors for locked files
      }

      let sizeAfter = 0;
      if (task.paths.length > 0) {
        sizeAfter = await safeGetMultiPathSize(task.paths);
      }
      
      const freed = sizeBefore - sizeAfter;
      if (freed > 0) totalFreed += freed;
      
      await new Promise(r => setImmediate(r));
    }

    event.sender.send('clean-progress', 100);

    const freedMB = (totalFreed / (1024 * 1024)).toFixed(2);
    return { success: true, message: 'msg_clean_success', freed: freedMB };
  } catch (error) {
    return { success: false, message: error.message };
  }
});

let koffiLoaded = false;
let OpenProcess, CloseHandle, EmptyWorkingSet, K32EnumProcesses, RtlAdjustPrivilege;

function initKoffi() {
    if (koffiLoaded) return;
    try {
        const koffi = require('koffi');
        const kernel32 = koffi.load('kernel32.dll');
        const psapi = koffi.load('psapi.dll');
        const ntdll = koffi.load('ntdll.dll');

        OpenProcess = kernel32.func('void *__stdcall OpenProcess(uint32 dwDesiredAccess, bool bInheritHandle, uint32 dwProcessId)');
        CloseHandle = kernel32.func('bool __stdcall CloseHandle(void *hObject)');
        EmptyWorkingSet = psapi.func('int __stdcall EmptyWorkingSet(void *hProcess)');
        K32EnumProcesses = kernel32.func('bool __stdcall K32EnumProcesses(_Out_ uint32 *lpidProcess, uint32 cb, _Out_ uint32 *lpcbNeeded)');
        RtlAdjustPrivilege = ntdll.func('int __stdcall RtlAdjustPrivilege(uint32 Privilege, bool Enable, bool CurrentThread, _Out_ bool *Enabled)');

        koffiLoaded = true;
    } catch(e) {
        console.error('Koffi init error:', e);
    }
}

async function performRamCleanup() {
  const memBefore = os.totalmem() - os.freemem();
  
  initKoffi();
  if (koffiLoaded) {
      try {
          const prev = Buffer.alloc(1);
          RtlAdjustPrivilege(20, true, false, prev);
      } catch(e) {}

      const processIds = Buffer.alloc(1024 * 4);
      const bytesReturned = Buffer.alloc(4);
      if (K32EnumProcesses(processIds, processIds.length, bytesReturned)) {
          const numProcesses = bytesReturned.readUInt32LE(0) / 4;
          for (let i = 0; i < numProcesses; i++) {
              const pid = processIds.readUInt32LE(i * 4);
              const hProcess = OpenProcess(0x0100 | 0x0400, false, pid); // PROCESS_SET_QUOTA | PROCESS_QUERY_INFORMATION
              if (hProcess && hProcess !== BigInt(0) && hProcess !== null) {
                  try {
                      EmptyWorkingSet(hProcess);
                      CloseHandle(hProcess);
                  } catch(e) {}
              }
          }
      }
  }

  // Allow OS to flush Standby pages before reading free memory
  await new Promise(r => setTimeout(r, 1000));

  const memAfter = os.totalmem() - os.freemem();
  const freedBytes = memBefore - memAfter;
  const freedMB = Math.max(0, (freedBytes / (1024 * 1024))).toFixed(0);

  return {
    success: true,
    beforeMB: (memBefore / (1024 * 1024)).toFixed(0),
    afterMB: (memAfter / (1024 * 1024)).toFixed(0),
    freedMB: freedMB
  };
}

ipcMain.handle('free-ram', async (event) => {
  try {
    event.sender.send('ram-progress', 20);
    await new Promise(r => setTimeout(r, 600));
    event.sender.send('ram-progress', 50);

    const result = await performRamCleanup();

    event.sender.send('ram-progress', 80);
    await new Promise(r => setTimeout(r, 600));
    event.sender.send('ram-progress', 100);

    return result;
  } catch (err) {
    return { success: false, message: err.message };
  }
});

ipcMain.handle('optimize-trim', async () => {
  try {
    const script = `
      $ProgressPreference = 'SilentlyContinue';
      $disks = Get-PhysicalDisk -ErrorAction SilentlyContinue;
      $parts = Get-Partition -ErrorAction SilentlyContinue;
      $ssdLetters = @();

      foreach ($p in $parts) {
        if ($p.DriveLetter) {
          $d = $disks | Where-Object { $_.DeviceId -eq $p.DiskNumber };
          if ($d -and $d.MediaType -eq 'SSD') {
            $ssdLetters += ($p.DriveLetter + ':');
          }
        }
      }

      if ($ssdLetters.Count -eq 0) {
        $ssdLetters = @('C:');
      }

      $trimmedDrives = @();
      foreach ($dl in $ssdLetters) {
        $letterOnly = $dl.Replace(':', '');
        try {
          Optimize-Volume -DriveLetter $letterOnly -ReTrim -ErrorAction Stop | Out-Null;
          $trimmedDrives += $dl;
        } catch {
          try {
            defrag $dl /L | Out-Null;
            $trimmedDrives += $dl;
          } catch {}
        }
      }

      if ($trimmedDrives.Count -gt 0) {
        $trimmedDrives -join ', '
      } else {
        $ssdLetters -join ', '
      }
    `;
    const b64 = Buffer.from(script, 'utf16le').toString('base64');
    const { stdout } = await execPromise(`powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${b64}`);
    const drives = stdout.trim() || 'C:';
    return { success: true, drives };
  } catch (err) {
    console.error('optimize-trim error:', err);
    return { success: false, error: err.message };
  }
});

async function shredSingleFile(filePath, onProgress) {
  const stat = await fs.stat(filePath);
  const passes = 3;
  // Use 4MB chunks for performance
  const CHUNK_SIZE = 4 * 1024 * 1024;
  const randomData = crypto.randomBytes(CHUNK_SIZE);
  
  for (let i = 0; i < passes; i++) {
    const handle = await fs.open(filePath, 'r+');
    let bytesWritten = 0;
    while (bytesWritten < stat.size) {
      const sizeToWrite = Math.min(CHUNK_SIZE, stat.size - bytesWritten);
      await handle.write(randomData, 0, sizeToWrite, bytesWritten);
      bytesWritten += sizeToWrite;
      if (onProgress && stat.size > CHUNK_SIZE) {
        const currentProgress = Math.round(((i / passes) + (bytesWritten / stat.size / passes)) * 100);
        onProgress(currentProgress);
      }
    }
    await handle.close();
    if (onProgress) onProgress(Math.round(((i + 1) / passes) * 100));
  }
  try {
    await fs.rename(filePath, filePath + '.shredded');
    await fs.unlink(filePath + '.shredded');
  } catch(e) {}
}

async function* getAllFilesAsync(dirPath) {
  const list = await fs.readdir(dirPath, { withFileTypes: true });
  for (const dirent of list) {
    const fullPath = path.join(dirPath, dirent.name);
    if (dirent.isDirectory()) {
      yield* getAllFilesAsync(fullPath);
    } else {
      yield fullPath;
    }
  }
}

ipcMain.handle('show-shred-menu', async () => {
  return new Promise((resolve) => {
    const t = trayLabelsGlobal || {};
    const menu = Menu.buildFromTemplate([
      {
        label: t.sec_shred_btn_file || 'Dosya Seç',
        click: () => resolve('file')
      },
      {
        label: t.sec_shred_btn_folder || 'Klasör Seç',
        click: () => resolve('folder')
      },
      { type: 'separator' },
      {
        label: t.btn_back || 'İptal',
        role: 'cancel',
        click: () => resolve(null)
      }
    ]);
    menu.popup({ window: mainWindow });
  });
});

ipcMain.handle('shred-file', async (event, type) => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: type === 'folder'
        ? ['openDirectory', 'dontAddToRecent']
        : ['openFile', 'multiSelections', 'dontAddToRecent'],
      title: "Güvenli Silinecek Veriyi Seçin",
      filters: type === 'folder' ? [] : [{ name: 'All Files', extensions: ['*'] }]
    });
    if (result.canceled || result.filePaths.length === 0) return { success: false, cancel: true };

    const targetPath = result.filePaths[0];
    const stats = await fs.stat(targetPath);

    if (stats.isDirectory()) {
      let fileCount = 0;
      // First pass to count total files (fast)
      async function countFiles(dir) {
        const list = await fs.readdir(dir, { withFileTypes: true });
        for (let d of list) {
            if (d.isDirectory()) await countFiles(path.join(dir, d.name));
            else fileCount++;
        }
      }
      await countFiles(targetPath);

      if (fileCount === 0) {
        await fs.rmdir(targetPath);
      } else {
        let i = 0;
        for await (const file of getAllFilesAsync(targetPath)) {
          await shredSingleFile(file);
          event.sender.send('shred-progress', {
            percent: Math.round(((i + 1) / fileCount) * 100),
            fileName: path.basename(file)
          });
          i++;
        }
        await fs.rm(targetPath, { recursive: true, force: true }).catch(() => { });
      }
    } else {
      await shredSingleFile(targetPath, (percent) => {
        event.sender.send('shred-progress', {
          percent,
          fileName: path.basename(targetPath)
        });
      });
    }

    return { success: true };
  } catch (error) {
    console.error('Shred error:', error);
    return { success: false, message: error.message };
  }
});

ipcMain.handle('schedule-shutdown', async (event, seconds) => {
  try {
    await execPromise(`shutdown /s /t ${seconds}`);
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  }
});

let smartShutdownInterval = null;

ipcMain.handle('schedule-smart-shutdown', async (event, mbThreshold, durationMin, delayMin) => {
  try {
    if (smartShutdownInterval) clearInterval(smartShutdownInterval);
    await execPromise('shutdown /a').catch(() => {});
    
    let lowSpeedCounter = 0;
    let highSpeedCounter = 0;
    const requiredSeconds = durationMin * 60;
    const thresholdBytes = mbThreshold * 1024 * 1024;
    const pollIntervalSec = 3;
    
    smartShutdownInterval = setInterval(async () => {
      try {
        const netStats = await si.networkStats();
        const totalRxSec = netStats.reduce((sum, intf) => sum + Math.max(0, intf.rx_sec || 0), 0);
        
        if (totalRxSec < thresholdBytes) {
          lowSpeedCounter += pollIntervalSec;
          highSpeedCounter = 0;
        } else {
          highSpeedCounter += pollIntervalSec;
          if (highSpeedCounter >= 10) {
            lowSpeedCounter = 0;
          }
        }
        
        if (lowSpeedCounter >= requiredSeconds) {
          clearInterval(smartShutdownInterval);
          smartShutdownInterval = null;
          await execPromise(`shutdown /s /t ${delayMin * 60}`);
        }
      } catch (e) {
        console.error('Smart shutdown network check error:', e);
      }
    }, pollIntervalSec * 1000);
    
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  }
});

ipcMain.handle('get-smart-shutdown-status', () => {
  return !!smartShutdownInterval;
});

ipcMain.handle('cancel-shutdown', async (event) => {
  try {
    let wasSmart = false;
    if (smartShutdownInterval) {
      clearInterval(smartShutdownInterval);
      smartShutdownInterval = null;
      wasSmart = true;
    }
    await execPromise('shutdown /a').catch((err) => {
      if (wasSmart || (err.message && err.message.includes('1116'))) {
        return;
      }
      throw err;
    });
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message || 'Kapatma iptal edilemedi.' };
  }
});

ipcMain.handle('create-restore-point', async () => {
  try {
    const scriptContent = `Enable-ComputerRestore -Drive 'C:\'; Checkpoint-Computer -Description 'Ü Toolbox Checkpoint' -RestorePointType 'MODIFY_SETTINGS'`;
    const base64Script = Buffer.from(scriptContent, 'utf16le').toString('base64');
    const cmd = `powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${base64Script}`;
    await execPromise(cmd);
    return { success: true, message: 'msg_restore_success' };
  } catch (err) {
    return { success: false, message: 'İşlem iptal edildi veya Sistem Koruması devre dışı bırakılmış.' };
  }
});

const TWEAKS_MAP = {
  'tweak-disable-nagle': {
    // Note: Nagle involves looping interfaces in Reg. We'll keep a fast PowerShell snippet for this specific array one.
    check: `IF (((Get-ItemProperty "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces\\*" -Name "TcpAckFrequency" -ErrorAction SilentlyContinue).TcpAckFrequency -contains 1)) { '1' } ELSE { '0' }`,
    on: `Get-ChildItem "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces" | ForEach-Object { Set-ItemProperty -Path $_.PSPath -Name "TcpAckFrequency" -Value 1 -Type DWord; Set-ItemProperty -Path $_.PSPath -Name "TCPNoDelay" -Value 1 -Type DWord }`,
    off: `Get-ChildItem "HKLM:\\SYSTEM\\CurrentControlSet\\Services\\Tcpip\\Parameters\\Interfaces" | ForEach-Object { Remove-ItemProperty -Path $_.PSPath -Name "TcpAckFrequency" -ErrorAction SilentlyContinue; Remove-ItemProperty -Path $_.PSPath -Name "TCPNoDelay" -ErrorAction SilentlyContinue }`,
    reqAdmin: true, type: 'ps'
  },
  'tweak-disable-network-throttle': {
    key: 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile', val: 'NetworkThrottlingIndex',
    checkType: 'DWORD', checkVal: '0xffffffff', // 4294967295
    onVal: '0xffffffff', offVal: '0xa', reqAdmin: true, type: 'reg'
  },
  'tweak-system-responsiveness': {
    key: 'HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Multimedia\\SystemProfile', val: 'SystemResponsiveness',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0x0', offVal: '0x14', reqAdmin: true, type: 'reg'
  },
  'tweak-disable-gamedvr': {
    check: `IF (((Get-ItemProperty "HKCU:\\System\\GameConfigStore" -Name "GameDVR_Enabled" -ErrorAction SilentlyContinue).GameDVR_Enabled -eq 0)) { '1' } ELSE { '0' }`,
    on: `Set-ItemProperty "HKCU:\\System\\GameConfigStore" -Name "GameDVR_Enabled" -Type DWord -Value 0; If (!(Test-Path "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR")) { New-Item "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" -Force }; Set-ItemProperty "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" -Name "AllowGameDVR" -Type DWord -Value 0`,
    off: `Set-ItemProperty "HKCU:\\System\\GameConfigStore" -Name "GameDVR_Enabled" -Type DWord -Value 1; Remove-ItemProperty "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Windows\\GameDVR" -Name "AllowGameDVR" -ErrorAction SilentlyContinue`,
    reqAdmin: true, type: 'ps'
  },
  'tweak-verbose-status': {
    key: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System', val: 'verbosestatus',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '0x1', offDelete: true, reqAdmin: true, type: 'reg'
  },
  'tweak-disable-lock-screen': {
    key: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Personalization', val: 'NoLockScreen',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '0x1', offDelete: true, reqAdmin: true, type: 'reg'
  },
  'tweak-ultimate-power': {
    check: `IF ((powercfg /getactivescheme) -match 'e9a42b02-d5df-448d-aa00-03f14749eb61') { '1' } ELSE { '0' }`,
    on: `powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61 & powercfg /setactive e9a42b02-d5df-448d-aa00-03f14749eb61`,
    off: `powercfg /setactive 381b4222-f694-41f0-9685-ff5bb260df2e`,
    reqAdmin: true, type: 'cmd'
  },
  'tweak-hibernate': {
    check: `IF ((Get-ItemProperty HKLM:\\System\\CurrentControlSet\\Control\\Power -ErrorAction SilentlyContinue).HibernateEnabled -eq 0) { '1' } ELSE { '0' }`,
    on: `powercfg.exe /hibernate off`,
    off: `powercfg.exe /hibernate on`,
    reqAdmin: true, type: 'cmd'
  },
  'tweak-hags': {
    check: `IF ((Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers' -Name 'HwSchMode' -ErrorAction SilentlyContinue).HwSchMode -eq 1) { '0' } ELSE { '1' }`,
    on: `reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v "HwSchMode" /t REG_DWORD /d 2 /f`,
    off: `reg add "HKLM\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" /v "HwSchMode" /t REG_DWORD /d 1 /f`,
    reqAdmin: true, type: 'cmd'
  },
  'tweak-trim': {
    check: `IF ((fsutil behavior query DisableDeleteNotify) -match '= 0') { '1' } ELSE { '0' }`,
    on: `fsutil behavior set DisableDeleteNotify 0`,
    off: `fsutil behavior set DisableDeleteNotify 1`,
    reqAdmin: true, type: 'cmd'
  },
  'tweak-telemetry': {
    key: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\DataCollection', val: 'AllowTelemetry',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0x0', offDelete: true, reqAdmin: true, type: 'reg'
  },
  'tweak-location': {
    key: 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\location', val: 'Value',
    checkType: 'SZ', checkVal: 'Deny',
    onVal: 'Deny', offVal: 'Allow', reqAdmin: true, type: 'reg'
  },
  'tweak-activity': {
    key: 'HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\System', val: 'PublishUserActivities',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0x0', offDelete: true, reqAdmin: true, type: 'reg'
  },
  'tweak-disable-ndu': {
    key: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\Ndu', val: 'Start',
    checkType: 'DWORD', checkVal: '0x4',
    onVal: '0x4', offVal: '0x2', reqAdmin: true, type: 'reg'
  },
  'tweak-copilot-recall': {
    key: 'HKCU\\Software\\Policies\\Microsoft\\Windows\\WindowsCopilot', val: 'TurnOffWindowsCopilot',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '1', offDelete: true, reqAdmin: false, type: 'reg',
    extraOn: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot" /v "TurnOffWindowsCopilot" /t REG_DWORD /d 1 /f & reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI" /v "DisableAIDataAnalysis" /t REG_DWORD /d 1 /f & reg add "HKCU\\Software\\Policies\\Microsoft\\Windows\\WindowsAI" /v "DisableAIDataAnalysis" /t REG_DWORD /d 1 /f',
    extraOff: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsCopilot" /v "TurnOffWindowsCopilot" /f & reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsAI" /v "DisableAIDataAnalysis" /f & reg delete "HKCU\\Software\\Policies\\Microsoft\\Windows\\WindowsAI" /v "DisableAIDataAnalysis" /f'
  },
  'tweak-typing-telemetry': {
    key: 'HKCU\\Software\\Microsoft\\Personalization\\Settings', val: 'AcceptedPrivacyPolicy',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0', offVal: '1', reqAdmin: false, type: 'reg',
    extraOn: 'reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v "RestrictImplicitInkCollection" /t REG_DWORD /d 1 /f & reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v "RestrictImplicitTextCollection" /t REG_DWORD /d 1 /f & reg add "HKCU\\Software\\Microsoft\\InputPersonalization\\TrainedDataStore" /v "HarvestContacts" /t REG_DWORD /d 0 /f',
    extraOff: 'reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v "RestrictImplicitInkCollection" /t REG_DWORD /d 0 /f & reg add "HKCU\\Software\\Microsoft\\InputPersonalization" /v "RestrictImplicitTextCollection" /t REG_DWORD /d 0 /f'
  },
  'tweak-advertising-id': {
    key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\AdvertisingInfo', val: 'Enabled',
    checkType: 'DWORD', checkVal: '0x0',
    onVal: '0', offVal: '1', reqAdmin: false, type: 'reg',
    extraOn: 'reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\AdvertisingInfo" /v "DisabledByGroupPolicy" /t REG_DWORD /d 1 /f',
    extraOff: 'reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\AdvertisingInfo" /v "DisabledByGroupPolicy" /f'
  },
  'tweak-error-reporting': {
    key: 'HKLM\\SYSTEM\\CurrentControlSet\\Services\\WerSvc', val: 'Start',
    checkType: 'DWORD', checkVal: '0x4',
    onVal: '4', offVal: '3', reqAdmin: true, type: 'reg',
    extraOn: 'reg add "HKCU\\Software\\Microsoft\\Windows\\Windows Error Reporting" /v "Disabled" /t REG_DWORD /d 1 /f & reg add "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Error Reporting" /v "Disabled" /t REG_DWORD /d 1 /f & sc.exe stop WerSvc',
    extraOff: 'reg delete "HKCU\\Software\\Microsoft\\Windows\\Windows Error Reporting" /v "Disabled" /f & reg delete "HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\Windows Error Reporting" /v "Disabled" /f'
  },
  'tweak-classic-context': {
    check: `IF (Test-Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32") { '1' } ELSE { '0' }`,
    on: `New-Item -Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32" -Force | Out-Null; Set-Item -Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}\\InprocServer32" -Value "" -Force; Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue`,
    off: `Remove-Item -Path "HKCU:\\Software\\Classes\\CLSID\\{86ca1aa0-34aa-4e8b-a509-50c905bae2a2}" -Recurse -Force -ErrorAction SilentlyContinue; Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue`,
    reqAdmin: false, type: 'ps'
  },
  'tweak-remove-bing': {
    key: 'HKCU\\Software\\Policies\\Microsoft\\Windows\\Explorer', val: 'DisableSearchBoxSuggestions',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '0x1', offDelete: true, reqAdmin: false, type: 'reg', restartExplorer: true
  },
  'tweak-show-hidden': {
    key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced', val: 'Hidden',
    checkType: 'DWORD', checkVal: '0x1',
    onVal: '0x1', offVal: '0x2', reqAdmin: false, type: 'reg', restartExplorer: true,
    extraOn: 'reg add HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced /v HideFileExt /t REG_DWORD /d 0 /f',
    extraOff: 'reg add HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced /v HideFileExt /t REG_DWORD /d 1 /f'
  }
};



ipcMain.handle('get-all-tweak-statuses', async (event, tweakIds) => {
  try {
    const results = {};
    if (!Array.isArray(tweakIds) || tweakIds.length === 0) return results;

    const chunkSize = 6;
    for (let i = 0; i < tweakIds.length; i += chunkSize) {
      const chunk = tweakIds.slice(i, i + chunkSize);
      let script = '$ProgressPreference = "SilentlyContinue";\n';
      for (const tId of chunk) {
        const tweak = TWEAKS_MAP[tId];
        if (!tweak) continue;
        if (tweak.type === 'reg') {
          script += `$r = & reg query "${tweak.key}" /v "${tweak.val}" 2>$null; if ($r -join ' ' -match "${tweak.checkVal}") { Write-Host "${tId}=1" } else { Write-Host "${tId}=0" };\n`;
        } else if (tweak.type === 'ps' || tweak.type === 'cmd') {
          script += `$r = (& { ${tweak.check} } | Out-String).Trim(); Write-Host "${tId}=$r";\n`;
        }
      }

      if (script.length > 0) {
        const b64 = Buffer.from(script, 'utf16le').toString('base64');
        const cmd = `powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${b64}`;
        try {
          const { stdout } = await execPromise(cmd);
          const lines = (stdout || '').split(/\r?\n/);
          for (const line of lines) {
            const parts = line.trim().split('=');
            if (parts.length === 2) {
              results[parts[0]] = parts[1] === '1';
            }
          }
        } catch (e) {
          console.error('Batch status check error:', e);
        }
      }
    }

    // Fallback for any tweak that failed or was missed
    for (const tId of tweakIds) {
      if (results[tId] === undefined) results[tId] = false;
    }
    return results;
  } catch (err) {
    console.error('get-all-tweak-statuses error:', err);
    return {};
  }
});

ipcMain.handle('apply-tweak', async (event, tweakId, enabled) => {
  try {
    const tweak = TWEAKS_MAP[tweakId];
    if (!tweak) return { success: false, message: 'Geçersiz Tweak ID.' };

    let commands = [];
    if (tweak.type === 'reg') {
       if (enabled) {
          commands.push(`reg add "${tweak.key}" /v "${tweak.val}" /t REG_${tweak.checkType} /d ${tweak.onVal} /f`);
          if (tweak.extraOn) commands.push(tweak.extraOn);
       } else {
          if (tweak.offDelete) {
             commands.push(`reg delete "${tweak.key}" /v "${tweak.val}" /f`);
          } else {
             commands.push(`reg add "${tweak.key}" /v "${tweak.val}" /t REG_${tweak.checkType} /d ${tweak.offVal} /f`);
          }
          if (tweak.extraOff) commands.push(tweak.extraOff);
       }
       // Removed auto-restart of explorer to prevent taskbar flashing.
       // The UI already warns the user that a restart may be required.
    } else {
       const scriptContent = enabled ? tweak.on : tweak.off;
       if (tweak.type === 'ps') {
          const b64 = Buffer.from(scriptContent, 'utf16le').toString('base64');
          commands.push(`powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${b64}`);
       } else {
          commands.push(scriptContent);
       }
    }

    // Since the app runs as Administrator, execute directly without .bat files or Start-Process
    for (const cmd of commands) {
       try { await execPromise(cmd, { windowsHide: true }); } catch(e){}
    }

    return { success: true, message: 'msg_tweak_applied' };
  } catch (err) {
    return { success: false, message: err.message };
  }
});

ipcMain.handle('run-debloat-action', async (event, actionId) => {
  try {
    let scriptContent = '';
    if (actionId === 'btn-uninstall-edge') {
      scriptContent = `
                $edge = Get-AppxPackage -AllUsers *MicrosoftEdge*
                if ($edge) { Remove-AppxPackage -Package $edge.PackageFullName -AllUsers -ErrorAction SilentlyContinue }
                $setup = Get-ChildItem -Path "C:\\Program Files (x86)\\Microsoft\\Edge\\Application" -Filter "setup.exe" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
                if ($setup) {
                    Start-Process -FilePath $setup.FullName -ArgumentList "--uninstall --system-level --force-uninstall" -Wait -NoNewWindow
                }
                # Fallback forced delete if setup doesn't work
                Stop-Process -Name msedge -Force -ErrorAction SilentlyContinue
                if (Test-Path "C:\\Program Files (x86)\\Microsoft\\Edge") {
                    Remove-Item -Path "C:\\Program Files (x86)\\Microsoft\\Edge" -Recurse -Force -ErrorAction SilentlyContinue
                }
            `;
    } else if (actionId === 'btn-uninstall-onedrive') {
      scriptContent = `
                $onedriveSys = "$env:SystemRoot\\System32\\OneDriveSetup.exe"
                if (Test-Path $onedriveSys) { Start-Process $onedriveSys -ArgumentList "/uninstall" -Wait }
                $onedriveSys64 = "$env:SystemRoot\\SysWOW64\\OneDriveSetup.exe"
                if (Test-Path $onedriveSys64) { Start-Process $onedriveSys64 -ArgumentList "/uninstall" -Wait }
            `;
    } else {
      return { success: false, message: 'Bilinmeyen işlem.' };
    }

    const base64Script = Buffer.from(scriptContent, 'utf16le').toString('base64');
    const cmd = `powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand ${base64Script}`;
    await execPromise(cmd);
    return { success: true, message: 'msg_tweak_applied' };
  } catch (err) {
    return { success: false, message: 'Kaldırma başarısız: ' + err.message };
  }
});

ipcMain.handle('check-debloat-status', async () => {
  try {
    const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
    
    // Check Edge (Appx check using PowerShell)
    let edgeExists = false;
    try {
      await fs.access(edgePath);
      edgeExists = true;
    } catch (e) {
      edgeExists = false;
    }

    // Check OneDrive (Actual executable, not the Setup file in System32)
    let driveExists = false;
    try {
      const { stdout } = await execPromise(`powershell -NoProfile -Command "Test-Path \\"$env:LOCALAPPDATA\\Microsoft\\OneDrive\\OneDrive.exe\\""`);
      driveExists = stdout.trim() === 'True';
      if(!driveExists) {
         const { stdout: odSysOut } = await execPromise(`powershell -NoProfile -Command "Test-Path \\"$env:ProgramFiles\\Microsoft OneDrive\\OneDrive.exe\\""`);
         driveExists = odSysOut.trim() === 'True';
      }
    } catch (e) {
      driveExists = false;
    }

    return { edgeInstalled: edgeExists, onedriveInstalled: driveExists };
  } catch (e) {
    return { edgeInstalled: true, onedriveInstalled: true };
  }
});

const LAYOUTS_FILE = path.join(app.getPath('userData'), 'desktop_layouts.json');

async function getSavedLayouts() {
  try {
    const data = await fs.readFile(LAYOUTS_FILE, 'utf8');
    return JSON.parse(data);
  } catch (e) {
    return {};
  }
}

async function saveLayouts(layouts) {
  await fs.writeFile(LAYOUTS_FILE, JSON.stringify(layouts, null, 2), 'utf8');
}

const DESKTOP_PS_SCRIPT = `
using System;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Text;

#pragma warning disable 0649
#pragma warning disable 0169

public class DesktopManager {
    [DllImport("user32.dll", SetLastError = true)]
    static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

    [DllImport("user32.dll", SetLastError = true)]
    static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string lpszWindow);

    [DllImport("user32.dll", SetLastError = true)]
    static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll", SetLastError = true)]
    static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr VirtualAllocEx(IntPtr hProcess, IntPtr lpAddress, uint dwSize, uint flAllocationType, uint flProtect);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool VirtualFreeEx(IntPtr hProcess, IntPtr lpAddress, uint dwSize, uint dwFreeType);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool ReadProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, IntPtr lpBuffer, int nSize, out IntPtr lpNumberOfBytesRead);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool WriteProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, IntPtr lpBuffer, int nSize, out IntPtr lpNumberOfBytesWritten);

    const uint LVM_GETITEMCOUNT = 0x1004;
    const uint LVM_GETITEMPOSITION = 0x1010;
    const uint LVM_GETITEMTEXTW = 0x1073;
    const uint LVM_SETITEMPOSITION32 = 0x1031;

    const uint PROCESS_VM_OPERATION = 0x0008;
    const uint PROCESS_VM_READ = 0x0010;
    const uint PROCESS_VM_WRITE = 0x0020;

    const uint MEM_COMMIT = 0x1000;
    const uint MEM_RESERVE = 0x2000;
    const uint MEM_RELEASE = 0x8000;
    const uint PAGE_READWRITE = 0x04;

    struct POINT {
        public int x;
        public int y;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct LVITEMW {
        public uint mask;
        public int iItem;
        public int iSubItem;
        public uint state;
        public uint stateMask;
        public IntPtr pszText;
        public int cchTextMax;
        public int iImage;
        public IntPtr lParam;
        public int iIndent;
        public int iGroupId;
        public uint cColumns;
        public IntPtr puColumns;
        public IntPtr piColFmt;
        public int iGroup;
    }

    static IntPtr GetDesktopListView() {
        IntPtr hProgman = FindWindow("Progman", null);
        IntPtr hDefView = FindWindowEx(hProgman, IntPtr.Zero, "SHELLDLL_DefView", null);
        if (hDefView == IntPtr.Zero) {
            IntPtr hWorkerW = IntPtr.Zero;
            do {
                hWorkerW = FindWindowEx(IntPtr.Zero, hWorkerW, "WorkerW", null);
                hDefView = FindWindowEx(hWorkerW, IntPtr.Zero, "SHELLDLL_DefView", null);
            } while (hDefView == IntPtr.Zero && hWorkerW != IntPtr.Zero);
        }
        if (hDefView != IntPtr.Zero) {
            return FindWindowEx(hDefView, IntPtr.Zero, "SysListView32", "FolderView");
        }
        return IntPtr.Zero;
    }

    public static string GetPositions() {
        IntPtr hListView = GetDesktopListView();
        if (hListView == IntPtr.Zero) return "ERROR: ListView not found";
        uint processId;
        GetWindowThreadProcessId(hListView, out processId);
        IntPtr hProcess = OpenProcess(PROCESS_VM_OPERATION | PROCESS_VM_READ | PROCESS_VM_WRITE, false, processId);
        if (hProcess == IntPtr.Zero) return "ERROR: OpenProcess failed";

        int count = (int)SendMessage(hListView, LVM_GETITEMCOUNT, IntPtr.Zero, IntPtr.Zero);
        StringBuilder sb = new StringBuilder();
        uint itemSize = (uint)Marshal.SizeOf(typeof(LVITEMW));
        uint pointSize = (uint)Marshal.SizeOf(typeof(POINT));
        uint bufferSize = 1024;

        IntPtr pItem = VirtualAllocEx(hProcess, IntPtr.Zero, itemSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
        IntPtr pPoint = VirtualAllocEx(hProcess, IntPtr.Zero, pointSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
        IntPtr pBuffer = VirtualAllocEx(hProcess, IntPtr.Zero, bufferSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);

        for (int i = 0; i < count; i++) {
            LVITEMW item = new LVITEMW();
            item.cchTextMax = 512;
            item.pszText = pBuffer;
            IntPtr pLocalItem = Marshal.AllocHGlobal(Marshal.SizeOf(item));
            Marshal.StructureToPtr(item, pLocalItem, false);
            IntPtr bytesWritten;
            WriteProcessMemory(hProcess, pItem, pLocalItem, Marshal.SizeOf(item), out bytesWritten);
            Marshal.FreeHGlobal(pLocalItem);

            SendMessage(hListView, LVM_GETITEMTEXTW, (IntPtr)i, pItem);
            IntPtr pLocalBuffer = Marshal.AllocHGlobal(1024);
            IntPtr bytesRead;
            ReadProcessMemory(hProcess, pBuffer, pLocalBuffer, 1024, out bytesRead);
            string iconName = Marshal.PtrToStringUni(pLocalBuffer);
            Marshal.FreeHGlobal(pLocalBuffer);

            SendMessage(hListView, LVM_GETITEMPOSITION, (IntPtr)i, pPoint);
            IntPtr pLocalPoint = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(POINT)));
            ReadProcessMemory(hProcess, pPoint, pLocalPoint, Marshal.SizeOf(typeof(POINT)), out bytesRead);
            POINT point = (POINT)Marshal.PtrToStructure(pLocalPoint, typeof(POINT));
            Marshal.FreeHGlobal(pLocalPoint);

            if (!string.IsNullOrEmpty(iconName)) {
                sb.AppendLine(string.Format("{0}|{1}|{2}", iconName, point.x, point.y));
            }
        }

        VirtualFreeEx(hProcess, pItem, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pPoint, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pBuffer, 0, MEM_RELEASE);
        return sb.ToString();
    }

    public static string SetPositions(string payload) {
        var dict = new Dictionary<string, POINT>();
        var items = payload.Split(new string[] { "||" }, StringSplitOptions.RemoveEmptyEntries);
        foreach(var it in items) {
            var parts = it.Split('|');
            if (parts.Length == 3) {
                POINT pt = new POINT();
                pt.x = int.Parse(parts[1]);
                pt.y = int.Parse(parts[2]);
                dict[parts[0]] = pt;
            }
        }

        IntPtr hListView = GetDesktopListView();
        if (hListView == IntPtr.Zero) return "ERROR: ListView not found";
        uint processId;
        GetWindowThreadProcessId(hListView, out processId);
        IntPtr hProcess = OpenProcess(PROCESS_VM_OPERATION | PROCESS_VM_READ | PROCESS_VM_WRITE, false, processId);
        if (hProcess == IntPtr.Zero) return "ERROR: OpenProcess failed";

        int count = (int)SendMessage(hListView, LVM_GETITEMCOUNT, IntPtr.Zero, IntPtr.Zero);
        uint itemSize = (uint)Marshal.SizeOf(typeof(LVITEMW));
        uint bufferSize = 1024;
        uint pointSize = (uint)Marshal.SizeOf(typeof(POINT));

        IntPtr pItem = VirtualAllocEx(hProcess, IntPtr.Zero, itemSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
        IntPtr pBuffer = VirtualAllocEx(hProcess, IntPtr.Zero, bufferSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
        IntPtr pPoint = VirtualAllocEx(hProcess, IntPtr.Zero, pointSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);

        for (int i = 0; i < count; i++) {
            LVITEMW item = new LVITEMW();
            item.cchTextMax = 512;
            item.pszText = pBuffer;
            IntPtr pLocalItem = Marshal.AllocHGlobal(Marshal.SizeOf(item));
            Marshal.StructureToPtr(item, pLocalItem, false);
            IntPtr bytesWritten;
            WriteProcessMemory(hProcess, pItem, pLocalItem, Marshal.SizeOf(item), out bytesWritten);
            Marshal.FreeHGlobal(pLocalItem);

            SendMessage(hListView, LVM_GETITEMTEXTW, (IntPtr)i, pItem);
            IntPtr pLocalBuffer = Marshal.AllocHGlobal(1024);
            IntPtr bytesRead;
            ReadProcessMemory(hProcess, pBuffer, pLocalBuffer, 1024, out bytesRead);
            string iconName = Marshal.PtrToStringUni(pLocalBuffer);
            Marshal.FreeHGlobal(pLocalBuffer);

            if (!string.IsNullOrEmpty(iconName) && dict.ContainsKey(iconName)) {
                POINT pt = dict[iconName];
                IntPtr pLocalPoint = Marshal.AllocHGlobal(Marshal.SizeOf(pt));
                Marshal.StructureToPtr(pt, pLocalPoint, false);
                WriteProcessMemory(hProcess, pPoint, pLocalPoint, Marshal.SizeOf(pt), out bytesWritten);
                Marshal.FreeHGlobal(pLocalPoint);
                SendMessage(hListView, LVM_SETITEMPOSITION32, (IntPtr)i, pPoint);
            }
        }

        VirtualFreeEx(hProcess, pItem, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pBuffer, 0, MEM_RELEASE);
        VirtualFreeEx(hProcess, pPoint, 0, MEM_RELEASE);
        return "SUCCESS";
    }
}
`;

ipcMain.handle('get-desktop-layouts', async () => {
  return await getSavedLayouts();
});

ipcMain.handle('save-desktop-layout', async (event, name) => {
  try {
    const psCommand = `
      $code = @'
${DESKTOP_PS_SCRIPT}
'@
      Add-Type -TypeDefinition $code
      [DesktopManager]::GetPositions()
    `;
    const tmpScriptPath = path.join(os.tmpdir(), 'WinToolboxDesktopSave.ps1');
    await fs.writeFile(tmpScriptPath, psCommand, 'utf8');
    const { stdout, stderr } = await execPromise(`powershell -NoProfile -ExecutionPolicy Bypass -File "${tmpScriptPath}"`);
    await fs.unlink(tmpScriptPath).catch(() => {});
    
    if (stdout.includes('ERROR:')) throw new Error(stdout);

    const positions = stdout.trim().split(/\r?\n/).filter(l => l.trim().length > 0).map(l => {
      const parts = l.trim().split('|');
      return { name: parts[0], x: parseInt(parts[1], 10), y: parseInt(parts[2], 10) };
    });

    if (positions.length === 0) throw new Error('No icons found. Stderr: ' + stderr + ' | Stdout: ' + stdout);

    const { screen } = require('electron');
    const displays = screen.getAllDisplays();
    const resolutions = displays.map(d => `${d.size.width}x${d.size.height}`);

    const layouts = await getSavedLayouts();
    layouts[name] = {
      createdAt: new Date().toISOString(),
      icons: positions,
      monitorInfo: {
        count: displays.length,
        resolutions: resolutions
      }
    };
    await saveLayouts(layouts);
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  }
});

ipcMain.handle('restore-desktop-layout', async (event, name) => {
  try {
    const layouts = await getSavedLayouts();
    if (!layouts[name]) throw new Error('Layout not found');
    const layout = layouts[name];

    const payload = layout.icons.map(ic => `${ic.name}|${ic.x}|${ic.y}`).join('||');
    
    const psCommand = `
      $code = @'
${DESKTOP_PS_SCRIPT}
'@
      Add-Type -TypeDefinition $code
      [DesktopManager]::SetPositions('${payload.replace(/'/g, "''")}')
    `;
    
    const tmpScriptPath = path.join(os.tmpdir(), 'WinToolboxDesktopRestore.ps1');
    await fs.writeFile(tmpScriptPath, psCommand, 'utf8');
    const { stdout, stderr } = await execPromise(`powershell -NoProfile -ExecutionPolicy Bypass -File "${tmpScriptPath}"`);
    await fs.unlink(tmpScriptPath).catch(() => {});
    
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  }
});

ipcMain.handle('delete-desktop-layout', async (event, name) => {
  try {
    const layouts = await getSavedLayouts();
    delete layouts[name];
    await saveLayouts(layouts);
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  }
});

// --- Folder Compressor Logic ---
const fsPromises = require('fs').promises;
// removed duplicate spawn

ipcMain.handle('fc-select-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('fc-analyze-folder', async (event, dirPath) => {
  return new Promise(async (resolve) => {
    let fileCount = 0;
    let totalSize = 0;
    
    // First, reliably get the actual file count and size using Node.js
    try {
      const stats = await getFolderStats(dirPath);
      fileCount = stats.files;
      totalSize = stats.size;
    } catch(e) {}

    // Then, use compact to find out the compressed size
    const proc = spawn('compact', ['/q', `/s:${dirPath}`], { cwd: dirPath, windowsHide: true });
    let output = '';
    
    proc.stdout.on('data', (data) => output += data.toString());
    
    proc.on('close', async () => {
      let compressedSize = totalSize; // Default to totalSize if parsing fails
      try {
        const lines = output.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        let ratioLineIdx = lines.findIndex(l => l.toLowerCase().includes('ratio') || l.toLowerCase().includes('oran'));
        if (ratioLineIdx > 0) {
          const sizeLine = lines[ratioLineIdx - 1];
          const matches = sizeLine.match(/[0-9.,]*[0-9][0-9.,]*/g);
          if (matches && matches.length >= 2) {
             const parseNum = (str) => parseInt(str.replace(/[.,]/g, ''), 10);
             const parsedTotal = parseNum(matches[0]);
             compressedSize = parseNum(matches[1]);
             // Optional: If totalSize from Node is 0 for some reason, use parsedTotal
             if (totalSize === 0) totalSize = parsedTotal;
          }
        }
      } catch (err) {}

      resolve({ size: totalSize, compressedSize: compressedSize, count: fileCount });
    });
  });
});

ipcMain.handle('fc-compress-folder', async (event, dirPath, mode, force) => {
  return new Promise((resolve) => {
    const args = ['/c', `/s:${dirPath}`, '/a', '/i', `/exe:${mode}`];
    if (force) args.push('/f');
    args.push('*');

    const proc = spawn('compact', args, { cwd: dirPath, windowsHide: true });
    let processedFiles = 0;

    proc.stdout.on('data', (data) => {
      const output = data.toString();
      const lines = output.split('\n');
      for (const line of lines) {
        if (line.includes('[OK]') || line.includes('[ERR]')) {
          processedFiles++;
          event.sender.send('fc-progress', { processedFiles });
        }
      }
    });

    proc.on('close', (code) => {
      resolve({ success: code === 0 || processedFiles > 0 });
    });
    
    proc.on('error', (err) => {
      resolve({ success: false, message: err.message });
    });
  });
});

ipcMain.handle('fc-uncompress-folder', async (event, dirPath) => {
  return new Promise((resolve) => {
    const args = ['/u', `/s:${dirPath}`, '/a', '/i', '*'];
    const proc = spawn('compact', args, { cwd: dirPath, windowsHide: true });
    
    let processedFiles = 0;
    proc.stdout.on('data', (data) => {
      const output = data.toString();
      const lines = output.split('\n');
      for (const line of lines) {
        if (line.includes('[OK]') || line.includes('[ERR]')) {
          processedFiles++;
          event.sender.send('fc-progress', { processedFiles });
        }
      }
    });

    proc.on('close', (code) => {
      resolve({ success: code === 0 || processedFiles > 0 });
    });
    proc.on('error', (err) => {
      resolve({ success: false, message: err.message });
    });
  });
});

app.whenReady().then(() => {
  // Set AppUserModelId for Windows Notifications
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.windows.u-toolbox');
  }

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

// Auto Updater Logic
if (!app.isPackaged) {
  autoUpdater.forceDevUpdateConfig = true;
}

autoUpdater.on('update-available', (info) => {
  if (mainWindow) mainWindow.webContents.send('updater-event', { type: 'update-available', info });
});
autoUpdater.on('update-not-available', (info) => {
  if (mainWindow) mainWindow.webContents.send('updater-event', { type: 'update-not-available', info });
});
autoUpdater.on('download-progress', (progressObj) => {
  if (mainWindow) mainWindow.webContents.send('updater-event', { type: 'download-progress', progress: progressObj });
});
autoUpdater.on('update-downloaded', (info) => {
  if (mainWindow) mainWindow.webContents.send('updater-event', { type: 'update-downloaded', info });
});
autoUpdater.on('error', (err) => {
  if (mainWindow) mainWindow.webContents.send('updater-event', { type: 'error', error: err.message });
});

ipcMain.handle('check-for-updates', async () => {
  try {
    const result = await autoUpdater.checkForUpdates();
    return { success: true, version: result?.updateInfo?.version };
  } catch (err) {
    console.warn('autoUpdater check failed, trying GitHub API fallback:', err.message);
    try {
      const https = require('https');
      const fetchRelease = () => new Promise((resolve, reject) => {
        const req = https.get('https://api.github.com/repos/obteknoloji/u-toolbox/releases/latest', {
          headers: { 'User-Agent': 'u-toolbox' }
        }, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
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

        if (isNewer) {
          if (mainWindow) mainWindow.webContents.send('updater-event', { type: 'update-available', info: { version: release.tag_name } });
          return { success: true, version: release.tag_name };
        } else {
          if (mainWindow) mainWindow.webContents.send('updater-event', { type: 'update-not-available', info: { version: release.tag_name } });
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
  autoUpdater.quitAndInstall();
});

// --- Task Scheduler Logic ---
ipcMain.handle('ts-select-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Scripts/Executables', extensions: ['exe', 'bat', 'cmd', 'ps1'] }
    ]
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.handle('ts-list-tasks', async () => {
  return new Promise((resolve) => {
    exec('schtasks /Query /FO CSV /V', { windowsHide: true, encoding: 'utf8' }, (error, stdout) => {
      try {
        if (!stdout) return resolve({ success: true, data: [] });
        
        const lines = stdout.split('\n');
        const tasks = [];
        
        for (let i = 1; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line) continue;
          
          function parseCSVRow(row) {
            const result = [];
            let current = '';
            let inQuotes = false;
            for (let i = 0; i < row.length; i++) {
                const char = row[i];
                if (char === '"') {
                    if (inQuotes && row[i + 1] === '"') {
                        current += '"';
                        i++;
                    } else {
                        inQuotes = !inQuotes;
                    }
                } else if (char === ',' && !inQuotes) {
                    result.push(current);
                    current = '';
                } else {
                    current += char;
                }
            }
            result.push(current);
            return result;
          }

          if (line.includes('UToolbox_')) {
            const cols = parseCSVRow(line);
            if (cols && cols.length > 8) {
              const taskNameCol = cols.find(c => c.includes('UToolbox_'));
              if (taskNameCol) {
                const taskName = taskNameCol.split('\\').pop();
                tasks.push({
                  taskName: taskName,
                  nextRunTime: cols[2] ? cols[2].trim() : '-',
                  status: cols[3] ? cols[3].trim() : '-',
                  taskToRun: cols[8] ? cols[8].trim() : '-',
                  scheduleType: cols[18] ? cols[18].trim() : '',
                  startTime: cols[19] ? cols[19].trim() : ''
                });
              }
            }
          }
        }
        resolve({ success: true, data: tasks });
      } catch (err) {
        resolve({ success: false, error: err.message });
      }
    });
  });
});

ipcMain.handle('ts-create-task', async (event, params) => {
  return new Promise((resolve) => {
    try {
      const taskName = `UToolbox_${params.name.replace(/[^a-zA-Z0-9_ğüşıöçĞÜŞİÖÇ\- ]/g, '').trim().replace(/\s+/g, '_')}`;
      let commandPath = params.filePath;
      
      if (commandPath.toLowerCase().endsWith('.ps1')) {
        commandPath = `powershell.exe -WindowStyle Hidden -ExecutionPolicy Bypass -File \\"${commandPath}\\"`;
      } else {
        commandPath = `\\"${commandPath}\\"`;
      }
      
      let scheduleCommand = `schtasks /Create /TN "${taskName}" /TR "${commandPath}" /RL HIGHEST /F`;
      
      switch (params.triggerType) {
        case 'DAILY':
          scheduleCommand += ` /SC DAILY /ST ${params.time}`;
          break;
        case 'WEEKLY':
          scheduleCommand += ` /SC WEEKLY /ST ${params.time}`;
          break;
        case 'ONLOGON':
          scheduleCommand += ` /SC ONLOGON`;
          break;
        case 'ONSTART':
          scheduleCommand += ` /SC ONSTART`;
          break;
        default:
          scheduleCommand += ` /SC ONSTART`;
      }
      
      exec(scheduleCommand, { windowsHide: true, encoding: 'utf8' }, (error, stdout, stderr) => {
        if (error) {
          resolve({ success: false, error: stderr || error.message });
        } else {
          resolve({ success: true });
        }
      });
    } catch (err) {
      resolve({ success: false, error: err.message });
    }
  });
});

ipcMain.handle('ts-delete-task', async (event, taskName) => {
  return new Promise((resolve) => {
    // Only allow UToolbox_ tasks to be deleted for safety
    if (!taskName.startsWith('UToolbox_')) {
      return resolve({ success: false, error: 'Unauthorized deletion.' });
    }
    const cleanName = taskName.replace(/[^a-zA-Z0-9_ğüşıöçĞÜŞİÖÇ\- ]/g, '').trim().replace(/\s+/g, '_');
    exec(`schtasks /Delete /TN "${cleanName}" /F`, { windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        resolve({ success: false, error: stderr || error.message });
      } else {
        resolve({ success: true });
      }
    });
  });
});

ipcMain.handle('ts-run-task', async (event, taskName) => {
  return new Promise((resolve) => {
    if (!taskName.startsWith('UToolbox_')) {
      return resolve({ success: false, error: 'Unauthorized execution.' });
    }
    const cleanName = taskName.replace(/[^a-zA-Z0-9_ğüşıöçĞÜŞİÖÇ\- ]/g, '').trim().replace(/\s+/g, '_');
    exec(`schtasks /Run /TN "${cleanName}"`, { windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        resolve({ success: false, error: stderr || error.message });
      } else {
        resolve({ success: true });
      }
    });
  });
});

// --- Task Scheduler Logic ---










ipcMain.handle('open-external', async (event, url) => {
  return require('electron').shell.openExternal(url);
});







