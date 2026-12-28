const fsSync = require('fs');
const { exec, execFile } = require('child_process');

function parseCSVRow(row) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < row.length; i++) {
    const char = row[i];
    if (char === '"') {
      if (inQuotes && row[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function register({ ipcMain, dialog, getMainWindow, getTrayLabels }) {
  const getLabel = (k, fb) => {
    const t = (getTrayLabels && getTrayLabels()) || {};
    return t[k] || fb;
  };
  ipcMain.handle('ts-select-file', async () => {
    const result = await dialog.showOpenDialog(getMainWindow(), {
      properties: ['openFile'],
      filters: [
        { name: 'Scripts/Executables', extensions: ['exe', 'bat', 'cmd', 'ps1'] }
      ]
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return result.filePaths[0];
  });

  ipcMain.handle('ts-list-tasks', async () => {
    return new Promise((resolve) => {
      exec('schtasks /Query /FO CSV /V', { windowsHide: true, encoding: 'utf8' }, (error, stdout) => {
        try {
          if (!stdout) return resolve({ success: true, data: [] });

          const lines = stdout.split('\n');
          const tasks = [];

          for (let i = 1; i < lines.length; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            if (line.includes('UToolbox_')) {
              const cols = parseCSVRow(line);
              if (cols && cols.length > 8) {
                const taskNameCol = cols.find(c => c.includes('UToolbox_'));
                if (taskNameCol) {
                  const taskName = taskNameCol.split('\\').pop();
                  tasks.push({
                    taskName: taskName,
                    nextRunTime: cols[2] ? cols[2].trim() : '-',
                    status: cols[3] ? cols[3].trim() : '-',
                    taskToRun: cols[8] ? cols[8].trim() : '-',
                    scheduleType: cols[18] ? cols[18].trim() : '',
                    startTime: cols[19] ? cols[19].trim() : ''
                  });
                }
              }
            }
          }
          resolve({ success: true, data: tasks });
        } catch (err) {
          resolve({ success: false, error: err.message });
        }
      });
    });
  });

  ipcMain.handle('ts-create-task', async (event, params) => {
    return new Promise((resolve) => {
      try {
        if (!params || typeof params.name !== 'string' || typeof params.filePath !== 'string') {
          return resolve({ success: false, error: getLabel('ipc_err_invalid_task_params', 'Geçersiz görev parametreleri.') });
        }
        const cleanNamePart = params.name.replace(/[^a-zA-Z0-9_ğüşıöçĞÜŞİÖÇ\- ]/g, '').trim().replace(/\s+/g, '_');
        if (!cleanNamePart) {
          return resolve({ success: false, error: getLabel('ipc_err_invalid_task_name', 'Geçersiz görev adı.') });
        }
        const taskName = `UToolbox_${cleanNamePart}`;
        const rawPath = params.filePath.trim().replace(/["\r\n]/g, '');
        if (!rawPath || !fsSync.existsSync(rawPath)) {
          return resolve({ success: false, error: getLabel('ipc_err_file_not_found', 'Seçilen dosya bulunamadı.') });
        }

        const commandPath = rawPath.toLowerCase().endsWith('.ps1')
          ? `powershell.exe -WindowStyle Hidden -ExecutionPolicy Bypass -File "${rawPath}"`
          : `"${rawPath}"`;

        const args = ['/Create', '/TN', taskName, '/TR', commandPath, '/RL', 'HIGHEST', '/F'];
        const validTime = typeof params.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(params.time.trim())
          ? params.time.trim()
          : null;

        switch (params.triggerType) {
          case 'DAILY':
            if (!validTime) return resolve({ success: false, error: getLabel('ipc_err_invalid_time_format', 'Geçersiz saat formatı (SS:DD).') });
            args.push('/SC', 'DAILY', '/ST', validTime);
            break;
          case 'WEEKLY':
            if (!validTime) return resolve({ success: false, error: getLabel('ipc_err_invalid_time_format', 'Geçersiz saat formatı (SS:DD).') });
            args.push('/SC', 'WEEKLY', '/ST', validTime);
            break;
          case 'ONLOGON':
            args.push('/SC', 'ONLOGON');
            break;
          case 'ONSTART':
          default:
            args.push('/SC', 'ONSTART');
            break;
        }

        execFile('schtasks', args, { windowsHide: true, encoding: 'utf8' }, (error, stdout, stderr) => {
          if (error) {
            resolve({ success: false, error: stderr || error.message });
          } else {
            resolve({ success: true });
          }
        });
      } catch (err) {
        resolve({ success: false, error: err.message });
      }
    });
  });

  ipcMain.handle('ts-delete-task', async (event, taskName) => {
    return new Promise((resolve) => {
      if (typeof taskName !== 'string' || !taskName.startsWith('UToolbox_')) {
        return resolve({ success: false, error: 'Unauthorized deletion.' });
      }
      const cleanName = taskName.replace(/[^a-zA-Z0-9_ğüşıöçĞÜŞİÖÇ\- ]/g, '').trim().replace(/\s+/g, '_');
      execFile('schtasks', ['/Delete', '/TN', cleanName, '/F'], { windowsHide: true }, (error, stdout, stderr) => {
        if (error) {
          resolve({ success: false, error: stderr || error.message });
        } else {
          resolve({ success: true });
        }
      });
    });
  });

  ipcMain.handle('ts-run-task', async (event, taskName) => {
    return new Promise((resolve) => {
      if (typeof taskName !== 'string' || !taskName.startsWith('UToolbox_')) {
        return resolve({ success: false, error: 'Unauthorized execution.' });
      }
      const cleanName = taskName.replace(/[^a-zA-Z0-9_ğüşıöçĞÜŞİÖÇ\- ]/g, '').trim().replace(/\s+/g, '_');
      execFile('schtasks', ['/Run', '/TN', cleanName], { windowsHide: true }, (error, stdout, stderr) => {
        if (error) {
          resolve({ success: false, error: stderr || error.message });
        } else {
          resolve({ success: true });
        }
      });
    });
  });
}

module.exports = { register };
