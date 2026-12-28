import { showToast } from '../utils/helpers.js';

export function initShredder({ openSub, closeSub }) {
  const subViewShredWarning = document.getElementById('subview-shredder-warning');
  const subViewShredProgress = document.getElementById('subview-shredder-progress');
  const subViewShredResult = document.getElementById('subview-shredder-result');

  const btnShred = document.getElementById('btn-shred');
  const btnShredCancel = document.getElementById('btn-shred-cancel');
  const btnShredConfirm = document.getElementById('btn-shred-confirm');
  const btnShredDone = document.getElementById('btn-shred-done');

  if (btnShred) {
    btnShred.addEventListener('click', () => {
      openSub(subViewShredWarning);
    });
  }

  if (btnShredCancel) {
    btnShredCancel.addEventListener('click', () => {
      closeSub(subViewShredWarning);
    });
  }

  if (btnShredConfirm) {
    btnShredConfirm.addEventListener('click', async () => {
      if (window.electronAPI) {
        const type = await window.electronAPI.showShredMenu();
        if (!type) return;

        const res = await window.electronAPI.shredFile(type);
        if (res.success) {
          // Success state handled by onShredProgress and final result
        } else if (!res.cancel) {
          showToast(res.message || 'Error occurred', 'error');
          closeSub(subViewShredWarning);
        }
      }
    });
  }

  if (window.electronAPI) {
    window.electronAPI.onShredProgress((data) => {
      if (!subViewShredProgress.classList.contains('active-sub')) {
        openSub(subViewShredProgress);
        closeSub(subViewShredWarning);
      }

      const fill = document.getElementById('shred-gauge-fill');
      const valText = document.getElementById('shred-gauge-value');
      const fileText = document.getElementById('shred-filename');

      if (fill && valText) {
        const offset = 628 - (628 * data.percent) / 100;
        fill.style.strokeDashoffset = offset;
        valText.innerText = data.percent + '%';
      }
      if (fileText && data.fileName) {
        fileText.innerText = data.fileName;
      }

      if (data.percent === 100) {
        setTimeout(() => {
          openSub(subViewShredResult);
        }, 800);
      }
    });
  }

  if (btnShredDone) {
    btnShredDone.addEventListener('click', () => {
      closeSub(subViewShredResult);
      closeSub(subViewShredProgress);
    });
  }
}
