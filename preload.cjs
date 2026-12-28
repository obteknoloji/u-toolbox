const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  getHardwareInfo: () => ipcRenderer.invoke('get-hardware-info'),
  getPcUsageHistory: () => ipcRenderer.invoke('get-pc-usage-history'),
  getUsageStats: () => ipcRenderer.invoke('get-usage-stats'),
  setTraySetting: (val) => ipcRenderer.send('set-tray-setting', val),
  getJunkSizes: (force) => ipcRenderer.invoke('get-junk-sizes', force),
  onJunkSizeUpdate: (callback) => {
    ipcRenderer.removeAllListeners('junk-size-update');
    ipcRenderer.on('junk-size-update', (e, data) => callback(data));
  },
  cleanJunk: (targets) => ipcRenderer.invoke('clean-junk', targets),
  onCleanProgress: (callback) => {
    ipcRenderer.removeAllListeners('clean-progress');
    ipcRenderer.on('clean-progress', (e, val) => callback(val));
  },
  freeRam: () => ipcRenderer.invoke('free-ram'),
  optimizeTrim: () => ipcRenderer.invoke('optimize-trim'),
  onRamProgress: (callback) => {
    ipcRenderer.removeAllListeners('ram-progress');
    ipcRenderer.on('ram-progress', (e, val) => callback(val));
  },
  shredFile: (type) => ipcRenderer.invoke('shred-file', type),
  showShredMenu: () => ipcRenderer.invoke('show-shred-menu'),
  onShredProgress: (callback) => {
    ipcRenderer.removeAllListeners('shred-progress');
    ipcRenderer.on('shred-progress', (e, val) => callback(val));
  },

  scheduleShutdown: (seconds) => ipcRenderer.invoke('schedule-shutdown', seconds),
  scheduleSmartShutdown: (mbThreshold, durationMin, delayMin) => ipcRenderer.invoke('schedule-smart-shutdown', mbThreshold, durationMin, delayMin),
  getSmartShutdownStatus: () => ipcRenderer.invoke('get-smart-shutdown-status'),
  onSmartShutdownUpdate: (callback) => {
    ipcRenderer.removeAllListeners('smart-shutdown-update');
    ipcRenderer.on('smart-shutdown-update', (e, data) => callback(data));
  },
  cancelShutdown: () => ipcRenderer.invoke('cancel-shutdown'),
  createRestorePoint: () => ipcRenderer.invoke('create-restore-point'),
  applyTweak: (tweakId, enabled) => ipcRenderer.invoke('apply-tweak', tweakId, enabled),
  getAllTweakStatuses: (tweakIds) => ipcRenderer.invoke('get-all-tweak-statuses', tweakIds),
  runDebloatAction: (actionId) => ipcRenderer.invoke('run-debloat-action', actionId),
  checkDebloatStatus: () => ipcRenderer.invoke('check-debloat-status'),
  updateTrayLabels: (labels) => ipcRenderer.send('update-tray-labels', labels),
  updateTrayShortcuts: (shortcuts) => ipcRenderer.send('update-tray-shortcuts', shortcuts),
  onTrayOpenTool: (callback) => {
    ipcRenderer.removeAllListeners('tray-open-tool');
    ipcRenderer.on('tray-open-tool', (e, triggerBtnId) => callback(triggerBtnId));
  },
  
  getDesktopLayouts: () => ipcRenderer.invoke('get-desktop-layouts'),
  saveDesktopLayout: (name) => ipcRenderer.invoke('save-desktop-layout', name),
  restoreDesktopLayout: (name) => ipcRenderer.invoke('restore-desktop-layout', name),
  deleteDesktopLayout: (name) => ipcRenderer.invoke('delete-desktop-layout', name),

  fcSelectFolder: () => ipcRenderer.invoke('fc-select-folder'),
  fcAnalyzeFolder: (path) => ipcRenderer.invoke('fc-analyze-folder', path),
  fcCompressFolder: (path, mode, force) => ipcRenderer.invoke('fc-compress-folder', path, mode, force),
  fcUncompressFolder: (path) => ipcRenderer.invoke('fc-uncompress-folder', path),
  onFcProgress: (callback) => {
    ipcRenderer.removeAllListeners('fc-progress');
    ipcRenderer.on('fc-progress', (e, data) => callback(data));
  },
  
  // Updater
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  quitAndInstall: () => ipcRenderer.invoke('quit-and-install'),
  onUpdaterEvent: (callback) => {
    ipcRenderer.removeAllListeners('updater-event');
    ipcRenderer.on('updater-event', (e, data) => callback(data));
  },
  
  // Task Scheduler
  tsSelectFile: () => ipcRenderer.invoke('ts-select-file'),
  tsListTasks: () => ipcRenderer.invoke('ts-list-tasks'),
  tsCreateTask: (params) => ipcRenderer.invoke('ts-create-task', params),
  tsDeleteTask: (taskName) => ipcRenderer.invoke('ts-delete-task', taskName),
  tsRunTask: (taskName) => ipcRenderer.invoke('ts-run-task', taskName),
  
  // Quick App Installer (Winget)
  quickInstall: (appIds) => ipcRenderer.invoke('quick-install', appIds),
  getInstalledApps: (appList) => ipcRenderer.invoke('get-installed-apps', appList),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  onQuickInstallProgress: (callback) => {
    ipcRenderer.removeAllListeners('quick-install-progress');
    ipcRenderer.on('quick-install-progress', (e, data) => callback(data));
  },
  
  // Notification
  showNotification: (title, body) => ipcRenderer.invoke('show-notification', { title, body }),

  // Smart DNS Benchmark
  dnsGetNetworkInfo: (force) => ipcRenderer.invoke('dns-get-network-info', force),
  dnsRunBenchmark: (customCurrentDns) => ipcRenderer.invoke('dns-run-benchmark', customCurrentDns),
  dnsApply: (params) => ipcRenderer.invoke('dns-apply', params),
  dnsResetDhcp: (ifIndex) => ipcRenderer.invoke('dns-reset-dhcp', ifIndex),
  dnsFlushCache: () => ipcRenderer.invoke('dns-flush-cache'),
  onDnsProgress: (callback) => {
    ipcRenderer.removeAllListeners('dns-benchmark-progress');
    ipcRenderer.on('dns-benchmark-progress', (e, data) => callback(data));
  },

  // Multi-Audio Synchronizer (WASAPI Bridge)
  audioSyncGetDevices: () => ipcRenderer.invoke('audio-sync-get-devices'),
  audioSyncStart: (targetIds) => ipcRenderer.invoke('audio-sync-start', targetIds),
  audioSyncStop: () => ipcRenderer.invoke('audio-sync-stop'),
  audioSyncSetVolume: (params) => ipcRenderer.invoke('audio-sync-set-volume', params),
  audioSyncSetMute: (params) => ipcRenderer.invoke('audio-sync-set-mute', params),
  audioSyncPlayChime: (deviceId) => ipcRenderer.invoke('audio-sync-play-chime', deviceId),

  // Display Blackout & Sleep Manager
  displayGetAll: (force) => ipcRenderer.invoke('display-get-all', force),
  displayStartBlackout: (options) => ipcRenderer.invoke('display-start-blackout', options),
  displayStopBlackout: () => ipcRenderer.invoke('display-stop-blackout'),
  displaySleepAll: () => ipcRenderer.invoke('display-sleep-all'),
  onDisplayBlackoutStatus: (callback) => {
    ipcRenderer.removeAllListeners('display-blackout-status');
    ipcRenderer.on('display-blackout-status', (e, data) => callback(data));
  },

  // OLED Vignette Protection Overlay
  vignetteApply: (config) => ipcRenderer.invoke('vignette-apply', config),
  vignetteStop: () => ipcRenderer.invoke('vignette-stop'),
  vignetteGetStatus: () => ipcRenderer.invoke('vignette-get-status')
});

