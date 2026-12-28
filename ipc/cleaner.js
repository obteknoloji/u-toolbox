const path = require('path');
const os = require('os');
const fsSync = require('fs');
const fs = require('fs/promises');
const { execFile } = require('child_process');
const util = require('util');

const execFilePromise = util.promisify(execFile);

const STAT_BATCH_SIZE = 32;
const CACHE_TTL_MS = 25000;

let cachedJunkResult = null;
let cachedJunkTimestamp = 0;

async function getFolderStats(dirPath) {
  const stats = { size: 0, files: 0, folders: 0 };
  if (!dirPath || typeof dirPath !== 'string') return stats;
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (let i = 0; i < entries.length; i += STAT_BATCH_SIZE) {
      const batch = entries.slice(i, i + STAT_BATCH_SIZE);
      const results = await Promise.all(batch.map(async (entry) => {
        if (entry.isSymbolicLink()) return null;
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          const sub = await getFolderStats(fullPath);
          return { size: sub.size, files: sub.files, folders: sub.folders + 1 };
        }
        try {
          const s = await fs.stat(fullPath);
          return { size: s.size, files: 1, folders: 0 };
        } catch (e) {
          return { size: 0, files: 1, folders: 0 };
        }
      }));
      for (const r of results) {
        if (!r) continue;
        stats.size += r.size;
        stats.files += r.files;
        stats.folders += r.folders;
      }
    }
  } catch (e) {}
  return stats;
}

async function getDirSize(dirPath) {
  const stats = await getFolderStats(dirPath);
  return stats.size;
}

async function getPathSize(targetPath) {
  if (!targetPath || typeof targetPath !== 'string') return 0;
  try {
    const stat = await fs.lstat(targetPath);
    if (stat.isSymbolicLink()) return 0;
    if (stat.isDirectory()) {
      return await getDirSize(targetPath);
    }
    return stat.size;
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

async function getDirectXCachePaths(localAppData) {
  const result = [];
  const gpuRoots = [
    path.join(localAppData, 'NVIDIA'),
    path.join(localAppData, 'NVIDIA Corporation'),
    path.join(localAppData, 'AMD'),
    path.join(localAppData, 'Intel')
  ];

  await Promise.all(gpuRoots.map(async (root) => {
    try {
      if (fsSync.existsSync(root)) {
        const entries = await fs.readdir(root, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory() && /cache/i.test(entry.name)) {
            result.push(path.join(root, entry.name));
          }
        }
      }
    } catch (e) {}
  }));

  const dxDirs = [
    path.join(localAppData, 'D3DSCache'),
    path.join(localAppData, 'DirectX', 'GraphicsCache'),
    'C:\\Windows\\ServiceProfiles\\LocalService\\AppData\\Local\\DirectX\\GraphicsCache',
    'C:\\Windows\\ServiceProfiles\\NetworkService\\AppData\\Local\\DirectX\\GraphicsCache'
  ];
  for (const d of dxDirs) {
    if (d && fsSync.existsSync(d)) result.push(d);
  }
  return result;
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
          } catch (e) {}
        }
      }
    }
  } catch (e) {}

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
      } catch (e) {}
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

function register({ ipcMain, getTrayLabels }) {
  const getLabel = (k, fb) => {
    const t = (getTrayLabels && getTrayLabels()) || {};
    return t[k] || fb;
  };
  ipcMain.handle('get-junk-sizes', async (event, force = false) => {
    try {
      const now = Date.now();
      if (!force && cachedJunkResult && (now - cachedJunkTimestamp < CACHE_TTL_MS)) {
        return { ...cachedJunkResult, fromCache: true };
      }

      const emit = (payload) => {
        if (event && event.sender && !event.sender.isDestroyed()) {
          event.sender.send('junk-size-update', payload);
        }
      };

      const userProfile = process.env.USERPROFILE || ('C:\\Users\\' + (os.userInfo().username || ''));
      const localAppData = process.env.LOCALAPPDATA || process.env.LocalAppData || path.join(userProfile, 'AppData', 'Local');
      const appData = process.env.APPDATA || path.join(userProfile, 'AppData', 'Roaming');
      const userTemp = process.env.TEMP || process.env.TMP || path.join(localAppData, 'Temp');

      // Detect installed browsers synchronously (<2ms) and stream skeleton to UI immediately
      const browserDefs = getBrowserDefinitions(localAppData, appData);
      const installedBrowsers = browserDefs
        .map(b => ({ def: b, isInstalled: b.checkDirs.some(d => fsSync.existsSync(d)), paths: b.getPaths() }))
        .filter(item => item.isInstalled || item.paths.length > 0);

      emit({
        type: 'apps-init',
        apps: installedBrowsers.map(({ def }) => ({
          id: def.id,
          nameKey: def.nameKey,
          defaultName: def.defaultName,
          icon: def.icon
        }))
      });

      const sizes = {};
      const dxPaths = await getDirectXCachePaths(localAppData);

      const systemJobs = [
        { id: 'user_temp', fn: () => safeGetDirSize(userTemp) },
        { id: 'win_temp', fn: () => safeGetDirSize('C:\\Windows\\Temp') },
        { id: 'win_update', fn: () => safeGetDirSize('C:\\Windows\\SoftwareDistribution\\Download') },
        { id: 'prefetch', fn: () => safeGetDirSize('C:\\Windows\\Prefetch') },
        { id: 'win_logs', fn: () => safeGetMultiPathSize(['C:\\Windows\\Logs', 'C:\\Windows\\Panther']) },
        { id: 'delivery_opt', fn: () => safeGetDirSize('C:\\Windows\\SoftwareDistribution\\DeliveryOptimization') },
        { id: 'minidumps', fn: () => safeGetMultiPathSize(['C:\\Windows\\Minidump', 'C:\\Windows\\MEMORY.DMP', path.join(localAppData, 'CrashDumps')]) },
        { id: 'defender', fn: () => safeGetMultiPathSize(['C:\\ProgramData\\Microsoft\\Windows Defender\\Scans\\History\\Service', 'C:\\ProgramData\\Microsoft\\Windows Defender\\Support']) },
        { id: 'wer', fn: () => safeGetDirSize('C:\\ProgramData\\Microsoft\\Windows\\WER') },
        { id: 'thumb_cache', fn: () => safeGetDirSize(path.join(localAppData, 'Microsoft', 'Windows', 'Explorer')) },
        { id: 'inet_cache', fn: () => safeGetMultiPathSize([path.join(localAppData, 'Microsoft', 'Windows', 'INetCache'), path.join(localAppData, 'Microsoft', 'Windows', 'WebCache')]) },
        { id: 'recycle_bin', fn: () => safeGetDirSize('C:\\$Recycle.Bin') },
        { id: 'dx_cache', fn: () => safeGetMultiPathSize(dxPaths) }
      ];

      const detectedApps = new Array(installedBrowsers.length);

      // Run all 13 system targets AND all browser targets concurrently!
      await Promise.all([
        ...systemJobs.map(async (job) => {
          const sizeBytes = (await job.fn()) || 0;
          sizes[job.id] = sizeBytes;
          emit({ type: 'item', id: job.id, size: sizeBytes });
        }),
        ...installedBrowsers.map(async ({ def, paths }, idx) => {
          const sizeBytes = (await safeGetMultiPathSize(paths)) || 0;
          sizes[def.id] = sizeBytes;
          detectedApps[idx] = {
            id: def.id,
            nameKey: def.nameKey,
            defaultName: def.defaultName,
            icon: def.icon,
            size: sizeBytes
          };
          emit({ type: 'item', id: def.id, size: sizeBytes });
        })
      ]);

      const finalResult = { success: true, sizes, apps: detectedApps.filter(Boolean) };
      cachedJunkResult = finalResult;
      cachedJunkTimestamp = Date.now();
      return finalResult;
    } catch (error) {
      console.error('get-junk-sizes error:', error);
      return { success: false, sizes: {}, apps: [] };
    }
  });

  ipcMain.handle('clean-junk', async (event, targets) => {
    try {
      // Invalidate cache before/after cleaning
      cachedJunkResult = null;
      cachedJunkTimestamp = 0;

      const userProfile = process.env.USERPROFILE || ('C:\\Users\\' + (os.userInfo().username || ''));
      const localAppData = process.env.LOCALAPPDATA || process.env.LocalAppData || path.join(userProfile, 'AppData', 'Local');
      const appData = process.env.APPDATA || path.join(userProfile, 'AppData', 'Roaming');
      const userTemp = process.env.TEMP || process.env.TMP || path.join(localAppData, 'Temp');

      const tasks = [];
      if (targets.includes('user_temp')) tasks.push({ targetId: 'user_temp', ps: `$env:TEMP\\*`, paths: [userTemp] });
      if (targets.includes('win_temp')) tasks.push({ targetId: 'win_temp', ps: `'C:\\Windows\\Temp\\*'`, paths: ['C:\\Windows\\Temp'] });
      if (targets.includes('win_update')) tasks.push({ targetId: 'win_update', ps: `'C:\\Windows\\SoftwareDistribution\\Download\\*'`, paths: ['C:\\Windows\\SoftwareDistribution\\Download'] });
      if (targets.includes('prefetch')) tasks.push({ targetId: 'prefetch', ps: `'C:\\Windows\\Prefetch\\*'`, paths: ['C:\\Windows\\Prefetch'] });
      if (targets.includes('win_logs')) {
        tasks.push({ targetId: 'win_logs', ps: `'C:\\Windows\\Logs\\*'`, paths: ['C:\\Windows\\Logs'] });
        tasks.push({ targetId: 'win_logs', ps: `'C:\\Windows\\Panther\\*'`, paths: ['C:\\Windows\\Panther'] });
      }
      if (targets.includes('delivery_opt')) tasks.push({ targetId: 'delivery_opt', ps: `'C:\\Windows\\SoftwareDistribution\\DeliveryOptimization\\*'`, paths: ['C:\\Windows\\SoftwareDistribution\\DeliveryOptimization'] });
      if (targets.includes('minidumps')) {
        tasks.push({ targetId: 'minidumps', ps: `'C:\\Windows\\Minidump\\*'`, paths: ['C:\\Windows\\Minidump'] });
        tasks.push({ targetId: 'minidumps', ps: `'C:\\Windows\\MEMORY.DMP'`, paths: ['C:\\Windows\\MEMORY.DMP'] });
        tasks.push({ targetId: 'minidumps', ps: `($env:LOCALAPPDATA + '\\CrashDumps\\*')`, paths: [path.join(localAppData, 'CrashDumps')] });
      }
      if (targets.includes('thumb_cache')) tasks.push({ targetId: 'thumb_cache', ps: `($env:LOCALAPPDATA + '\\Microsoft\\Windows\\Explorer\\thumbcache_*.db')`, paths: [path.join(localAppData, 'Microsoft', 'Windows', 'Explorer')] });
      if (targets.includes('defender')) {
        tasks.push({ targetId: 'defender', ps: `'C:\\ProgramData\\Microsoft\\Windows Defender\\Scans\\History\\Service\\*'`, paths: ['C:\\ProgramData\\Microsoft\\Windows Defender\\Scans\\History\\Service'] });
        tasks.push({ targetId: 'defender', ps: `'C:\\ProgramData\\Microsoft\\Windows Defender\\Support\\*'`, paths: ['C:\\ProgramData\\Microsoft\\Windows Defender\\Support'] });
      }
      if (targets.includes('wer')) tasks.push({ targetId: 'wer', ps: `'C:\\ProgramData\\Microsoft\\Windows\\WER\\*'`, paths: ['C:\\ProgramData\\Microsoft\\Windows\\WER'] });
      if (targets.includes('inet_cache')) {
        tasks.push({ targetId: 'inet_cache', ps: `($env:LOCALAPPDATA + '\\Microsoft\\Windows\\INetCache\\*')`, paths: [path.join(localAppData, 'Microsoft', 'Windows', 'INetCache')] });
        tasks.push({ targetId: 'inet_cache', ps: `($env:LOCALAPPDATA + '\\Microsoft\\Windows\\WebCache\\*')`, paths: [path.join(localAppData, 'Microsoft', 'Windows', 'WebCache')] });
      }
      if (targets.includes('dx_cache')) {
        const dxDirs = await getDirectXCachePaths(localAppData);
        for (const d of dxDirs) {
          tasks.push({ targetId: 'dx_cache', nativeDir: d, paths: [d] });
        }
      }
      if (targets.includes('recycle_bin')) tasks.push({ targetId: 'recycle_bin', isRecycleBin: true, paths: ['C:\\$Recycle.Bin'] });

      const browserDefs = getBrowserDefinitions(localAppData, appData);
      for (const b of browserDefs) {
        if (targets.includes(b.id)) {
          const bPaths = b.getPaths();
          for (const p of bPaths) {
            if (fsSync.existsSync(p)) {
              tasks.push({ targetId: b.id, nativeDir: p, paths: [p] });
            }
          }
        }
      }

      if (tasks.length === 0) return { success: true, message: getLabel('ipc_err_no_targets', 'Seçili konum yok.'), freed: 0, breakdown: {} };

      async function cleanDirNative(dirPath) {
        try {
          const entries = await fs.readdir(dirPath, { withFileTypes: true });
          await Promise.all(entries.map(async (entry) => {
            const fullPath = path.join(dirPath, entry.name);
            try {
              await fs.rm(fullPath, { recursive: true, force: true, maxRetries: 1 });
            } catch (e) {
              // Skip locked files
            }
          }));
        } catch (e) {}
      }

      let totalFreed = 0;
      const breakdown = {};
      for (const tId of targets) {
        breakdown[tId] = 0;
      }

      for (let i = 0; i < tasks.length; i++) {
        const task = tasks[i];
        if (!event.sender.isDestroyed()) {
          event.sender.send('clean-progress', Math.round((i / tasks.length) * 100));
        }

        let sizeBefore = 0;
        if (task.paths && task.paths.length > 0) {
          sizeBefore = await safeGetMultiPathSize(task.paths);
        }

        try {
          if (task.isRecycleBin) {
            await execFilePromise('powershell.exe', ['-NoProfile', '-Command', 'Clear-RecycleBin -Force -ErrorAction SilentlyContinue'], { windowsHide: true });
          } else if (task.nativeDir) {
            await cleanDirNative(task.nativeDir);
          } else if (task.paths && task.paths.length > 0 && !(task.ps && task.ps.includes('thumbcache_'))) {
            for (const p of task.paths) {
              await cleanDirNative(p);
            }
          } else if (task.ps) {
            const psCmd = `Remove-Item -Path ${task.ps} -Recurse -Force -ErrorAction SilentlyContinue; exit 0`;
            const b64 = Buffer.from(psCmd, 'utf16le').toString('base64');
            await execFilePromise('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', b64], { windowsHide: true });
          }
        } catch (e) {
          // Ignore deletion errors for locked files
        }

        let sizeAfter = 0;
        if (task.paths && task.paths.length > 0) {
          sizeAfter = await safeGetMultiPathSize(task.paths);
        }

        const freed = sizeBefore - sizeAfter;
        if (freed > 0) {
          totalFreed += freed;
          if (task.targetId) {
            breakdown[task.targetId] = (breakdown[task.targetId] || 0) + freed;
          }
        }

        await new Promise(r => setImmediate(r));
      }

      if (!event.sender.isDestroyed()) {
        event.sender.send('clean-progress', 100);
      }

      cachedJunkResult = null;
      cachedJunkTimestamp = 0;

      const freedMB = (totalFreed / (1024 * 1024)).toFixed(2);
      return { success: true, message: 'msg_clean_success', freed: freedMB, breakdown };
    } catch (error) {
      return { success: false, message: error.message };
    }
  });
}

module.exports = { register, getFolderStats };
