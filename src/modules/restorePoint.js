import { showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initRestorePoint() {
  const btnCreateRestore = document.getElementById('btn-create-restore');
  const toggleRestoreHelp = document.getElementById('toggle-restore-help');
  const restoreHelpContent = document.getElementById('restore-help-content');
  const restoreHelpIcon = document.getElementById('restore-help-icon');

  if (btnCreateRestore) {
    btnCreateRestore.addEventListener('click', async () => {
      if (window.electronAPI) {
        const dict = getDictionary();
        const originalText = btnCreateRestore.innerHTML;
        btnCreateRestore.innerHTML = dict.msg_creating_restore || '...';
        btnCreateRestore.disabled = true;

        try {
          showToast('msg_uac_info', 'info');
          const res = await window.electronAPI.createRestorePoint();
          showToast(res.message, res.success ? 'success' : 'error');
        } catch (err) {
          showToast('Hata: ' + err.message, 'error');
        } finally {
          btnCreateRestore.innerHTML = originalText;
          btnCreateRestore.disabled = false;
        }
      } else {
        showToast('msg_api_not_found', 'error');
      }
    });
  }

  if (toggleRestoreHelp) {
    toggleRestoreHelp.addEventListener('click', () => {
      const isHidden = restoreHelpContent.classList.contains('hidden');
      if (isHidden) {
        restoreHelpContent.classList.remove('hidden');
        restoreHelpIcon.innerText = '▲';
      } else {
        restoreHelpContent.classList.add('hidden');
        restoreHelpIcon.innerText = '▼';
      }
    });
  }
}
