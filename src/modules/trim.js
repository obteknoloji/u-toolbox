import { showToast } from '../utils/helpers.js';
import { getDictionary } from '../utils/i18n.js';

export function initTrim() {
  const btnRunTrim = document.getElementById('btn-run-trim');
  if (!btnRunTrim) return;

  btnRunTrim.addEventListener('click', async () => {
    if (!window.electronAPI || !window.electronAPI.optimizeTrim) return;
    const dict = getDictionary();
    const originalText = btnRunTrim.innerHTML;
    btnRunTrim.disabled = true;
    btnRunTrim.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${dict.perf_trim_running || 'Trim Yapılıyor...'}`;
    try {
      const res = await window.electronAPI.optimizeTrim();
      if (res && res.success) {
        const successTpl = dict.perf_trim_success || 'SSD hücre optimizasyonu (TRIM) başarıyla tamamlandı: {drives}.';
        showToast(successTpl.replace('{drives}', res.drives || 'C:'), 'success');
      } else {
        showToast((res && res.error) ? res.error : (dict.perf_trim_error || 'TRIM optimizasyonu sırasında bir hata oluştu.'), 'error');
      }
    } catch (err) {
      showToast('msg_error_prefix', 'error', err.message || err);
    } finally {
      btnRunTrim.disabled = false;
      btnRunTrim.innerHTML = originalText;
    }
  });
}
