const { execFile } = require('child_process');
const util = require('util');

const execFilePromise = util.promisify(execFile);

function register({ ipcMain, getTrayLabels }) {
  const getLabel = (k, fb) => {
    const t = (getTrayLabels && getTrayLabels()) || {};
    return t[k] || fb;
  };
  ipcMain.handle('create-restore-point', async () => {
    try {
      const scriptContent = `Enable-ComputerRestore -Drive 'C:\\'; Checkpoint-Computer -Description 'Ü Toolbox Checkpoint' -RestorePointType 'MODIFY_SETTINGS'`;
      const base64Script = Buffer.from(scriptContent, 'utf16le').toString('base64');
      await execFilePromise('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', base64Script], { windowsHide: true });
      return { success: true, message: 'msg_restore_success' };
    } catch (err) {
      return { success: false, message: getLabel('ipc_err_restore_cancelled', 'İşlem iptal edildi veya Sistem Koruması devre dışı bırakılmış.') };
    }
  });
}

module.exports = { register };
