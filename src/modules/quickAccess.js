import { escapeHtml, safeJsonParse, showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

const STORAGE_KEY = 'quickAccessShortcuts';
const MAX_SHORTCUTS = 4;
const DEFAULT_IDS = ['clean', 'ram', 'pc_history', 'audio'];

const ALL_TOOLS = [
  { id: 'clean', i18nKey: 'qa_tool_clean', fallback: 'Dosya Temizliği', icon: 'fa-solid fa-broom', color: '#00f2fe', triggerBtnId: 'btn-open-clean' },
  { id: 'ram', i18nKey: 'qa_tool_ram', fallback: 'RAM Optimizasyonu', icon: 'fa-solid fa-memory', color: '#4facfe', triggerBtnId: 'btn-free-ram' },
  { id: 'dns', i18nKey: 'qa_tool_dns', fallback: 'Akıllı DNS Testi', icon: 'fa-solid fa-gauge-high', color: '#00d2d3', triggerBtnId: 'btn-open-dns-benchmark' },
  { id: 'display', i18nKey: 'qa_tool_display', fallback: 'Monitör Karartıcı', icon: 'fa-solid fa-moon', color: '#a55eea', triggerBtnId: 'btn-open-display-blackout' },
  { id: 'vignette', i18nKey: 'qa_tool_vignette', fallback: 'OLED Ekran Koruyucu', icon: 'fa-solid fa-circle-half-stroke', color: '#00d2d3', triggerBtnId: 'btn-open-oled-vignette' },
  { id: 'audio', i18nKey: 'qa_tool_audio', fallback: 'Çoklu Ses Çıkışı', icon: 'fa-solid fa-headphones-simple', color: '#eb144c', triggerBtnId: 'btn-open-audio-sync' },
  { id: 'pc_history', i18nKey: 'qa_tool_pc_history', fallback: 'PC Kullanım Geçmişi', icon: 'fa-solid fa-chart-gantt', color: '#2ecc71', triggerBtnId: 'btn-open-pc-history' },
  { id: 'tweaks', i18nKey: 'qa_tool_tweaks', fallback: 'İnce Ayarlar', icon: 'fa-solid fa-sliders', color: '#ff9f43', triggerBtnId: 'btn-open-tweaks' },
  { id: 'desktop', i18nKey: 'qa_tool_desktop', fallback: 'Masaüstü Düzeni', icon: 'fa-solid fa-table-cells-large', color: '#a29bfe', triggerBtnId: 'btn-open-desktop-layout' },
  { id: 'compressor', i18nKey: 'qa_tool_compressor', fallback: 'Klasör Sıkıştırıcı', icon: 'fa-solid fa-file-zipper', color: '#feca57', triggerBtnId: 'btn-open-folder-compressor' },
  { id: 'tasks', i18nKey: 'qa_tool_tasks', fallback: 'Görev Zamanlayıcı', icon: 'fa-solid fa-calendar-check', color: '#54a0ff', triggerBtnId: 'btn-open-task-scheduler' },
  { id: 'winget', i18nKey: 'qa_tool_winget', fallback: 'Toplu Program Kurucu', icon: 'fa-solid fa-boxes-stacked', color: '#1dd1a1', triggerBtnId: 'btn-open-quick-install' },
  { id: 'shredder', i18nKey: 'qa_tool_shredder', fallback: 'Güvenli Dosya Silici', icon: 'fa-solid fa-fire-flame-curved', color: '#ff6b6b', triggerBtnId: 'btn-shred' }
];

const VALID_ID_SET = new Set(ALL_TOOLS.map(tool => tool.id));

function getSavedShortcutIds() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return [...DEFAULT_IDS];
  const parsed = safeJsonParse(raw, null);
  if (!Array.isArray(parsed)) return [...DEFAULT_IDS];
  return parsed.filter(id => VALID_ID_SET.has(id)).slice(0, MAX_SHORTCUTS);
}

function saveShortcutIds(ids) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_SHORTCUTS)));
}

function getToolLabel(tool, dict) {
  return (dict && dict[tool.i18nKey]) ? dict[tool.i18nKey] : tool.fallback;
}

export function initQuickAccess() {
  const grid = document.getElementById('qa-shortcuts-grid');
  const btnEdit = document.getElementById('btn-edit-qa');
  const overlay = document.getElementById('qa-modal-overlay');
  const btnClose = document.getElementById('btn-qa-modal-close');
  const btnCancel = document.getElementById('btn-qa-cancel');
  const btnReset = document.getElementById('btn-qa-reset');
  const btnSave = document.getElementById('btn-qa-save');
  const pickerGrid = document.getElementById('qa-picker-grid');
  const counterEl = document.getElementById('qa-selection-count');
  const orderSection = document.getElementById('qa-order-section');
  const orderBar = document.getElementById('qa-order-bar');

  let draftIds = [];
  let draggedIdx = null;

  function syncTrayShortcuts(pinnedIds, dict) {
    if (!window.electronAPI || !window.electronAPI.updateTrayShortcuts) return;
    const payload = pinnedIds.map(id => {
      const tool = ALL_TOOLS.find(item => item.id === id);
      if (!tool) return null;
      return {
        id: tool.id,
        label: getToolLabel(tool, dict),
        triggerBtnId: tool.triggerBtnId
      };
    }).filter(Boolean);
    window.electronAPI.updateTrayShortcuts(payload);
  }

  function renderQuickAccess() {
    if (!grid) return;
    const dict = getDictionary();
    const pinnedIds = getSavedShortcutIds();
    syncTrayShortcuts(pinnedIds, dict);

    if (pinnedIds.length === 0) {
      const emptyMsg = (dict && dict.qa_empty) || 'Henüz kısayol seçilmedi. Sağ üstteki kalem ikonundan araç ekleyebilirsiniz.';
      grid.innerHTML = `<div class="qa-empty-state">${escapeHtml(emptyMsg)}</div>`;
      return;
    }

    grid.innerHTML = pinnedIds.map(id => {
      const tool = ALL_TOOLS.find(item => item.id === id);
      if (!tool) return '';
      const label = escapeHtml(getToolLabel(tool, dict));
      return `
        <button type="button" class="qa-shortcut-card" data-trigger="${tool.triggerBtnId}" title="${label}">
          <span class="qa-shortcut-icon" style="background:${tool.color}1f; color:${tool.color};">
            <i class="${tool.icon}"></i>
          </span>
          <span class="qa-shortcut-label">${label}</span>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.qa-shortcut-card').forEach(card => {
      card.addEventListener('click', () => {
        const triggerId = card.getAttribute('data-trigger');
        const targetBtn = triggerId ? document.getElementById(triggerId) : null;
        if (targetBtn) targetBtn.click();
      });
    });
  }

  function updateCounter() {
    if (!counterEl) return;
    const dict = getDictionary();
    const template = (dict && dict.qa_counter) || '{count} / 4 seçili';
    counterEl.textContent = template.replace('{count}', String(draftIds.length));
  }

  function renderOrderBar() {
    if (!orderSection || !orderBar) return;
    if (draftIds.length === 0) {
      orderSection.classList.add('hidden');
      orderBar.innerHTML = '';
      return;
    }

    orderSection.classList.remove('hidden');
    const dict = getDictionary();
    orderBar.innerHTML = draftIds.map((id, idx) => {
      const tool = ALL_TOOLS.find(item => item.id === id);
      if (!tool) return '';
      const label = escapeHtml(getToolLabel(tool, dict));
      return `
        <div class="qa-order-chip" draggable="true" data-idx="${idx}" title="${label}">
          <span class="qa-order-num">${idx + 1}</span>
          <i class="${tool.icon}" style="color:${tool.color}; font-size:12px; flex-shrink:0;"></i>
          <span class="qa-order-chip-label">${label}</span>
          <button type="button" class="qa-order-remove" data-remove-idx="${idx}" aria-label="Remove">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      `;
    }).join('');

    orderBar.querySelectorAll('.qa-order-chip').forEach(chip => {
      chip.addEventListener('dragstart', (e) => {
        draggedIdx = Number(chip.getAttribute('data-idx'));
        chip.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(draggedIdx));
        }
      });

      chip.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        const targetIdx = Number(chip.getAttribute('data-idx'));
        if (draggedIdx !== null && draggedIdx !== targetIdx) {
          chip.classList.add('drag-over');
        }
      });

      chip.addEventListener('dragleave', () => {
        chip.classList.remove('drag-over');
      });

      chip.addEventListener('drop', (e) => {
        e.preventDefault();
        chip.classList.remove('drag-over');
        const targetIdx = Number(chip.getAttribute('data-idx'));
        if (draggedIdx === null || draggedIdx === targetIdx) return;
        const [moved] = draftIds.splice(draggedIdx, 1);
        draftIds.splice(targetIdx, 0, moved);
        draggedIdx = null;
        renderOrderBar();
        renderPicker();
      });

      chip.addEventListener('dragend', () => {
        draggedIdx = null;
        orderBar.querySelectorAll('.qa-order-chip').forEach(c => {
          c.classList.remove('dragging');
          c.classList.remove('drag-over');
        });
      });
    });

    orderBar.querySelectorAll('.qa-order-remove').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const rIdx = Number(btn.getAttribute('data-remove-idx'));
        if (Number.isInteger(rIdx) && rIdx >= 0 && rIdx < draftIds.length) {
          draftIds.splice(rIdx, 1);
          renderOrderBar();
          renderPicker();
          updateCounter();
        }
      });
    });
  }

  function renderPicker() {
    if (!pickerGrid) return;
    const dict = getDictionary();
    const atLimit = draftIds.length >= MAX_SHORTCUTS;

    pickerGrid.innerHTML = ALL_TOOLS.map(tool => {
      const selectedIdx = draftIds.indexOf(tool.id);
      const isSelected = selectedIdx >= 0;
      const isDisabledLimit = !isSelected && atLimit;
      const label = escapeHtml(getToolLabel(tool, dict));
      return `
        <button type="button" class="qa-picker-item ${isSelected ? 'selected' : ''} ${isDisabledLimit ? 'disabled-limit' : ''}" data-tool-id="${tool.id}">
          <span class="qa-shortcut-icon" style="background:${tool.color}1f; color:${tool.color};">
            <i class="${tool.icon}"></i>
          </span>
          <span class="qa-shortcut-label">${label}</span>
          <span class="qa-picker-check">${isSelected ? selectedIdx + 1 : ''}</span>
        </button>
      `;
    }).join('');

    pickerGrid.querySelectorAll('.qa-picker-item').forEach(item => {
      item.addEventListener('click', () => {
        const id = item.getAttribute('data-tool-id');
        if (!id) return;
        const idx = draftIds.indexOf(id);
        if (idx >= 0) {
          draftIds.splice(idx, 1);
        } else {
          if (draftIds.length >= MAX_SHORTCUTS) {
            showToast('qa_max_toast', 'warning');
            return;
          }
          draftIds.push(id);
        }
        renderOrderBar();
        renderPicker();
        updateCounter();
      });
    });
  }

  function openModal() {
    if (!overlay) return;
    draftIds = getSavedShortcutIds();
    renderOrderBar();
    renderPicker();
    updateCounter();
    overlay.classList.remove('hidden');
  }

  function closeModal() {
    if (!overlay) return;
    overlay.classList.add('hidden');
  }

  if (btnEdit) btnEdit.addEventListener('click', openModal);
  if (btnClose) btnClose.addEventListener('click', closeModal);
  if (btnCancel) btnCancel.addEventListener('click', closeModal);

  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay && !overlay.classList.contains('hidden')) {
      closeModal();
    }
  });

  if (btnReset) {
    btnReset.addEventListener('click', () => {
      draftIds = [...DEFAULT_IDS];
      renderOrderBar();
      renderPicker();
      updateCounter();
    });
  }

  if (btnSave) {
    btnSave.addEventListener('click', () => {
      saveShortcutIds(draftIds);
      renderQuickAccess();
      closeModal();
      showToast('qa_saved_toast', 'success');
    });
  }

  if (window.electronAPI && window.electronAPI.onTrayOpenTool) {
    window.electronAPI.onTrayOpenTool((triggerBtnId) => {
      if (overlay) overlay.classList.add('hidden');
      const targetBtn = triggerBtnId ? document.getElementById(triggerBtnId) : null;
      if (targetBtn) targetBtn.click();
    });
  }

  window.renderQuickAccess = renderQuickAccess;
  renderQuickAccess();
}
