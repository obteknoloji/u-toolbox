// main.js - Modular Frontend Entry Point
import '@fontsource/outfit/300.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import '@fortawesome/fontawesome-free/css/all.min.css';

import './utils/i18n.js';
import './utils/helpers.js';
import { initNavigation } from './utils/navigation.js';

import { initDashboard } from './modules/dashboard.js';
import { initSettings } from './modules/settings.js';
import { initCleaner } from './modules/cleaner.js';
import { initRam } from './modules/ram.js';
import { initTrim } from './modules/trim.js';
import { initTweaks } from './modules/tweaks.js';
import { initRestorePoint } from './modules/restorePoint.js';
import { initShredder } from './modules/shredder.js';
import { initPcHistory } from './modules/pcHistory.js';
import { initShutdown } from './modules/shutdown.js';
import { initDesktopLayouts } from './modules/desktopLayouts.js';
import { initFolderCompressor } from './modules/folderCompressor.js';
import { initTaskScheduler } from './modules/taskScheduler.js';
import { initWinget } from './modules/winget.js';
import { initUpdater } from './modules/updater.js';
import { initDns } from './modules/dns.js';
import { initAudio } from './modules/audio.js';
import { initDisplay } from './modules/display.js';
import { initVignette } from './modules/vignette.js';
import { initQuickAccess } from './modules/quickAccess.js';

document.addEventListener('DOMContentLoaded', () => {
  const nav = initNavigation();

  initDashboard();
  initSettings();
  initCleaner(nav);
  initRam(nav);
  initTrim();
  initTweaks();
  initRestorePoint();
  initShredder(nav);
  initPcHistory(nav);
  initShutdown();
  initDesktopLayouts();
  initFolderCompressor(nav);
  initTaskScheduler(nav);
  initWinget(nav);
  initUpdater();
  initDns(nav);
  initAudio(nav);
  initDisplay(nav);
  initVignette(nav);
  initQuickAccess();
});
