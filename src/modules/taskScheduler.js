import { escapeHtml, showToast } from '../utils/helpers.js';
import { t } from '../utils/i18n.js';

export function initTaskScheduler({ openSub, closeSub }) {
  const btnOpenTaskScheduler = document.getElementById('btn-open-task-scheduler');
  const btnBackTaskScheduler = document.getElementById('btn-back-task-scheduler');
  const subviewTaskScheduler = document.getElementById('subview-task-scheduler');

  if (btnOpenTaskScheduler && subviewTaskScheduler && btnBackTaskScheduler) {
    btnOpenTaskScheduler.addEventListener('click', () => {
      openSub(subviewTaskScheduler);
      loadTsTasks();
    });

    btnBackTaskScheduler.addEventListener('click', () => {
      closeSub(subviewTaskScheduler);
    });
  }

  const tsTriggerType = document.getElementById('ts-trigger-type');
  const tsTimeContainer = document.getElementById('ts-time-container');
  const tsFilePath = document.getElementById('ts-file-path');
  const btnTsCreate = document.getElementById('btn-ts-create');

  if (tsTriggerType) {
    tsTriggerType.addEventListener('change', () => {
      if (tsTriggerType.value === 'DAILY' || tsTriggerType.value === 'WEEKLY') {
        tsTimeContainer.style.display = 'block';
      } else {
        tsTimeContainer.style.display = 'none';
      }
    });
  }

  if (tsFilePath && window.electronAPI) {
    tsFilePath.addEventListener('click', async () => {
      const result = await window.electronAPI.tsSelectFile();
      if (result) {
        tsFilePath.value = result;
      }
    });
  }

  if (btnTsCreate && window.electronAPI) {
    btnTsCreate.addEventListener('click', async () => {
      const name = document.getElementById('ts-task-name').value.trim();
      const filePath = tsFilePath.value.trim();
      const triggerType = tsTriggerType.value;
      const time = document.getElementById('ts-time').value;

      if (!name || !filePath) {
        showToast('ts_toast_fill_required', 'error');
        return;
      }

      btnTsCreate.disabled = true;
      btnTsCreate.textContent = '...';

      const res = await window.electronAPI.tsCreateTask({ name, filePath, triggerType, time });
      if (res && res.success) {
        showToast(t('ts_toast_created'), 'success');
        document.getElementById('ts-task-name').value = '';
        tsFilePath.value = '';
        loadTsTasks();
      } else {
        showToast(t('ts_toast_error').replace('{error}', res?.error || 'Unknown'), 'error');
      }

      btnTsCreate.disabled = false;
      btnTsCreate.textContent = t('ts_btn_save');
    });
  }

  async function deleteTsTask(taskName) {
    if (!window.electronAPI) return;
    const res = await window.electronAPI.tsDeleteTask(taskName);
    if (res && res.success) {
      showToast(t('ts_toast_deleted'), 'success');
      loadTsTasks();
    } else {
      showToast(t('ts_toast_error').replace('{error}', res?.error || 'Unknown'), 'error');
    }
  }

  async function runTsTask(taskName) {
    if (!window.electronAPI) return;
    const res = await window.electronAPI.tsRunTask(taskName);
    if (res && res.success) {
      showToast(t('ts_toast_run'), 'success');
    } else {
      showToast(t('ts_toast_error').replace('{error}', res?.error || 'Unknown'), 'error');
    }
  }

  async function loadTsTasks() {
    if (!window.electronAPI) return;
    const listContainer = document.getElementById('ts-list-container');
    if (!listContainer) return;

    listContainer.innerHTML = '<div style="text-align:center; padding:32px; color:var(--text-muted);">...</div>';

    const res = await window.electronAPI.tsListTasks();
    if (!res || !res.success || !res.data || res.data.length === 0) {
      listContainer.innerHTML = `<div style="text-align:center; padding:32px; color:var(--text-muted); font-size:14px;" data-i18n="ts_no_tasks">${t('ts_no_tasks')}</div>`;
      return;
    }

    let html = '';
    const getLbl = (key, fallback) => (window.appTranslations && window.appTranslations[key]) ? window.appTranslations[key] : fallback;

    for (const task of res.data) {
      let displayStatus = task.status;
      if (displayStatus.toLowerCase() === 'ready') displayStatus = getLbl('ts_status_ready', 'Hazır');
      else if (displayStatus.toLowerCase() === 'running') displayStatus = getLbl('ts_status_running', 'Çalışıyor');
      else if (displayStatus.toLowerCase() === 'disabled') displayStatus = getLbl('ts_status_disabled', 'Devre Dışı');

      let displayTrigger = task.scheduleType || '';
      if (displayTrigger.toLowerCase().includes('daily')) displayTrigger = getLbl('ts_trigger_type_daily', 'Her gün');
      else if (displayTrigger.toLowerCase().includes('weekly')) displayTrigger = getLbl('ts_trigger_type_weekly', 'Her hafta');
      else if (displayTrigger.toLowerCase().includes('logon')) displayTrigger = getLbl('ts_trigger_type_logon', 'Oturum açıldığında');
      else if (displayTrigger.toLowerCase().includes('startup') || displayTrigger.toLowerCase().includes('start up')) displayTrigger = getLbl('ts_trigger_type_startup', 'Açılışta');

      if (task.startTime && task.startTime !== 'N/A' && task.startTime !== '') {
        displayTrigger += ` (${task.startTime.substring(0, 5)})`;
      }

      const safeDisplayName = escapeHtml(task.taskName.replace(/^UToolbox_/, ''));
      const safeTaskNameAttr = escapeHtml(task.taskName);
      const safeNextRun = escapeHtml(task.nextRunTime);
      const safeStatus = escapeHtml(displayStatus);
      const safeTrigger = escapeHtml(displayTrigger);
      const safeRunCmd = escapeHtml(task.taskToRun);

      html += `
        <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.05); border-radius:8px; padding:16px;">
          <div>
            <div style="font-weight:600; font-size:15px; color:var(--text-main); margin-bottom:6px;">${safeDisplayName}</div>
            <div style="font-size:13px; color:var(--text-muted); margin-bottom:4px;">
              <span style="color:var(--primary); font-weight:500;" data-i18n="ts_next_run">${getLbl('ts_next_run', 'Sonraki Çalışma:')}</span> ${safeNextRun}
              <span style="margin: 0 6px;">|</span> 
              <span style="color:#00f2fe; font-weight:500;" data-i18n="ts_status">${getLbl('ts_status', 'Durum:')}</span> ${safeStatus}
              ${safeTrigger ? `<span style="margin: 0 6px;">|</span> <span style="color:#00f2fe; font-weight:500;" data-i18n="ts_trigger_label">${getLbl('ts_trigger_label', 'Tetikleyici:')}</span> ${safeTrigger}` : ''}
            </div>
            <div style="font-size:12px; color:var(--text-muted); font-family:monospace; background:rgba(0,0,0,0.2); padding:4px 8px; border-radius:4px; margin-top:6px; display:inline-block; max-width:500px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${safeRunCmd}">
              ${safeRunCmd}
            </div>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-secondary btn-ts-run" style="font-size:12px; padding:6px 12px; white-space:nowrap;" data-task="${safeTaskNameAttr}" data-i18n="ts_btn_run_now">${getLbl('ts_btn_run_now', 'Şimdi Çalıştır')}</button>
            <button class="btn btn-danger btn-ts-delete" style="font-size:12px; padding:6px 12px; white-space:nowrap;" data-task="${safeTaskNameAttr}" data-i18n="ts_btn_delete">${getLbl('ts_btn_delete', 'Sil')}</button>
          </div>
        </div>
      `;
    }
    listContainer.innerHTML = html;
    listContainer.querySelectorAll('.btn-ts-run').forEach(btn => {
      btn.addEventListener('click', () => runTsTask(btn.getAttribute('data-task')));
    });
    listContainer.querySelectorAll('.btn-ts-delete').forEach(btn => {
      btn.addEventListener('click', () => deleteTsTask(btn.getAttribute('data-task')));
    });
  }
}
