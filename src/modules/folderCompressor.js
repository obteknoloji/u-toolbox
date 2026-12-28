import { escapeHtml, safeJsonParse, showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initFolderCompressor({ openSub, closeSub }) {
  const subViewFolderCompressor = document.getElementById('subview-folder-compressor');
  const btnOpenFolderCompressor = document.getElementById('btn-open-folder-compressor');
  const btnBackFolderCompressor = document.getElementById('btn-back-folder-compressor');
  const btnFcSelectFolder = document.getElementById('btn-fc-select-folder');
  const fcStatsName = document.getElementById('fc-stats-name');
  const fcStatsPath = document.getElementById('fc-stats-path');
  const fcUncompressedSize = document.getElementById('fc-uncompressed-size');
  const fcContainedFiles = document.getElementById('fc-contained-files');
  const fcStatusIndicator = document.getElementById('fc-status-indicator');
  const fcStatusText = document.getElementById('fc-status-text');

  const btnFcCompress = document.getElementById('btn-fc-compress');
  const btnFcUncompress = document.getElementById('btn-fc-uncompress');

  const fcProgressContainer = document.getElementById('fc-progress-container');
  const fcProgressBar = document.getElementById('fc-progress-bar');
  const fcProgressPercent = document.getElementById('fc-progress-percent');

  let fcCurrentFolder = null;
  let fcCurrentMode = 'LZX';
  let fcTotalFiles = 0;
  let fcQueue = safeJsonParse(localStorage.getItem('fcQueue'), []);

  const fcQueueList = document.getElementById('fc-queue-list');
  const fcCompressedSize = document.getElementById('fc-compressed-size');
  const fcSavingsPercent = document.getElementById('fc-savings-percent');

  function resetFcUI() {
    const currentDictionary = getDictionary();
    renderFcQueue();
    fcCurrentFolder = null;
    fcStatsName.innerHTML = `<span style="opacity:0.5;">...</span>`;
    fcStatsPath.innerText = (currentDictionary && currentDictionary['fc_stats_path_empty']) ? currentDictionary['fc_stats_path_empty'] : 'Lütfen bir klasör seçin';
    fcUncompressedSize.innerText = '-';
    if (fcCompressedSize) fcCompressedSize.innerText = '-';
    if (fcSavingsPercent) {
      fcSavingsPercent.style.display = 'none';
      fcSavingsPercent.innerText = '-%0';
    }
    fcContainedFiles.innerText = '-';
    fcStatusIndicator.style.background = '#555';
    fcStatusText.innerText = (currentDictionary && currentDictionary['fc_status_waiting']) ? currentDictionary['fc_status_waiting'] : 'Awaiting Folder';
    btnFcCompress.disabled = true;
    btnFcUncompress.style.display = 'none';
    fcProgressContainer.style.display = 'none';
  }

  function renderFcQueue() {
    if (!fcQueueList) return;
    fcQueueList.innerHTML = '';
    fcQueue.forEach((folder, idx) => {
      const el = document.createElement('div');
      el.style.padding = '12px 16px';
      el.style.borderRadius = '8px';
      el.style.cursor = 'pointer';
      el.style.transition = 'none';

      if (fcCurrentFolder === folder.path) {
        el.style.background = 'rgba(0,136,255,0.1)';
        el.style.borderLeft = '3px solid var(--primary)';
      } else {
        el.style.background = 'rgba(255,255,255,0.02)';
        el.style.borderLeft = '3px solid transparent';
      }

      el.addEventListener('mouseenter', () => {
        if (fcCurrentFolder !== folder.path) el.style.background = 'rgba(255,255,255,0.05)';
      });
      el.addEventListener('mouseleave', () => {
        if (fcCurrentFolder !== folder.path) el.style.background = 'rgba(255,255,255,0.02)';
      });

      const textContainer = document.createElement('div');
      textContainer.style.overflow = 'hidden';
      textContainer.style.flex = '1';

      const nameEl = document.createElement('div');
      nameEl.style.fontWeight = '600';
      nameEl.style.fontSize = '14px';
      nameEl.style.marginBottom = '4px';
      nameEl.style.whiteSpace = 'nowrap';
      nameEl.style.overflow = 'hidden';
      nameEl.style.textOverflow = 'ellipsis';
      nameEl.innerText = folder.name;

      const pathEl = document.createElement('div');
      pathEl.style.fontSize = '11px';
      pathEl.style.color = 'var(--text-muted)';
      pathEl.style.whiteSpace = 'nowrap';
      pathEl.style.overflow = 'hidden';
      pathEl.style.textOverflow = 'ellipsis';
      pathEl.innerText = folder.path;

      textContainer.appendChild(nameEl);
      textContainer.appendChild(pathEl);

      const removeBtn = document.createElement('div');
      removeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
      removeBtn.style.color = 'var(--text-muted)';
      removeBtn.style.fontSize = '14px';
      removeBtn.style.padding = '4px 8px';
      removeBtn.style.cursor = 'pointer';
      const dict = getDictionary();
      removeBtn.title = (dict && dict['fc_remove_from_queue']) || 'Listeden Kaldır';
      removeBtn.addEventListener('mouseenter', () => { removeBtn.style.color = '#ff4757'; });
      removeBtn.addEventListener('mouseleave', () => { removeBtn.style.color = 'var(--text-muted)'; });
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fcQueue.splice(idx, 1);
        localStorage.setItem('fcQueue', JSON.stringify(fcQueue));
        if (fcCurrentFolder === folder.path) {
          if (fcQueue.length > 0) selectFolderFromQueue(fcQueue[0]);
          else resetFcUI();
        } else {
          renderFcQueue();
        }
      });

      el.style.display = 'flex';
      el.style.alignItems = 'center';
      el.style.justifyContent = 'space-between';

      el.appendChild(textContainer);
      el.appendChild(removeBtn);

      el.addEventListener('click', () => {
        selectFolderFromQueue(folder);
      });

      fcQueueList.appendChild(el);
    });
  }

  async function selectFolderFromQueue(folder) {
    const currentDictionary = getDictionary();
    fcCurrentFolder = folder.path;
    renderFcQueue();

    fcStatsName.innerText = folder.name;
    fcStatsPath.innerText = folder.path;
    fcStatsPath.title = folder.path;

    fcUncompressedSize.innerText = '...';
    if (fcCompressedSize) fcCompressedSize.innerText = '...';
    if (fcSavingsPercent) fcSavingsPercent.style.display = 'none';
    fcContainedFiles.innerText = '...';

    fcStatusIndicator.style.background = '#eba334';
    fcStatusText.innerText = (currentDictionary && currentDictionary['fc_status_analyzing']) ? currentDictionary['fc_status_analyzing'] : 'Analyzing...';
    btnFcCompress.disabled = true;
    btnFcUncompress.style.display = 'none';
    fcProgressContainer.style.display = 'none';

    if (!window.electronAPI) return;
    const stats = await window.electronAPI.fcAnalyzeFolder(folder.path);
    fcTotalFiles = stats.count;

    const sizeGB = (stats.size / (1024 * 1024 * 1024)).toFixed(2);
    fcUncompressedSize.innerText = sizeGB > 0.01 ? `${sizeGB} GB` : `${(stats.size / (1024 * 1024)).toFixed(2)} MB`;

    if (fcCompressedSize) {
      const compGB = (stats.compressedSize / (1024 * 1024 * 1024)).toFixed(2);
      fcCompressedSize.innerText = compGB > 0.01 ? `${compGB} GB` : `${(stats.compressedSize / (1024 * 1024)).toFixed(2)} MB`;

      if (fcSavingsPercent && stats.size > 0) {
        const savings = Math.max(0, 100 - (stats.compressedSize / stats.size * 100)).toFixed(1);
        if (savings > 0) {
          fcSavingsPercent.innerText = `-%${savings}`;
          fcSavingsPercent.style.display = 'inline-flex';
        } else {
          fcSavingsPercent.style.display = 'none';
        }
      }
    }

    fcContainedFiles.innerText = stats.count.toLocaleString();

    const dictNow = getDictionary();
    fcStatusIndicator.style.background = '#08a4ff';
    fcStatusText.innerText = (dictNow && dictNow['fc_status_ready']) ? dictNow['fc_status_ready'] : 'Awaiting Compression';
    btnFcCompress.disabled = false;
    btnFcUncompress.style.display = 'block';
  }

  if (btnOpenFolderCompressor) {
    btnOpenFolderCompressor.addEventListener('click', () => {
      openSub(subViewFolderCompressor);
      if (fcQueue.length === 0) {
        resetFcUI();
      } else {
        renderFcQueue();
        if (!fcCurrentFolder) selectFolderFromQueue(fcQueue[0]);
      }
    });
  }
  if (btnBackFolderCompressor) {
    btnBackFolderCompressor.addEventListener('click', () => closeSub(subViewFolderCompressor));
  }

  document.querySelectorAll('.fc-mode-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.fc-mode-card').forEach(c => {
        c.classList.remove('active');
        c.style.background = 'rgba(255,255,255,0.05)';
        c.style.borderColor = 'rgba(255,255,255,0.1)';
        c.querySelector('div:last-child').style.color = 'var(--text-muted)';
      });
      card.classList.add('active');
      card.style.background = 'rgba(0,136,255,0.1)';
      card.style.borderColor = 'var(--primary)';
      card.querySelector('div:last-child').style.color = 'var(--primary)';
      fcCurrentMode = card.getAttribute('data-mode');
    });
  });

  if (btnFcSelectFolder) {
    btnFcSelectFolder.addEventListener('click', async () => {
      if (!window.electronAPI) return;

      const folderPath = await window.electronAPI.fcSelectFolder();
      if (!folderPath) return;

      const folderName = folderPath.split('\\').pop() || folderPath;
      const newFolder = { name: folderName, path: folderPath };

      if (!fcQueue.find(f => f.path === folderPath)) {
        fcQueue.push(newFolder);
        localStorage.setItem('fcQueue', JSON.stringify(fcQueue));
      }

      selectFolderFromQueue(newFolder);
    });
  }

  function startFcProgress() {
    const currentDictionary = getDictionary();
    btnFcCompress.disabled = true;
    btnFcUncompress.disabled = true;
    btnFcSelectFolder.disabled = true;
    fcProgressContainer.style.display = 'block';
    fcProgressBar.style.width = '0%';
    fcProgressPercent.innerText = '0%';
    fcStatusIndicator.style.background = '#eba334';
    fcStatusText.innerText = (currentDictionary && currentDictionary['fc_status_compressing']) ? currentDictionary['fc_status_compressing'] : 'Compressing...';
  }

  if (window.electronAPI && window.electronAPI.onFcProgress) {
    window.electronAPI.onFcProgress((data) => {
      if (fcTotalFiles > 0) {
        let percent = Math.min(100, Math.round((data.processedFiles / fcTotalFiles) * 100));
        fcProgressBar.style.width = `${percent}%`;
        fcProgressPercent.innerText = `${percent}%`;
      }
    });
  }

  function endFcProgress(success, message, isCompress = true) {
    const currentDictionary = getDictionary();
    btnFcCompress.disabled = false;
    btnFcUncompress.disabled = false;
    btnFcSelectFolder.disabled = false;

    if (success) {
      fcProgressBar.style.width = '100%';
      fcProgressPercent.innerText = '100%';
      fcStatusIndicator.style.background = 'var(--success)';
      fcStatusText.innerText = (currentDictionary && currentDictionary['fc_status_done']) ? currentDictionary['fc_status_done'] : 'Finished';
      showToast((currentDictionary && currentDictionary['fc_success_msg']) ? currentDictionary['fc_success_msg'] : 'İşlem başarıyla tamamlandı!');

      if (fcCurrentFolder) {
        const targetFolder = fcCurrentFolder;
        setTimeout(async () => {
          const foundFolder = fcQueue.find(f => f.path === targetFolder);
          if (foundFolder) {
            await selectFolderFromQueue(foundFolder);
          }
          if (isCompress) {
            const history = safeJsonParse(localStorage.getItem('fcHistory'), []);
            history.push({
              path: targetFolder,
              originalSize: fcUncompressedSize.innerText,
              compressedSize: fcCompressedSize ? fcCompressedSize.innerText : '-',
              savings: fcSavingsPercent ? fcSavingsPercent.innerText : '',
              algorithm: fcCurrentMode,
              date: new Date().toLocaleString()
            });
            localStorage.setItem('fcHistory', JSON.stringify(history));
            renderFcHistory();
          }
        }, 500);
      }
    } else {
      fcStatusIndicator.style.background = '#ff4757';
      fcStatusText.innerText = 'Error';
      showToast('Hata: ' + message, 'error');
    }
  }

  if (btnFcCompress) {
    btnFcCompress.addEventListener('click', async () => {
      if (!fcCurrentFolder || !window.electronAPI) return;
      startFcProgress();
      try {
        const res = await window.electronAPI.fcCompressFolder(fcCurrentFolder, fcCurrentMode, false);
        endFcProgress(res.success, res.message, true);
      } catch (err) {
        endFcProgress(false, err.message, true);
      }
    });
  }

  if (btnFcUncompress) {
    btnFcUncompress.addEventListener('click', async () => {
      if (!fcCurrentFolder || !window.electronAPI) return;
      const currentDictionary = getDictionary();
      startFcProgress();
      fcStatusText.innerText = (currentDictionary && currentDictionary['fc_status_uncompressing']) ? currentDictionary['fc_status_uncompressing'] : 'Uncompressing...';
      try {
        const res = await window.electronAPI.fcUncompressFolder(fcCurrentFolder);
        endFcProgress(res.success, res.message, false);
      } catch (err) {
        endFcProgress(false, err.message, false);
      }
    });
  }

  // --- Folder Compressor History ---
  const subViewFcHistory = document.getElementById('subview-fc-history');
  const btnOpenFcHistory = document.getElementById('btn-open-fc-history');
  const btnBackFcHistory = document.getElementById('btn-back-fc-history');
  const btnClearFcHistory = document.getElementById('btn-clear-fc-history');
  const fcHistoryList = document.getElementById('fc-history-list');

  if (btnOpenFcHistory && subViewFcHistory) {
    btnOpenFcHistory.addEventListener('click', () => {
      openSub(subViewFcHistory);
      renderFcHistory();
    });

    btnBackFcHistory.addEventListener('click', () => {
      closeSub(subViewFcHistory);
    });

    btnClearFcHistory.addEventListener('click', () => {
      const history = safeJsonParse(localStorage.getItem('fcHistory'), []);
      if (history.length === 0) return;
      localStorage.removeItem('fcHistory');
      renderFcHistory();
      showToast('msg_history_cleared', 'success');
    });
  }

  function renderFcHistory() {
    if (!fcHistoryList) return;
    const currentDictionary = getDictionary();
    const history = safeJsonParse(localStorage.getItem('fcHistory'), []);
    fcHistoryList.innerHTML = '';

    if (history.length === 0) {
      if (btnClearFcHistory) btnClearFcHistory.disabled = true;
      const emptyText = (currentDictionary && currentDictionary['fc_history_empty']) ? currentDictionary['fc_history_empty'] : 'Henüz klasör sıkıştırmadınız. Geçmiş tertemiz!';
      fcHistoryList.innerHTML = `<div style="text-align:center; color:var(--text-muted); margin-top:40px;"><i class="fa-solid fa-folder-open" style="font-size:48px; margin-bottom:16px; opacity:0.5;"></i><p>${emptyText}</p></div>`;
      return;
    }

    if (btnClearFcHistory) btnClearFcHistory.disabled = false;

    [...history].reverse().forEach(item => {
      const card = document.createElement('div');
      card.className = 'glass-panel';
      card.style.padding = '20px';
      card.style.borderRadius = '12px';
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      card.style.gap = '12px';

      const tOrig = (currentDictionary && currentDictionary['fc_history_original']) ? currentDictionary['fc_history_original'] : 'Gerçek Boyut';
      const tComp = (currentDictionary && currentDictionary['fc_history_compressed']) ? currentDictionary['fc_history_compressed'] : 'Sıkıştırılmış Boyut';
      const tAlgo = (currentDictionary && currentDictionary['fc_history_algorithm']) ? currentDictionary['fc_history_algorithm'] : 'Algoritma';

      const rawPath = String(item.path || '').trim();
      const pathParts = rawPath.split(/[\\/]+/).filter(Boolean);
      const folderName = pathParts.length > 0 ? pathParts[pathParts.length - 1] : rawPath;
      const safePath = escapeHtml(rawPath);
      const safeAlgo = escapeHtml(item.algorithm);

      const rawDate = String(item.date || '').trim();
      let datePart = rawDate;
      let timePart = '';
      if (rawDate.includes(',')) {
        const parts = rawDate.split(',');
        datePart = parts[0].trim();
        timePart = parts.slice(1).join(',').trim();
      } else {
        const spaceIdx = rawDate.indexOf(' ');
        if (spaceIdx > 0) {
          datePart = rawDate.slice(0, spaceIdx).trim();
          timePart = rawDate.slice(spaceIdx + 1).trim();
        }
      }

      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:16px; flex-wrap:wrap;">
          <div style="display:flex; align-items:center; flex-wrap:wrap; gap:10px; min-width:0; flex:1;">
            <div style="display:inline-flex; align-items:center; gap:8px; min-width:0;">
              <i class="fa-solid fa-folder-open" style="color:var(--primary); font-size:15px;"></i>
              <h3 style="margin:0; font-size:16px; font-weight:700; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${safePath}">${escapeHtml(folderName)}</h3>
            </div>
            <div style="display:inline-flex; align-items:center; gap:6px; max-width:100%; padding:3px 9px; border-radius:6px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.07); color:var(--text-muted); font-size:12px; font-family:Consolas, monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${safePath}">
              <i class="fa-solid fa-location-dot" style="font-size:11px; opacity:0.7;"></i>
              <span style="overflow:hidden; text-overflow:ellipsis;">${safePath}</span>
            </div>
          </div>
          <div class="history-card-date" style="flex-shrink:0;">
            <span class="history-date-part"><i class="fa-regular fa-calendar"></i> <span>${escapeHtml(datePart)}</span></span>
            ${timePart ? `<span class="history-time-pill"><i class="fa-regular fa-clock"></i> <span>${escapeHtml(timePart)}</span></span>` : ''}
          </div>
        </div>
        <div style="display:flex; align-items:flex-start; gap:28px; flex-wrap:wrap; margin-top:2px; border-top:1px solid rgba(255,255,255,0.05); padding-top:12px;">
          <div style="display:flex; flex-direction:column; gap:4px;">
            <span style="color:var(--text-muted); font-size:12px;">${tAlgo}</span>
            <span style="display:inline-flex; align-items:center; width:fit-content; padding:2px 10px; border-radius:6px; background:rgba(0,136,255,0.12); border:1px solid rgba(0,136,255,0.28); color:var(--primary); font-size:12.5px; font-weight:700;">${safeAlgo}</span>
          </div>
          <div style="display:flex; flex-direction:column; gap:4px;">
            <span style="color:var(--text-muted); font-size:12px;">${tOrig}</span>
            <b style="font-size:14.5px; color:var(--text-main);">${escapeHtml(item.originalSize)}</b>
          </div>
          <div style="display:flex; flex-direction:column; gap:4px;">
            <span style="color:var(--text-muted); font-size:12px;">${tComp}</span>
            <div style="display:flex; align-items:center; gap:10px;">
              <b style="font-size:14.5px; color:var(--primary);">${escapeHtml(item.compressedSize)}</b>
              ${item.savings ? `<span style="display:inline-flex; align-items:center; padding:2px 8px; border-radius:6px; background:rgba(46, 204, 113, 0.12); border:1px solid rgba(46, 204, 113, 0.28); color:#2ecc71; font-size:12.5px; font-weight:700;">${escapeHtml(item.savings)}</span>` : ''}
            </div>
          </div>
        </div>
      `;
      fcHistoryList.appendChild(card);
    });
  }
}
